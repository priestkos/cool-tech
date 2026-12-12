import {
  filterRules,
  listUpstreamRules,
  runDetection,
  sanitizeFilename,
  sanitizePlatform,
} from "./detector-adapter.ts"

const port = Number(process.env.UNSLOP_LAB_API_PORT ?? "5188")

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

function isLoopbackOrigin(origin: string | null): boolean {
  if (origin === null) return true
  try {
    return LOOPBACK_HOSTS.has(new URL(origin).hostname)
  } catch {
    return false
  }
}

function rejectUnsafePost(req: Request): Response | null {
  if (!isLoopbackOrigin(req.headers.get("Origin"))) {
    return json({ error: "Cross-origin requests are not allowed" }, 403)
  }
  const type = req.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase()
  if (type !== "application/json") {
    return json({ error: "Content-Type must be application/json" }, 415)
  }
  return null
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "POST") {
    const rejected = rejectUnsafePost(req)
    if (rejected) return rejected
  }

  const url = new URL(req.url)

  if (url.pathname === "/api/health" && req.method === "GET") {
    return json({ ok: true, upstream: "unslop-anything@3.5.0" })
  }

  if (url.pathname === "/api/rules" && req.method === "GET") {
    const platformParam = url.searchParams.get("platform")
    const query = url.searchParams.get("q") ?? ""
    let platform: ReturnType<typeof sanitizePlatform> | undefined
    try {
      platform = platformParam ? sanitizePlatform(platformParam) : undefined
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : String(err) }, 400)
    }
    const rules = filterRules(listUpstreamRules(), query, platform)
    return json({ count: rules.length, rules })
  }

  if (url.pathname === "/api/detect" && req.method === "POST") {
    let body: { code?: string; filename?: string; platform?: unknown }
    try {
      body = (await req.json()) as { code?: string; filename?: string; platform?: unknown }
    } catch {
      return json({ error: "Invalid JSON body" }, 400)
    }

    if (typeof body.code !== "string" || !body.code.trim()) {
      return json({ error: "code is required" }, 400)
    }
    if (typeof body.filename !== "string" || !body.filename.trim()) {
      return json({ error: "filename is required" }, 400)
    }

    try {
      const platform = sanitizePlatform(body.platform ?? "web")
      sanitizeFilename(body.filename)
      const result = runDetection({
        code: body.code,
        filename: body.filename,
        platform,
      })
      return json(result)
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : String(err) }, 400)
    }
  }

  return json({ error: "Not found" }, 404)
}

if (import.meta.main) {
  Bun.serve({
    port,
    hostname: "127.0.0.1",
    fetch: handleRequest,
  })
  console.log(`unslop-detector-lab API on http://127.0.0.1:${port}`)
}