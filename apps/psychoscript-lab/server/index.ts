import {
  corruptBytes,
  demonstrateSuspendBlocked,
  executeCode,
  executePreset,
  forkSnapshot,
  resumeBytes,
  runEscapeProbes,
  startSuspendableSession,
  suspendSession,
  tryResumeCorrupt,
} from "../lib/lab-runner.ts"
import { presetById } from "../lib/presets.ts"
import type { PresetId, WeatherProfile } from "../lib/types.ts"

const port = Number(process.env.PSYCHOSCRIPT_LAB_API_PORT ?? "4177")

const sessionToken = crypto.randomUUID() + crypto.randomUUID()

function loopbackHost(host: string) {
  try {
    const parsed = new URL(`http://${host}`)
    return parsed.host === host && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)
  } catch { return false }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

const MAX_BODY_BYTES = 2 * 1024 * 1024
const MAX_REQUEST_MS = 30_000
const MAX_ACTIVE_REQUESTS = 4
let activeRequests = 0

async function boundedBody(req: Request): Promise<Uint8Array | null> {
  const reader = req.body?.getReader()
  if (!reader) return new Uint8Array()
  const parts: Uint8Array[] = []
  let length = 0
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; void reader.cancel() }, MAX_REQUEST_MS)
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.length
      if (length > MAX_BODY_BYTES) { await reader.cancel(); return null }
      parts.push(value)
    }
  } finally { clearTimeout(timer); reader.releaseLock() }
  if (timedOut) return null
  const result = new Uint8Array(length)
  let offset = 0
  for (const part of parts) { result.set(part, offset); offset += part.length }
  return result
}

function decodeBytes(base64: string): Uint8Array {
  return Uint8Array.from(Buffer.from(base64, "base64"))
}

export async function handleRequest(req: Request) {
  const host = req.headers.get("host") ?? ""
  const origin = req.headers.get("origin")
  // Vite preserves the browser Host through its proxy, making exact origin comparison possible.
  if (!loopbackHost(host) || (origin !== null && origin !== `http://${host}`)) return json({ error: "Forbidden" }, 403)
  const url = new URL(req.url)
  if (url.pathname === "/api/token" && req.method === "GET") {
    return new Response(JSON.stringify({ token: sessionToken }), { headers: { "content-type": "application/json", "cache-control": "no-store" } })
  }
  if (req.method === "GET" || req.method === "HEAD") return dispatchRequest(req)
  if (req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return json({ error: "Expected application/json" }, 415)
  if (req.headers.get("x-lab-token") !== sessionToken) return json({ error: "Forbidden" }, 403)
  if (activeRequests >= MAX_ACTIVE_REQUESTS) return json({ error: "Busy" }, 429)
  activeRequests++
  try {
    const body = await boundedBody(req)
    if (!body) return json({ error: "Request body too large or timed out" }, 413)
    const safeRequest = new Request(req.url, { method: req.method, headers: req.headers, body: Uint8Array.from(body) })
    return await dispatchRequest(safeRequest)
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Invalid request" }, 400)
  } finally { activeRequests-- }
}

async function dispatchRequest(req: Request) {
    const url = new URL(req.url)

    if (url.pathname === "/api/health" && req.method === "GET") {
      return json({ ok: true, pid: process.pid, label: "parent Bun server" })
    }

    if (url.pathname === "/api/run" && req.method === "POST") {
      const body = (await req.json()) as { code?: string; presetId?: PresetId; profile?: WeatherProfile }
      if (body.presetId) {
        return json(await executePreset(body.presetId, body.profile ?? "sunny"))
      }
      if (!body.code) return json({ error: "code or presetId required" }, 400)
      return json(await executeCode(body.code, body.profile ?? "sunny", false))
    }

    if (url.pathname === "/api/session/start" && req.method === "POST") {
      const body = (await req.json()) as { presetId?: PresetId; code?: string }
      const code = body.code ?? (body.presetId ? presetById(body.presetId).code : "")
      if (!code) return json({ error: "code or presetId required" }, 400)
      try {
        const session = startSuspendableSession(code)
        return json({ sessionId: session.id, pid: process.pid, processLabel: "parent Bun server" })
      } catch (error) {
        if (error instanceof RangeError && error.message === "Too many sessions") return json({ error: error.message }, 429)
        throw error
      }
    }

    if (url.pathname === "/api/session/suspend" && req.method === "POST") {
      const body = (await req.json()) as { sessionId?: string }
      if (!body.sessionId) return json({ error: "sessionId required" }, 400)
      return json(await suspendSession(body.sessionId))
    }

    if (url.pathname === "/api/resume" && req.method === "POST") {
      const body = (await req.json()) as { bytesBase64?: string; profile?: WeatherProfile }
      if (!body.bytesBase64) return json({ error: "bytesBase64 required" }, 400)
      const bytes = decodeBytes(body.bytesBase64)
      const result = await resumeBytes(bytes, body.profile ?? "sunny", "parent Bun server (resume)")
      return json(result)
    }

    if (url.pathname === "/api/resume-child" && req.method === "POST") {
      const body = (await req.json()) as { bytesBase64?: string; profile?: WeatherProfile }
      if (!body.bytesBase64) return json({ error: "bytesBase64 required" }, 400)
      const proc = Bun.spawn(
        ["bun", "scripts/resume-child.ts"],
        {
          cwd: import.meta.dir + "/..",
          stdin: "pipe",
          stdout: "pipe",
          stderr: "pipe",
          env: { ...process.env },
        },
      )
      proc.stdin?.write(
        JSON.stringify({ bytesBase64: body.bytesBase64, profile: body.profile ?? "sunny" }),
      )
      proc.stdin?.end()
      const [stdout, stderr, exitCode] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
      ])
      if (exitCode !== 0) {
        return json({ error: "child failed", stderr, stdout }, 500)
      }
      try {
        return json(JSON.parse(stdout.trim()))
      } catch {
        return json({ error: "invalid child json", stdout, stderr }, 500)
      }
    }

    if (url.pathname === "/api/fork" && req.method === "POST") {
      const body = (await req.json()) as {
        bytesBase64?: string
        leftProfile?: WeatherProfile
        rightProfile?: WeatherProfile
      }
      if (!body.bytesBase64) return json({ error: "bytesBase64 required" }, 400)
      const bytes = decodeBytes(body.bytesBase64)
      return json(
        await forkSnapshot(bytes, body.leftProfile ?? "sunny", body.rightProfile ?? "rainy"),
      )
    }

    if (url.pathname === "/api/snapshot/corrupt" && req.method === "POST") {
      const body = (await req.json()) as { bytesBase64?: string }
      if (!body.bytesBase64) return json({ error: "bytesBase64 required" }, 400)
      const bytes = decodeBytes(body.bytesBase64)
      return json(tryResumeCorrupt(corruptBytes(bytes)))
    }

    if (url.pathname === "/api/demo/suspend-blocked" && req.method === "POST") {
      return json(await demonstrateSuspendBlocked())
    }

    if (url.pathname === "/api/escape" && req.method === "POST") {
      return json({ probes: await runEscapeProbes() })
    }

    return json({ error: "Not found" }, 404)
}

if (import.meta.main) {
  Bun.serve({ port, hostname: "127.0.0.1", fetch: handleRequest })
  console.log(`[psychoscript-lab] API on http://127.0.0.1:${port}`)
}