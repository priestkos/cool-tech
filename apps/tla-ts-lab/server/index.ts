import { runVerify } from "./verify-runner.ts"
import { resolveNode26Bin } from "./node-path.ts"

const port = Number(process.env.TLA_TS_LAB_API_PORT ?? "3951")

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  })
}

Bun.serve({
  hostname: "127.0.0.1",
  port,
  async fetch(req) {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    const url = new URL(req.url)

    if (url.pathname === "/api/status" && req.method === "GET") {
      const nodeBin = resolveNode26Bin()
      return json({
        ready: nodeBin !== undefined,
        nodeBin: nodeBin ? "configured" : "missing",
        tlaVersion: "0.0.21",
      })
    }

    if (url.pathname === "/api/verify" && req.method === "POST") {
      const contentLength = req.headers.get("content-length")
      if (contentLength && Number.parseInt(contentLength, 10) > 120_000) {
        return json({ ok: false, error: "Request body too large" }, 413)
      }

      let body: { source?: string; fileName?: string }
      try {
        body = await req.json()
      } catch {
        return json({ ok: false, error: "Invalid JSON body" }, 400)
      }

      const { source, fileName } = body
      if (typeof source !== "string" || typeof fileName !== "string") {
        return json({ ok: false, error: "source and fileName are required strings" }, 400)
      }

      const result = await runVerify(source, fileName)
      if (!result.ok) {
        return json(result, result.error.includes("limit") ? 413 : 502)
      }
      return json(result)
    }

    return json({ error: "Not found" }, 404)
  },
})

console.log(`[tla-ts-lab] API on http://127.0.0.1:${port}`)