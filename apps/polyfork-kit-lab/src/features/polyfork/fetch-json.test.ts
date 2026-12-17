import { afterEach, describe, expect, test } from "bun:test"
import { fetchJson } from "./fetch-json"

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe("fetchJson", () => {
  test("parses JSON when the content type includes json, ignoring case and parameters", async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "Application/JSON; charset=utf-8" },
      })
    await expect(fetchJson("/diagram-design/manifest.json")).resolves.toEqual({ ok: true })
  })

  test("accepts a vendor json media type", async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { "content-type": "application/vnd.api+json" },
      })
    await expect(fetchJson("/diagram-design/manifest.json")).resolves.toEqual({ items: [] })
  })

  test("rejects an HTML 200 from the Pages fallback even when the body is JSON", async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    await expect(fetchJson("/diagram-design/manifest.json")).rejects.toThrow(
      /Could not load \/diagram-design\/manifest\.json: expected JSON, got text\/html/,
    )
  })

  test("rejects a 200 with no content type", async () => {
    globalThis.fetch = async () => new Response("{}", { status: 200 })
    await expect(fetchJson("/diagram-design/manifest.json")).rejects.toThrow(
      /expected JSON, got text\/html \(status 200\)/,
    )
  })

  test("rejects a non-ok response without parsing the body", async () => {
    globalThis.fetch = async () =>
      new Response("not-json", {
        status: 502,
        headers: { "content-type": "application/json" },
      })
    await expect(fetchJson("/diagram-design/manifest.json")).rejects.toThrow(/HTTP 502/)
  })
})
