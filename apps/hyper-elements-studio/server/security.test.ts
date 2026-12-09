import { afterAll, beforeAll, expect, test } from "bun:test"
import { createServer, type ViteDevServer } from "vite"
import { createHyperApiMiddleware } from "./hyper-api"

let server: ViteDevServer
let base: string
beforeAll(async () => {
  server = await createServer({ configFile: false, plugins: [{ name: "studio-test", configureServer(s) { s.middlewares.use(createHyperApiMiddleware()) } }], server: { host: "127.0.0.1", port: 0 }, logLevel: "silent" })
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === "string") throw new Error("server did not start")
  base = `http://127.0.0.1:${address.port}`
})
afterAll(async () => { await server?.close() })

test("refuses a cross-site text/plain request", async () => {
  const response = await fetch(`${base}/api/studio`, { method: "POST", headers: { origin: "https://attacker.example", "content-type": "text/plain" }, body: JSON.stringify({ action: "outline" }) })
  expect(response.status).toBe(403)
})

test("same-origin token allows a normal outline request", async () => {
  const { token } = await (await fetch(`${base}/api/studio/token`)).json() as { token: string }
  const response = await fetch(`${base}/api/studio`, { method: "POST", headers: { origin: base, "content-type": "application/json", "x-studio-token": token }, body: JSON.stringify({ action: "outline" }) })
  expect(response.status).toBe(200)
  expect((await response.json() as { ok: boolean }).ok).toBe(true)
})

test("streamed oversized input receives 413 from the real server", async () => {
  const { token } = await (await fetch(`${base}/api/studio/token`)).json() as { token: string }
  const response = await fetch(`${base}/api/studio`, { method: "POST", headers: { "content-type": "application/json", "x-studio-token": token }, body: "x".repeat(2 * 1024 * 1024) })
  expect(response.status).toBe(413)
})

test("refuses an unauthenticated same-origin JSON request", async () => {
  const response = await fetch(`${base}/api/studio`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "outline" }) })
  expect(response.status).toBe(403)
})
