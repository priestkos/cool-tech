import { expect, test } from "bun:test"
import { handleRequest } from "./index"
import { buildSrtSettings, defaultPolicyToggles } from "../lib/settings"

const url = "http://127.0.0.1:3922/api/run"
const host = "127.0.0.1:3922"
const settings = buildSrtSettings(defaultPolicyToggles())
async function post(value: unknown, headers: Record<string, string> = {}) {
  const auth = await handleRequest(new Request('http://127.0.0.1:3922/api/token', { headers: { host } }))
  const { token } = await auth.json() as { token: string }
  return handleRequest(new Request(url, { method: "POST", headers: { host, "content-type": "application/json", "x-lab-token": token, ...headers }, body: JSON.stringify(value) }))
}
test("refuses a cross-site preset", async () => {
  expect((await post({presetId: "read-ssh", settings, useReal: false}, { origin: "https://evil.example" })).status).toBe(403)
})
test("rejects unknown presets", async () => {
  expect((await post({presetId: "not-a-preset", settings, useReal: false})).status).toBe(400)
})
test("blocks forged Host, unmatched Origin, text/plain and missing token", async () => {
  expect((await post({presetId: "read-ssh", settings, useReal: false}, { host: "evil.example" })).status).toBe(403)
  expect((await post({presetId: "read-ssh", settings, useReal: false}, { origin: "http://localhost:9000" })).status).toBe(403)
  expect((await post({presetId: "read-ssh", settings, useReal: false}, { "content-type": "text/plain" })).status).toBe(415)
  expect((await handleRequest(new Request(url, {method: "POST", headers: {host, "content-type": "application/json"}, body: "{}"}))).status).toBe(403)
})
test("same-origin simulation retains policy controls", async () => {
  const res = await post({presetId: "read-ssh", settings, useReal: false}, { origin: "http://127.0.0.1:3922" })
  expect(res.status).toBe(200)
  expect((await res.json() as {mode: string; allowed: boolean}).allowed).toBe(false)
})
test("rejects malformed types, extra keys and oversized payloads", async () => {
  for (const body of [null, [], {presetId: {}, settings, useReal: false}, {presetId: "read-ssh", settings, useReal: "false"}, {presetId: "read-ssh", settings: {}, useReal: false}, {presetId: "read-ssh", settings, useReal: false, extra: true}]) {
    expect((await post(body)).status).toBe(400)
  }
  expect((await post({presetId: "read-ssh", settings, useReal: false, padding: "x".repeat(128 * 1024)})).status).toBe(413)
})
test("rejects caller-supplied settings for real execution", async () => {
  expect((await post({presetId: "read-ssh", settings, useReal: true})).status).toBe(400)
})

test("accepts localhost and ipv6 loopback with a charset json content type", async () => {
  for (const loopback of ["localhost:3922", "[::1]:3922"]) {
    const tokenRes = await handleRequest(new Request("http://127.0.0.1:3922/api/token", { headers: { host: loopback } }))
    expect(tokenRes.status).toBe(200)
    const { token } = await tokenRes.json() as { token: string }
    const res = await handleRequest(new Request(url, {
      method: "POST",
      headers: {
        host: loopback,
        origin: `http://${loopback}`,
        "content-type": "application/json; charset=utf-8",
        "x-lab-token": token,
      },
      body: JSON.stringify({ presetId: "read-ssh", settings, useReal: false }),
    }))
    expect(res.status).toBe(200)
  }
})

test("rejects wildcard bind hosts, https and opaque origins, and a bad token", async () => {
  const body = { presetId: "read-ssh", settings, useReal: false }
  expect((await post(body, { host: "0.0.0.0:3922" })).status).toBe(403)
  expect((await post(body, { origin: "https://127.0.0.1:3922" })).status).toBe(403)
  expect((await post(body, { origin: "null" })).status).toBe(403)
  expect((await post(body, { "x-lab-token": "nope" })).status).toBe(403)
})

test("rejects truncated json", async () => {
  const auth = await handleRequest(new Request("http://127.0.0.1:3922/api/token", { headers: { host } }))
  const { token } = await auth.json() as { token: string }
  const res = await handleRequest(new Request(url, {
    method: "POST",
    headers: { host, "content-type": "application/json", "x-lab-token": token },
    body: "{",
  }))
  expect(res.status).toBe(400)
})

test("enforces settings array caps without mutating the shared fixture", async () => {
  const before = JSON.stringify(settings)
  const tooMany = structuredClone(settings)
  tooMany.filesystem.allowRead = Array.from({ length: 65 }, () => "a")
  expect((await post({ presetId: "read-ssh", settings: tooMany, useReal: false })).status).toBe(400)

  const tooLong = structuredClone(settings)
  tooLong.network.allowedDomains = ["a".repeat(257)]
  expect((await post({ presetId: "read-ssh", settings: tooLong, useReal: false })).status).toBe(400)

  const numeric = JSON.parse(JSON.stringify(settings)) as { network: { deniedDomains: unknown } }
  numeric.network.deniedDomains = JSON.parse("[1]")
  expect((await post({ presetId: "read-ssh", settings: numeric, useReal: false })).status).toBe(400)

  const atCap = structuredClone(settings)
  atCap.filesystem.allowRead = Array.from({ length: 64 }, () => "a".repeat(256))
  const accepted = await post({ presetId: "read-ssh", settings: atCap, useReal: false })
  expect(accepted.status).toBe(200)
  expect((await accepted.json() as { mode: string }).mode).toBe("simulated")
  expect(JSON.stringify(settings)).toBe(before)
})

test("keeps a 64 KiB json body and rejects one extra byte", async () => {
  const skeleton = { presetId: "read-ssh", settings, useReal: false, padding: "" }
  const L = new TextEncoder().encode(JSON.stringify(skeleton)).length
  expect(L).toBeLessThan(65536)
  const atCap = { presetId: "read-ssh", settings, useReal: false, padding: "x".repeat(65536 - L) }
  const over = { presetId: "read-ssh", settings, useReal: false, padding: "x".repeat(65536 - L + 1) }
  expect(new TextEncoder().encode(JSON.stringify(atCap)).length).toBe(65536)
  expect(new TextEncoder().encode(JSON.stringify(over)).length).toBe(65537)
  expect((await post(atCap)).status).toBe(400)
  expect((await post(over)).status).toBe(413)
})

test("rejects a second post while a request body is still open", async () => {
  const auth = await handleRequest(new Request("http://127.0.0.1:3922/api/token", { headers: { host } }))
  const { token } = await auth.json() as { token: string }
  let release: (() => void) | undefined
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      return new Promise<void>((resolve) => {
        release = () => {
          controller.close()
          resolve()
        }
      })
    },
  })
  const first = handleRequest(new Request(url, {
    method: "POST",
    headers: { host, "content-type": "application/json", "x-lab-token": token },
    body: stream,
    duplex: "half",
  }))
  try {
    const second = await post({ presetId: "read-ssh", settings, useReal: false })
    expect(second.status).toBe(429)
  } finally {
    release?.()
  }
  expect((await first).status).toBe(400)
  expect((await post({ presetId: "read-ssh", settings, useReal: false })).status).toBe(200)
})
