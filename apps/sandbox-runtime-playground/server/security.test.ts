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
