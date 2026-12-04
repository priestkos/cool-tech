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

  test("root onload is removed and a path remains", () => {
    const dirty =
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><path d="M0 0"/></svg>'
    const safe = sanitizeSvgMarkup(dirty)
    expect(safe.startsWith("<svg")).toBe(true)
    expect(safe).toContain("<path")
    expect(safe).not.toContain("onload")
    expect(safe).not.toContain("alert(1)")
  })

  test("foreignObject, iframe, image, style, and animate elements are removed", () => {
    const dirty = [
      '<svg xmlns="http://www.w3.org/2000/svg">',
      "<foreignObject>x</foreignObject>",
      "<IFRAME></IFRAME>",
      '<Image href="https://example.invalid/a.png"/>',
      "<STYLE>.x{}</STYLE>",
      '<Animate attributeName="x"/>',
      '<path d="M0 0"/>',
      "</svg>",
    ].join("")
    const safe = sanitizeSvgMarkup(dirty)
    expect(safe.startsWith("<svg")).toBe(true)
    expect(safe).toContain("<path")
    for (const tag of ["foreignObject", "iframe", "image", "style", "animate"]) {
      expect(safe).not.toMatch(new RegExp(`<${tag}\\b`, "i"))
    }
  })

  test("unknown tags are removed", () => {
    const dirty = '<svg xmlns="http://www.w3.org/2000/svg"><foo>nope</foo><path d="M0 0"/></svg>'
    const safe = sanitizeSvgMarkup(dirty)
    expect(safe).toContain("<path")
    expect(safe).not.toMatch(/<foo\b/i)
  })

  test("javascript and data hrefs are removed and fragment hrefs stay", () => {
    const javascript = sanitizeSvgMarkup(
      '<svg xmlns="http://www.w3.org/2000/svg"><use href="javascript:alert(1)"/></svg>',
    )
    const data = sanitizeSvgMarkup(
      '<svg xmlns="http://www.w3.org/2000/svg"><use href="data:text/html,hi"/></svg>',
    )
    const fragment = sanitizeSvgMarkup(
      '<svg xmlns="http://www.w3.org/2000/svg"><use href="#icon"/></svg>',
    )
    expect(javascript).not.toContain("javascript:alert(1)")
    expect(data).not.toContain("data:text/html")
    expect(fragment).toContain('href="#icon"')
  })

  test("xlink href javascript is removed", () => {
    const dirty = [
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">',
      '<use xlink:href="javascript:alert(1)"/>',
      "</svg>",
    ].join("")
    const safe = sanitizeSvgMarkup(dirty)
    expect(safe).not.toContain("javascript:alert(1)")
  })

  test("html div inside svg is removed", () => {
    const dirty = [
      '<svg xmlns="http://www.w3.org/2000/svg">',
      '<div xmlns="http://www.w3.org/1999/xhtml">hi</div>',
      '<path d="M0 0"/>',
      "</svg>",
    ].join("")
    const safe = sanitizeSvgMarkup(dirty)
    expect(safe).not.toMatch(/<div\b/i)
    expect(safe).toContain("<path")
  })

  test("non-svg input is empty", () => {
    expect(sanitizeSvgMarkup("")).toBe("")
    expect(sanitizeSvgMarkup(" \n\t")).toBe("")
    expect(sanitizeSvgMarkup("not xml")).toBe("")
    expect(sanitizeSvgMarkup('<div xmlns="http://www.w3.org/1999/xhtml"></div>')).toBe("")
    expect(sanitizeSvgMarkup("<div></div>")).toBe("")
  })

  test("onclick on a rect is removed and the rect remains", () => {
    const dirty =
      '<svg xmlns="http://www.w3.org/2000/svg"><rect onclick="alert(1)" width="1" height="1"/></svg>'
    const safe = sanitizeSvgMarkup(dirty)
    expect(safe).toContain("<rect")
    expect(safe).not.toContain("onclick")
    expect(safe).not.toContain("alert(1)")
  })
})