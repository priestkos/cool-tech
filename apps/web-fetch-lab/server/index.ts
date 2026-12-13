import { injectionPageHtml } from "./fixtures"
import { handleFetchRequest } from "./fetch-handler"
import { handleChatRequest } from "./chat-handler"
import { isChatRequest, isFetchRequest } from "./request-validation"

const port = Number(process.env.WEB_FETCH_LAB_API_PORT ?? "3921")

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  })
}

const MAX_REQUEST_BYTES = 64 * 1024

async function parseJson<T>(request: Request, validate: (value: unknown) => value is T): Promise<T | Response> {
  const reader = request.body?.getReader()
  if (!reader) return json({ error: "Invalid JSON" }, 400)
  const chunks: Uint8Array[] = []
  let size = 0
  let body: unknown
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_REQUEST_BYTES) {
        void reader.cancel().catch(() => {})
        return json({ error: "Request body too large" }, 413)
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    body = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return json({ error: "Invalid JSON" }, 400)
  } finally { reader.releaseLock() }
  return validate(body) ? body : json({ error: "Invalid request body" }, 400)
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

function loopbackHost(host: string | null): boolean {
  if (!host || /[\s/@\\?#]/.test(host)) return false
  try { return LOOPBACK_HOSTS.has(new URL(`http://${host}`).hostname) } catch { return false }
}

function loopbackOrigin(origin: string): boolean {
  try {
    const url = new URL(origin)
    return ["http:", "https:"].includes(url.protocol) && url.origin === origin && LOOPBACK_HOSTS.has(url.hostname)
  } catch { return false }
}

Bun.serve({
  hostname: "127.0.0.1",
  port,
  async fetch(request) {
    if (request.method === "POST") {
      const origin = request.headers.get("origin")
      if (!loopbackHost(request.headers.get("host")) || (origin !== null && !loopbackOrigin(origin))) {
        return json({ error: "Cross-origin requests are not allowed" }, 403)
      }
      if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
        return json({ error: "Content-Type must be application/json" }, 415)
      }
    }
    const { pathname } = new URL(request.url)

    if (request.method === "GET" && pathname === "/api/health") {
      return json({ ok: true })
    }

    if (request.method === "GET" && pathname === "/api/config") {
      return json({ realModelAvailable: Boolean(process.env.OPENAI_API_KEY) })
    }

    if (request.method === "GET" && pathname === "/api/fixtures/injection") {
      return new Response(injectionPageHtml(), {
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    }

    if (request.method === "POST" && pathname === "/api/fetch") {
      try {
        const body = await parseJson(request, isFetchRequest)
        if (body instanceof Response) return body
        const result = await handleFetchRequest(body)
        return json(result)
      } catch {
        console.error("Fetch request failed")
        return json({ error: "Unable to process request" }, 500)
      }
    }

    if (request.method === "POST" && pathname === "/api/chat") {
      try {
        const body = await parseJson(request, isChatRequest)
        if (body instanceof Response) return body
        const result = await handleChatRequest({
          message: body.message,
          injectionDemo: body.injectionDemo ?? false,
          useRealModel: body.useRealModel ?? false,
          useFixtureTransport: body.useFixtureTransport ?? false,
          safety: body.safety,
        })
        return json({
          ...result,
          realModelAvailable: Boolean(process.env.OPENAI_API_KEY),
        })
      } catch {
        console.error("Chat request failed")
        return json({ error: "Unable to process request" }, 500)
      }
    }

    return new Response("Not found", { status: 404 })
  },
})

console.log(`Web Fetch Lab API listening on http://localhost:${port}`)
