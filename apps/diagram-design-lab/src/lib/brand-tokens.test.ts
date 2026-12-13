import { describe, expect, test } from "bun:test"
import {
  applyTokenField,
  DEFAULT_DARK_TOKENS,
  DEFAULT_LIGHT_TOKENS,
  patchDiagramHtml,
  tokensToCssBlock,
} from "./brand-tokens"

const GOOGLE_FONTS_HOST = "fonts.googleapis.com"

function containsGoogleFontsUrl(snippet: string): boolean {
  for (const match of snippet.matchAll(/https?:\/\/[^\s"'<>)\]]+/gi)) {
    try {
      if (new URL(match[0]).hostname === GOOGLE_FONTS_HOST) {
        return true
      }
    } catch {
      // ignore malformed URL fragments in the HTML snippet
    }
  }
  return false
}

const SAMPLE = `<!DOCTYPE html><html><head><link href="https://fonts.googleapis.com/css2?family=Geist" rel="stylesheet">
<style>:root { --color-accent: #000; }</style></head><body>ok</body></html>`

describe("patchDiagramHtml", () => {
  test("strips google fonts and injects accent token", () => {
    const tokens = { ...DEFAULT_LIGHT_TOKENS, accent: "#123456" }
    const out = patchDiagramHtml(SAMPLE, tokens)
    expect(containsGoogleFontsUrl(out)).toBe(false)
    expect(out).toContain("--color-accent: #123456")
  })

  test("rewrites hardcoded default accent hex in svg markup", () => {
    const sample = `<html><style>:root{}</style><svg><rect fill="#bf4520"/></svg></html>`
    const out = patchDiagramHtml(sample, { ...DEFAULT_LIGHT_TOKENS, accent: "#2563eb" })
    expect(out).toContain('fill="#2563eb"')
    expect(out).not.toContain("#bf4520")
  })

  test("a default accent does not rewrite default accent literals", () => {
    const html =
      "<html><head></head><body>#bf4520 #f08a59 rgba(191, 69, 32, 0.4) rgba(240, 138, 89, 0.25)</body></html>"
    const light = patchDiagramHtml(html, { ...DEFAULT_LIGHT_TOKENS, accent: "#bf4520" })
    const dark = patchDiagramHtml(html, { ...DEFAULT_DARK_TOKENS, accent: "#f08a59" })
    for (const out of [light, dark]) {
      expect(out).toContain("#bf4520")
      expect(out).toContain("#f08a59")
      expect(out).toContain("rgba(191, 69, 32, 0.4)")
      expect(out).toContain("rgba(240, 138, 89, 0.25)")
    }
  })

  test("a different accent rewrites both default hexes and their rgba forms", () => {
    const html =
      "<html><head></head><body>#bf4520 #f08a59 rgba(191, 69, 32, 0.4) rgba(240, 138, 89, 0.25)</body></html>"
    const accent = "#2563eb"
    const out = patchDiagramHtml(html, { ...DEFAULT_LIGHT_TOKENS, accent })
    const r = parseInt(accent.slice(1, 3), 16)
    const g = parseInt(accent.slice(3, 5), 16)
    const b = parseInt(accent.slice(5, 7), 16)
    expect(out).not.toContain("#bf4520")
    expect(out).not.toContain("#f08a59")
    expect(out).toContain(`rgba(${r}, ${g}, ${b}, 0.4)`)
    expect(out).toContain(`rgba(${r}, ${g}, ${b}, 0.25)`)
  })

  test("removes a fonts.googleapis.com import", () => {
    const html = `<html><head><style>
@import url("https://fonts.googleapis.com/css2?family=Geist");
:root { color: #111; }
</style></head></html>`
    const out = patchDiagramHtml(html, DEFAULT_LIGHT_TOKENS)
    expect(containsGoogleFontsUrl(out)).toBe(false)
    expect(out.includes("@import")).toBe(false)
  })

  test("injects the token block after a style tag when there is no :root", () => {
    const html = `<html><head><style type="text/css">p{color:red}</style></head><body></body></html>`
    const block = tokensToCssBlock(DEFAULT_LIGHT_TOKENS)
    const out = patchDiagramHtml(html, DEFAULT_LIGHT_TOKENS)
    expect(out).toContain(`<style type="text/css">\n${block}\n`)
    expect(out).toContain("p{color:red}")
  })

  test("wraps tokens in a style tag immediately before </head> when there is no style", () => {
    const html = "<html><head><title>Diagram</title></head><body>plain</body></html>"
    const block = tokensToCssBlock(DEFAULT_LIGHT_TOKENS)
    const out = patchDiagramHtml(html, DEFAULT_LIGHT_TOKENS)
    expect(out).toContain(`<style>${block}</style></head>`)
  })

  test("applyTokenField returns a copy with one key changed", () => {
    const next = applyTokenField(DEFAULT_LIGHT_TOKENS, "ink", "#010101")
    expect(next).not.toBe(DEFAULT_LIGHT_TOKENS)
    expect(next.ink).toBe("#010101")
    expect(next.accent).toBe(DEFAULT_LIGHT_TOKENS.accent)
    expect(DEFAULT_LIGHT_TOKENS.ink).toBe("#2d3142")
  })
})