import { analyzeInput, getStatus, reviewInput, WorkspaceError } from "./ocr-runner.ts"

const port = Number(process.env.OCR_PLAYGROUND_API_PORT ?? "3955")
const MAX_DIFF_BYTES = 100 * 1024

// The UI reaches this API through Vite's same-origin proxy, so no CORS is granted. Any web page
// can still fire a "simple" cross-site POST at a loopback port, so POSTs must also come from a
// loopback origin (or no browser at all) and be JSON, which a foreign page cannot send without
// a CORS preflight that this server never approves.
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

function isLoopbackOrigin(origin: string | null): boolean {
  if (origin === null) return true // not a browser request (curl, tests)
  try {
    return LOOPBACK_HOSTS.has(new URL(origin).hostname)
  } catch {
    return false // includes the opaque "null" origin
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

function handleWorkspaceError(err: unknown) {
  if (err instanceof WorkspaceError) {
    return json({ error: err.message }, err.status)
  }
  console.error(err)
  return json({ error: "Internal server error" }, 500)
}

export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "POST") {
    const rejected = rejectUnsafePost(req)
    if (rejected) return rejected
  }

  const url = new URL(req.url)

  if (url.pathname === "/api/status" && req.method === "GET") {
    return json(await getStatus())
  }

  if (url.pathname === "/api/analyze" && req.method === "POST") {
    let body: { sampleId?: string; diff?: string }
    try {
      body = await req.json()
    } catch {
      return json({ error: "Invalid JSON body" }, 400)
    }

    if (body.diff) {
      const bytes = new TextEncoder().encode(body.diff).byteLength
      if (bytes > MAX_DIFF_BYTES) {
        return json({ error: "Diff exceeds 100 KB limit" }, 413)
      }
    }

    if (!body.sampleId && !body.diff) {
      return json({ error: "sampleId or diff is required" }, 400)
    }

    try {
      return json(await analyzeInput(body))
    } catch (err) {
      return handleWorkspaceError(err)
    }
  }

  if (url.pathname === "/api/review" && req.method === "POST") {
    let body: { sampleId?: string; diff?: string }
    try {
      body = await req.json()
    } catch {
      return json({ error: "Invalid JSON body" }, 400)
    }

    if (body.diff) {
      const bytes = new TextEncoder().encode(body.diff).byteLength
      if (bytes > MAX_DIFF_BYTES) {
        return json({ error: "Diff exceeds 100 KB limit" }, 413)
      }
    }

    if (!body.sampleId && !body.diff) {
      return json({ error: "sampleId or diff is required" }, 400)
    }

    try {
      return json(await reviewInput(body))
    } catch (err) {
      return handleWorkspaceError(err)
    }
  }

  return json({ error: "Not found" }, 404)
}

if (import.meta.main) {
  Bun.serve({ hostname: "127.0.0.1", port, fetch: handleRequest })
  console.log(`[open-code-review-playground] API on http://127.0.0.1:${port}`)
}
