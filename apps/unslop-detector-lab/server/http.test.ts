import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { handleRequest } from "./index.ts"

const DETECT = "http://127.0.0.1:5188/api/detect"
const CLEAN = `export default function Zones() {
  return <main><h1>Zones</h1><button type="button">Add</button></main>;
}`

const originalError = console.error

beforeAll(() => {
  console.error = () => {}
})

afterAll(() => {
  console.error = originalError
})

function post(
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  const payload = typeof body === "string" ? body : JSON.stringify(body)
  return handleRequest(
    new Request(url, {
      method: "POST",
      headers,
      body: payload,
    }),
  )
}

describe("detect request guard", () => {
  test("rejects a foreign Origin before accepting the body", async () => {
    const response = await post(
      DETECT,
      { code: CLEAN, filename: "Zones.tsx" },
      { origin: "https://evil.example", "content-type": "application/json" },
    )
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: "Cross-origin requests are not allowed" })
  })

  test("rejects the opaque Origin sent by a sandboxed frame", async () => {
    const response = await post(
      DETECT,
      { code: CLEAN, filename: "Zones.tsx" },
      { origin: "null", "content-type": "application/json" },
    )
    expect(response.status).toBe(403)
  })

  test("rejects a lookalike loopback host", async () => {
    const response = await post(
      DETECT,
      { code: CLEAN, filename: "Zones.tsx" },
      { origin: "http://127.0.0.1.evil.example", "content-type": "application/json" },
    )
    expect(response.status).toBe(403)
  })

  test("rejects non-JSON content types", async () => {
    for (const contentType of ["text/plain", "application/x-www-form-urlencoded"]) {
      const response = await post(
        DETECT,
        '{"code":"x","filename":"A.tsx"}',
        { origin: "http://127.0.0.1:5173", "content-type": contentType },
      )
      expect(response.status).toBe(415)
      expect(await response.json()).toEqual({ error: "Content-Type must be application/json" })
    }
    const missing = await post(DETECT, "{}", { origin: "http://localhost:5173" })
    expect(missing.status).toBe(415)
  })

  test("accepts a charset parameter on application/json", async () => {
    const response = await post(
      DETECT,
      { code: CLEAN, filename: "Zones.tsx" },
      {
        origin: "http://127.0.0.1:5173",
        "content-type": "Application/JSON; charset=UTF-8",
      },
    )
    expect(response.status).toBe(200)
    const body = (await response.json()) as { score: { score: number }; filename?: string }
    expect(body.score.score).toBe(24)
  })

  test("allows missing Origin and IPv6 loopback for local clients", async () => {
    for (const headers of [
      { "content-type": "application/json" },
      { origin: "http://[::1]:5173", "content-type": "application/json" },
      { origin: "http://localhost:5173", "content-type": "application/json" },
    ] as Record<string, string>[]) {
      const response = await post(DETECT, { code: CLEAN, filename: "Zones.tsx" }, headers)
      expect(response.status).toBe(200)
    }
  })

  test("rejects invalid JSON and incomplete scan fields", async () => {
    const invalid = await post(DETECT, "{", {
      origin: "http://127.0.0.1:5173",
      "content-type": "application/json",
    })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toEqual({ error: "Invalid JSON body" })

    const noCode = await post(
      DETECT,
      { code: "   ", filename: "Zones.tsx" },
      { origin: "http://127.0.0.1:5173", "content-type": "application/json" },
    )
    expect(noCode.status).toBe(400)
    expect(await noCode.json()).toEqual({ error: "code is required" })

    const noFile = await post(
      DETECT,
      { code: CLEAN, filename: "  " },
      { origin: "http://127.0.0.1:5173", "content-type": "application/json" },
    )
    expect(noFile.status).toBe(400)
    expect(await noFile.json()).toEqual({ error: "filename is required" })
  })

  test("hides filename, platform, and size failures behind one message", async () => {
    const cases = [
      { code: CLEAN, filename: "../secret.tsx", platform: "web" },
      { code: CLEAN, filename: "..\\secret.tsx", platform: "web" },
      { code: CLEAN, filename: "nested/Zones.tsx", platform: "web" },
      { code: CLEAN, filename: "Zones.tsx", platform: "desktop" },
      { code: "a".repeat(100 * 1024 + 1), filename: "Zones.tsx", platform: "web" },
    ]
    for (const body of cases) {
      const response = await post(DETECT, body, {
        origin: "http://127.0.0.1:5173",
        "content-type": "application/json",
      })
      expect(response.status).toBe(400)
      const payload = await response.json()
      expect(payload).toEqual({ error: "Scan request could not be processed" })
    }
  })
})

describe("rules and health", () => {
  test("health ignores Origin because it is not a scan", async () => {
    const response = await handleRequest(
      new Request("http://127.0.0.1:5188/api/health", {
        headers: { origin: "https://evil.example" },
      }),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, upstream: "unslop-anything@4.0.0" })
  })

  test("rules reject an unknown platform and filter a query", async () => {
    const bad = await handleRequest(
      new Request("http://127.0.0.1:5188/api/rules?platform=desktop"),
    )
    expect(bad.status).toBe(400)
    expect(await bad.json()).toEqual({ error: "Invalid platform" })

    const ok = await handleRequest(
      new Request("http://127.0.0.1:5188/api/rules?platform=web&q=gradient"),
    )
    expect(ok.status).toBe(200)
    const body = (await ok.json()) as { count: number; rules: Array<{ id: string }> }
    expect(body.count).toBe(body.rules.length)
    expect(body.rules.some((rule) => rule.id.toLowerCase().includes("gradient"))).toBe(true)
  })

  test("unknown routes are 404", async () => {
    const response = await handleRequest(new Request("http://127.0.0.1:5188/api/scan"))
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: "Not found" })
  })
})
