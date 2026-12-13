import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { isFixtureId, loadLintReport } from "./lint-loader"

describe("lint loader", () => {
  test("recognises fixture ids", () => {
    expect(isFixtureId("sloppy")).toBe(true)
    expect(isFixtureId("cleaned")).toBe(true)
    expect(isFixtureId("other")).toBe(false)
    expect(isFixtureId("")).toBe(false)
    expect(isFixtureId("Sloppy")).toBe(false)
  })

  test("loads committed sloppy report from disk", async () => {
    const root = join(import.meta.dir, "../..")
    const raw = readFileSync(join(root, "public/lint/sloppy.json"), "utf8")
    const parsed = JSON.parse(raw)
    expect(parsed.summary.files).toBeGreaterThan(0)
    expect(parsed.findings.length).toBeGreaterThan(0)

    const originalFetch = globalThis.fetch
    globalThis.fetch = async () =>
      new Response(raw, { status: 200, headers: { "Content-Type": "application/json" } })
    try {
      const report = await loadLintReport("sloppy")
      expect(report.summary.render).toBeDefined()
      expect(report.findings[0]?.gate).toBeDefined()
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test("throws when the report responds 404", async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () => new Response("missing", { status: 404 })
    try {
      await expect(loadLintReport("sloppy")).rejects.toThrow(/sloppy: HTTP 404/)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test("throws when the report JSON has the wrong shape", async () => {
    const originalFetch = globalThis.fetch
    const bodies = ["{}", JSON.stringify({ summary: {}, findings: "nope" })]
    try {
      for (const body of bodies) {
        globalThis.fetch = async () =>
          new Response(body, {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        await expect(loadLintReport("sloppy")).rejects.toThrow(/Invalid lint report/)
      }
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})