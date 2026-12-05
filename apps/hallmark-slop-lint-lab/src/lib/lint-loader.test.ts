import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { isFixtureId, loadLintReport } from "./lint-loader"

describe("lint loader", () => {
  test("recognises fixture ids", () => {
    expect(isFixtureId("sloppy")).toBe(true)
    expect(isFixtureId("cleaned")).toBe(true)
    expect(isFixtureId("other")).toBe(false)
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
})