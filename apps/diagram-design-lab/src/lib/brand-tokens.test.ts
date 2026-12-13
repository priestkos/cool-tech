import { describe, expect, test } from "bun:test"
import { DEFAULT_LIGHT_TOKENS, patchDiagramHtml } from "./brand-tokens"

const SAMPLE = `<!DOCTYPE html><html><head><link href="https://fonts.googleapis.com/css2?family=Geist" rel="stylesheet">
<style>:root { --color-accent: #000; }</style></head><body>ok</body></html>`

describe("patchDiagramHtml", () => {
  test("strips google fonts and injects accent token", () => {
    const tokens = { ...DEFAULT_LIGHT_TOKENS, accent: "#123456" }
    const out = patchDiagramHtml(SAMPLE, tokens)
    expect(out).not.toContain("fonts.googleapis.com")
    expect(out).toContain("--color-accent: #123456")
  })

  test("rewrites hardcoded default accent hex in svg markup", () => {
    const sample = `<html><style>:root{}</style><svg><rect fill="#bf4520"/></svg></html>`
    const out = patchDiagramHtml(sample, { ...DEFAULT_LIGHT_TOKENS, accent: "#2563eb" })
    expect(out).toContain('fill="#2563eb"')
    expect(out).not.toContain("#bf4520")
  })
})