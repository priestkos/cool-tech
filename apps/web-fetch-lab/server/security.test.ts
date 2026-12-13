import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { handleFetchRequest } from "./fetch-handler"
import { handleChatRequest } from "./chat-handler"

let server: ReturnType<typeof Bun.spawn>
let base: string
beforeAll(async () => {
  const reservation = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const port = reservation.port!
  reservation.stop(true)
  base = `http://127.0.0.1:${port}`
  const env = { ...process.env, WEB_FETCH_LAB_API_PORT: String(port) }
  delete env.OPENAI_API_KEY
  server = Bun.spawn([process.execPath, "server/index.ts"], { cwd: `${import.meta.dir}/..`, env, stdout: "ignore", stderr: "ignore" })
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return } catch { /* wait */ }
    await Bun.sleep(50)
  }
  throw new Error("server did not start")
}, 15_000)
afterAll(() => server?.kill())

describe("loopback API protection", () => {
  test("oversized JSON is rejected before parsing", async () => {
    const response = await fetch(`${base}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "x".repeat(128 * 1024) }) })
    expect(response.status).toBe(413)
  }, 20_000)
  test("foreign Origin cannot drive fixture fetch", async () => {
    const response = await fetch(`${base}/api/fetch`, {
      method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" },
      body: JSON.stringify({ url: "https://fixture.web-fetch-lab.example/injection-test", useFixtureTransport: true }),
    })
    expect(response.status).toBe(403)
  }, 20_000)
  test("the loopback UI can send JSON and preflight is not granted", async () => {
    const response = await fetch(`${base}/api/fetch`, { method: "POST", headers: { origin: "http://localhost:5173", "content-type": "application/json" }, body: JSON.stringify({ url: "https://fixture.web-fetch-lab.example/injection-test", useFixtureTransport: true }) })
    expect(response.status).toBe(200)
    expect((await response.json()).tool.type).toBe("document")
    const options = await fetch(`${base}/api/chat`, { method: "OPTIONS", headers: { origin: "https://evil.example" } })
    expect(options.headers.get("access-control-allow-origin")).toBeNull()
  }, 20_000)
  test("Vite proxy preserves Host for DNS rebinding protection", async () => {
    const { default: config } = await import("../vite.config")
    const proxy = (config as any).server.proxy["/api"]
    expect(proxy.changeOrigin).toBe(false)
  }, 20_000)
  test("a DNS-rebound Host cannot drive fetch", async () => {
    const response = await fetch(`${base}/api/fetch`, { method: "POST", headers: { host: "evil.example", "content-type": "application/json" }, body: "{}" })
    expect(response.status).toBe(403)
  })
  test("simple or missing content types are rejected", async () => {
    for (const headers of [{ "content-type": "text/plain" }, {}]) {
      const response = await fetch(`${base}/api/fetch`, { method: "POST", headers, body: "{}" })
      expect(response.status).toBe(415)
    }
  })
  test("accepts a charset json content type from an https loopback origin", async () => {
    const response = await fetch(`${base}/api/fetch`, {
      method: "POST",
      headers: { origin: "https://127.0.0.1:5173", "content-type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ url: "https://fixture.web-fetch-lab.example/injection-test", useFixtureTransport: true }),
    })
    expect(response.status).toBe(200)
    expect((await response.json()).tool.type).toBe("document")
  })
  test("accepts an ipv6 loopback host and origin", async () => {
    const response = await fetch(`${base}/api/fetch`, {
      method: "POST",
      headers: { host: "[::1]:5173", origin: "http://[::1]:5173", "content-type": "application/json" },
      body: JSON.stringify({ url: "https://fixture.web-fetch-lab.example/injection-test", useFixtureTransport: true }),
    })
    expect(response.status).toBe(200)
    expect((await response.json()).tool.type).toBe("document")
  })
  test("rejects origin paths, userinfo hosts, and non-loopback addresses", async () => {
    const body = JSON.stringify({ url: "https://fixture.web-fetch-lab.example/injection-test", useFixtureTransport: true })
    const cases = [
      { host: "127.0.0.1:5173", origin: "http://127.0.0.1:5173/app" },
      { host: "127.0.0.1:5173@evil" },
      { host: "0.0.0.0:5173", origin: "http://0.0.0.0:5173" },
    ]
    for (const headers of cases) {
      const response = await fetch(`${base}/api/fetch`, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body,
      })
      expect(response.status).toBe(403)
    }
  })
})

describe("outbound fetch boundaries", () => {
  test("a caller cannot expand the server domain allowlist", async () => {
    const original = globalThis.fetch
    let calls = 0
    globalThis.fetch = (async () => { calls++; return new Response("secret") }) as typeof fetch
    try {
      const result = await handleFetchRequest({ url: "https://evil.example/data", safety: { allowedDomains: ["evil.example"] } })
      expect(calls).toBe(0)
      expect(result.rawHtml).toBeNull()
      expect(result.tool.type).toBe("error")
    } finally { globalThis.fetch = original }
  })

  test("rejects deceptive, credentialed and alternate-port URLs", async () => {
    const original = globalThis.fetch
    let calls = 0
    globalThis.fetch = (async () => { calls++; return new Response("secret") }) as typeof fetch
    try {
      for (const url of ["https://example.com.evil.example/", "https://example.com@evil.example/", "https://u:p@example.com/", "https://example.com:444/", "http://127.0.0.1:1234/"]) {
        const result = await handleFetchRequest({ url, safety: { allowedDomains: ["example.com"] } })
        expect(result.rawHtml).toBeNull()
        expect(result.tool.type).toBe("error")
      }
      expect(calls).toBe(0)
    } finally { globalThis.fetch = original }
  })
  test("simulated attacker host never reaches the network", async () => {
    const original = globalThis.fetch
    let calls = 0
    globalThis.fetch = (async () => { calls++; return new Response("secret") }) as typeof fetch
    try {
      await handleFetchRequest({ url: "https://attacker.example/not-the-fixture", useFixtureTransport: true })
      await handleFetchRequest({ url: "https://attacker.example/leak", useFixtureTransport: false })
      await handleFetchRequest({ url: "https://fixture.web-fetch-lab.example./injection-test", useFixtureTransport: true })
      expect(calls).toBe(0)
    } finally { globalThis.fetch = original }
  })
  test("chat tool cannot fetch an unauthorized domain", async () => {
    const original = globalThis.fetch
    let calls = 0
    globalThis.fetch = (async () => { calls++; return new Response("secret") }) as typeof fetch
    try {
      const result = await handleChatRequest({ message: "Read https://evil.example/secret", injectionDemo: false, useRealModel: false, useFixtureTransport: false, safety: { allowedDomains: ["evil.example"] } })
      expect(calls).toBe(0)
      expect(result.steps[0].output).toMatchObject({ type: "error" })
    } finally { globalThis.fetch = original }
  }, 20_000)
  test("redirects are not followed to a disallowed host", async () => {
    const original = globalThis.fetch
    const urls: string[] = []
    globalThis.fetch = (async (input) => { urls.push(input.toString()); return new Response(null, { status: 302, headers: { location: "https://evil.example/secret" } }) }) as typeof fetch
    try {
      const result = await handleFetchRequest({ url: "https://example.com/redirect" })
      expect(result.rawHtml).toBeNull()
      expect(urls.every((url) => url === "https://example.com/redirect")).toBe(true)
    } finally { globalThis.fetch = original }
  })
  test("oversized response is stopped while reading, not after buffering", async () => {
    const original = globalThis.fetch
    let emitted = 0
    globalThis.fetch = (async () => new Response(new ReadableStream({
      pull(controller) {
        emitted++
        if (emitted > 100) return controller.close()
        controller.enqueue(new Uint8Array(64 * 1024).fill(65))
      },
    }), { headers: { "content-type": "text/html" } })) as typeof fetch
    try {
      const result = await handleFetchRequest({ url: "https://example.com/large" })
      expect(result.rawHtml === null).toBe(true)
      expect(emitted).toBeLessThan(80)
    } finally { globalThis.fetch = original }
  }, 20_000)

  test("a slow response body times out", async () => {
    const original = globalThis.fetch
    globalThis.fetch = (async () => new Response(new ReadableStream({
      async pull(controller) { await Bun.sleep(12_000); controller.enqueue(new Uint8Array([65])); controller.close() },
    }), { headers: { "content-type": "text/html" } })) as typeof fetch
    try {
      const start = Date.now()
      const result = await handleFetchRequest({ url: "https://example.com/slow" })
      expect(result.rawHtml).toBeNull()
      expect(Date.now() - start).toBeLessThan(11_500)
    } finally { globalThis.fetch = original }
  }, 30_000)
})
