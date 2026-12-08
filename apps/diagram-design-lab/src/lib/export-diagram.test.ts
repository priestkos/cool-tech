import { describe, expect, test } from "bun:test"
import { Window } from "happy-dom"
import { extractSvgMarkup, exportSvg } from "./export-diagram"

describe("export helpers", () => {
  test("extracts svg from html", () => {
    const svg = extractSvgMarkup('<html><body><svg viewBox="0 0 10 10"></svg></body></html>')
    expect(svg?.startsWith("<svg")).toBe(true)
  })

  test("returns null without an svg, matches case-insensitively, and keeps only the first svg", () => {
    expect(extractSvgMarkup("<html><body><p>none</p></body></html>")).toBeNull()
    expect(extractSvgMarkup('<div><SVG viewBox="0 0 2 2"><g/></SVG></div>')).toBe(
      '<SVG viewBox="0 0 2 2"><g/></SVG>',
    )
    expect(extractSvgMarkup('<svg id="first">a</svg><svg id="second">b</svg>')).toBe(
      '<svg id="first">a</svg>',
    )
  })

  test("exportSvg triggers download in dom", () => {
    const win = new Window()
    const doc = win.document
    // @ts-expect-error happy-dom test harness
    globalThis.document = doc
    // @ts-expect-error happy-dom test harness
    globalThis.URL.createObjectURL = () => "blob:test"
    // @ts-expect-error happy-dom test harness
    globalThis.URL.revokeObjectURL = () => {}

    let clicked = false
    doc.createElement = ((orig) =>
      function patched(tag: string) {
        const el = orig.call(doc, tag)
        if (tag === "a") {
          el.click = () => {
            clicked = true
          }
        }
        return el
      })(doc.createElement.bind(doc))

    exportSvg("x.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"></svg>')
    expect(clicked).toBe(true)
  })
})