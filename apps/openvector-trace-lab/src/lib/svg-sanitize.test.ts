import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { countSvgScriptElements, sanitizeSvgMarkup } from "./svg-sanitize"

const root = join(import.meta.dir, "../..")

describe("sanitizeSvgMarkup", () => {
  test("fixture SVG still produces an svg preview", () => {
    const svg = readFileSync(join(root, "public/baselines/openvector-node-session.svg"), "utf8")
    const safe = sanitizeSvgMarkup(svg)
    expect(safe.startsWith("<svg")).toBe(true)
    expect(safe).toContain("<path")
    expect(countSvgScriptElements(safe)).toBe(0)
  })

  test("script element does not survive", () => {
    const dirty =
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><path d="M0 0"/></svg>'
    const safe = sanitizeSvgMarkup(dirty)
    expect(countSvgScriptElements(safe)).toBe(0)
    expect(safe).toContain("<path")
  })

  test("nested script tag tricks do not survive as script elements", () => {
    const dirty =
      '<svg xmlns="http://www.w3.org/2000/svg"><scr<script>ipt>alert(1)</scr<script>ipt><path d="M0 0"/></svg>'
    const safe = sanitizeSvgMarkup(dirty)
    expect(countSvgScriptElements(safe)).toBe(0)
  })

  test("broken script close tricks do not leave script nodes", () => {
    const dirty = `<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></script foo></svg>`
    const safe = sanitizeSvgMarkup(dirty)
    expect(countSvgScriptElements(safe)).toBe(0)
    expect(safe.startsWith("<svg")).toBe(true)
  })
})