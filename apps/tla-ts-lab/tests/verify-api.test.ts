import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"

const appDir = join(import.meta.dir, "..")
const port = 41000 + Math.floor(Math.random() * 1000)
const base = `http://127.0.0.1:${port}`

let server: ReturnType<typeof Bun.spawn> | undefined

async function waitForApi() {
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/api/status`)
      if (res.ok) return
    } catch {
      // Server is still starting.
    }
    await Bun.sleep(25)
  }
  throw new Error("TLA-ts API did not start")
}

beforeAll(async () => {
  server = Bun.spawn(["bun", "server/index.ts"], {
    cwd: appDir,
    env: { ...process.env, TLA_TS_LAB_API_PORT: String(port) },
    stdout: "pipe",
    stderr: "pipe",
  })
  await waitForApi()
})

afterAll(() => {
  server?.kill()
})

describe("verify API gates", () => {
  test("reports worker readiness without leaking the node path", async () => {
    const res = await fetch(`${base}/api/status`)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ready: boolean; nodeBin: string; tlaVersion: string }
    expect(typeof body.ready).toBe("boolean")
    expect(["configured", "missing"]).toContain(body.nodeBin)
    expect(body.tlaVersion).toBe("0.0.21")
  })

  test("rejects invalid JSON, missing fields, and oversized bodies", async () => {
    const invalid = await fetch(`${base}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toEqual({ ok: false, error: "Invalid JSON body" })

    const missing = await fetch(`${base}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "let x = 1" }),
    })
    expect(missing.status).toBe(400)
    expect(await missing.json()).toEqual({
      ok: false,
      error: "source and fileName are required strings",
    })

    const oversized = await fetch(`${base}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "x".repeat(120_001),
    })
    expect(oversized.status).toBe(413)
    expect(await oversized.json()).toEqual({ ok: false, error: "Request body too large" })
  })

  test("maps a 96 KB source over the verify limit to 413", async () => {
    const res = await fetch(`${base}/api/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "x".repeat(96 * 1024 + 1), fileName: "big.ts" }),
    })
    expect(res.status).toBe(413)
    expect(await res.json()).toEqual({ ok: false, error: "Source exceeds 96 KB limit" })
  })

  test("returns 404 for unknown routes and 204 for CORS preflight", async () => {
    const missing = await fetch(`${base}/api/nope`)
    expect(missing.status).toBe(404)
    const preflight = await fetch(`${base}/api/verify`, { method: "OPTIONS" })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*")
  })
})
