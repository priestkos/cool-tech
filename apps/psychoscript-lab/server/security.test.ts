import { expect, test } from "bun:test"
import { dropSession, getSession, startSuspendableSession, suspendSession } from "../lib/lab-runner"
import { handleRequest } from "./index"

test("rejects an unrelated loopback origin", async () => {
  const request = new Request("http://localhost:4177/api/token", {
    headers: { host: "localhost:4177", origin: "http://localhost:9999" },
  })
  expect((await handleRequest(request)).status).toBe(403)
})

test("blocks forged Host, plain text, missing token and wildcard CORS", async () => {
  const url = "http://localhost:4177/api/run"
  const request = (headers: Record<string, string>) => new Request(url, { method: "POST", headers, body: "{}" })
  expect((await handleRequest(request({ host: "evil.example:4177", "content-type": "application/json" }))).status).toBe(403)
  expect((await handleRequest(request({ host: "localhost:4177", "content-type": "text/plain" }))).status).toBe(415)
  expect((await handleRequest(request({ host: "localhost:4177", "content-type": "application/json" }))).status).toBe(403)
  const health = await handleRequest(new Request("http://localhost:4177/api/health", { headers: { host: "localhost:4177" } }))
  expect(health.headers.get("access-control-allow-origin")).toBeNull()
})

test("refuses a cross-site session creation", async () => {
  const request = new Request("http://localhost:4177/api/session/start", {
    method: "POST",
    headers: { host: "localhost:4177", origin: "https://attacker.example", "content-type": "application/json" },
    body: JSON.stringify({ code: "1+1" }),
  })
  expect((await handleRequest(request)).status).toBe(403)
})

test("rejects a streamed body over the limit", async () => {
  const host = "localhost:4177"
  const tokenRes = await handleRequest(new Request("http://localhost:4177/api/token", { headers: { host } }))
  const { token } = await tokenRes.json() as { token: string }
  let count = 0
  const stream = new ReadableStream({ pull(c) { if (++count > 5) c.close(); else c.enqueue(new Uint8Array(1024 * 1024)) } })
  const req = new Request("http://localhost:4177/api/run", { method: "POST", headers: { host, "content-type": "application/json", "x-lab-token": token }, body: stream })
  expect((await handleRequest(req)).status).toBe(413)
})

test("normal pause and snapshot still work", async () => {
  const session = startSuspendableSession('return await weather.poll("Berlin")', 5_000)
  await Bun.sleep(200)
  const result = await suspendSession(session.id)
  expect(result.suspended).toBe(true)
  expect(getSession(session.id)).toBeUndefined()
}, 120000)

test("releases sessions that finish without a suspend", async () => {
  const session = startSuspendableSession("1+1")
  await session.running
  await Bun.sleep(5)
  expect(getSession(session.id)).toBeUndefined()
})

test("caps concurrent sessions and permits a new one after cleanup", async () => {
  const sessions = Array.from({ length: 8 }, () => startSuspendableSession('return await weather.poll("Berlin")', 1_500))
  try {
    expect(() => startSuspendableSession('return await weather.poll("Berlin")', 1_500)).toThrow("Too many sessions")
    dropSession(sessions[0]!.id)
    await sessions[0]!.running.catch(() => {})
    const replacement = startSuspendableSession('return await weather.poll("Berlin")', 1_500)
    dropSession(replacement.id)
    await replacement.running.catch(() => {})
  } finally {
    sessions.forEach((s) => dropSession(s.id))
    await Promise.all(sessions.map((s) => s.running.catch(() => {})))
  }
}, 120000)

test("expires and interrupts a long session", async () => {
  const session = startSuspendableSession('return await weather.poll("Berlin")', 1_500)
  try {
    const originalNow = Date.now
    Date.now = () => originalNow() + 31_000
    try { expect(getSession(session.id)).toBeUndefined() } finally { Date.now = originalNow }
  } finally {
    dropSession(session.id)
    await session.running.catch(() => {})
  }
}, 120000)

