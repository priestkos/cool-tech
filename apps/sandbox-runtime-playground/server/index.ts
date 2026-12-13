import { presetById } from "../lib/presets.ts"
import { buildSrtSettings, defaultPolicyToggles } from "../lib/settings.ts"
import type { PresetId, SrtSettings } from "../lib/types.ts"
import { getSrtStatus, runPreset } from "./srt-runner.ts"

const port = Number(process.env.SRT_PLAYGROUND_API_PORT ?? "3922")
const token = crypto.randomUUID() + crypto.randomUUID()
const MAX_BODY_BYTES = 64 * 1024
let activeRequests = 0

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } })
}
function validHost(host: string) {
  try {
    const parsed = new URL(`http://${host}`)
    return parsed.host === host && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)
  } catch { return false }
}
async function readBody(req: Request): Promise<Uint8Array | null> {
  const reader = req.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let length = 0
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; void reader.cancel().catch(() => {}) }, 30_000)
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > MAX_BODY_BYTES) { await reader.cancel().catch(() => {}); return null }
      chunks.push(value)
    }
  } finally { clearTimeout(timer); reader.releaseLock() }
  if (timedOut) return null
  const result = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength }
  return result
}
function validSettings(value: unknown): value is SrtSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  if (Object.keys(v).sort().join() !== "filesystem,network") return false
  const f = v.filesystem as Record<string, unknown> | null
  const n = v.network as Record<string, unknown> | null
  if (!f || !n || typeof f !== "object" || typeof n !== "object" || Array.isArray(f) || Array.isArray(n)) return false
  if (Object.keys(f).sort().join() !== "allowRead,allowWrite,denyRead,denyWrite" || Object.keys(n).sort().join() !== "allowedDomains,deniedDomains") return false
  return [...Object.values(f), ...Object.values(n)].every(a => Array.isArray(a) && a.length <= 64 && a.every(s => typeof s === "string" && s.length <= 256))
}

export async function handleRequest(req: Request) {
  const host = req.headers.get("host") ?? ""
  const origin = req.headers.get("origin")
  if (!validHost(host) || (origin !== null && origin !== `http://${host}`)) return json({ error: "Forbidden" }, 403)
  const url = new URL(req.url)
  if (url.pathname === "/api/token" && req.method === "GET") return new Response(JSON.stringify({ token }), { headers: { "content-type": "application/json", "cache-control": "no-store" } })
  if (url.pathname === "/api/status" && req.method === "GET") return json(await getSrtStatus())
  if (url.pathname !== "/api/run" || req.method !== "POST") return json({ error: "Not found" }, 404)
  if (req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return json({ error: "Expected application/json" }, 415)
  if (req.headers.get("x-lab-token") !== token) return json({ error: "Forbidden" }, 403)
  if (activeRequests >= 1) return json({ error: "Busy" }, 429)
  activeRequests++
  try {
    const bytes = await readBody(req)
    if (!bytes) return json({ error: "Request too large or timed out" }, 413)
    let body: Record<string, unknown>
    try { body = JSON.parse(new TextDecoder().decode(bytes)) } catch { return json({ error: "Invalid JSON" }, 400) }
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(k => !["presetId", "settings", "useReal"].includes(k))) return json({ error: "Invalid request" }, 400)
    if (typeof body.presetId !== "string" || !presetById(body.presetId) || typeof body.useReal !== "boolean") return json({ error: "Invalid preset or mode" }, 400)
    if (body.useReal && "settings" in body) return json({ error: "Real settings are server-owned" }, 400)
    if (!body.useReal && !validSettings(body.settings)) return json({ error: "Invalid simulated settings" }, 400)
    const settings = body.useReal ? buildSrtSettings(defaultPolicyToggles()) : body.settings as SrtSettings
    return json(await runPreset(body.presetId as PresetId, settings, body.useReal))
  } catch {
    return json({ error: "Preset execution failed" }, 500)
  } finally { activeRequests-- }
}

if (import.meta.main) {
  Bun.serve({ hostname: "127.0.0.1", port, fetch: handleRequest })
  console.log(`[sandbox-runtime-playground] API on http://127.0.0.1:${port}`)
}
