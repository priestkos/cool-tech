import { afterEach, describe, expect, test } from "bun:test"
import { loadParamsSchema } from "./parametric-loader"

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe("loadParamsSchema", () => {
  test("live mode rejects HTML and non-ok responses", async () => {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ knobs: [] }), {
        status: 200,
        headers: { "content-type": "text/html" },
      })
    await expect(loadParamsSchema("live", "cabin")).rejects.toThrow(
      /https:\/\/polyfork\.dev\/cdn\/cabin-params\.json: expected JSON, got text\/html/,
    )

    globalThis.fetch = async () =>
      new Response("nope", { status: 503, headers: { "content-type": "application/json" } })
    await expect(loadParamsSchema("live", "cabin")).rejects.toThrow(/Params 503/)
  })

  test("live mode reads charset-qualified JSON from the polyfork cdn", async () => {
    globalThis.fetch = async (input) => {
      expect(String(input)).toBe("https://polyfork.dev/cdn/cabin-params.json")
      return new Response(JSON.stringify({ knobs: [] }), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8" },
      })
    }
    await expect(loadParamsSchema("live", "cabin")).resolves.toEqual({ knobs: [] })
  })

  test("offline mode loads the public file through the vite base", async () => {
    const expected = `${import.meta.env.BASE_URL ?? "/"}data/cabin-params.json`
    globalThis.fetch = async (input) => {
      expect(String(input)).toBe(expected)
      return new Response(JSON.stringify({ offline: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    }
    await expect(loadParamsSchema("offline", "cabin")).resolves.toEqual({ offline: true })
  })
})
