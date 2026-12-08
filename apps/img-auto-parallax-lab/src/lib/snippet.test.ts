import { describe, expect, test } from "bun:test"
import { formatParallaxSnippet } from "./snippet"

describe("formatParallaxSnippet", () => {
  test("includes core attributes", () => {
    const html = formatParallaxSnippet({
      src: "/samples/lake.jpg",
      trigger: "hover scroll",
      strength: 0.05,
      focusBlur: 0.2,
    })
    expect(html).toContain('src="/samples/lake.jpg"')
    expect(html).toContain('trigger="hover scroll"')
    expect(html).toContain('strength="0.050"')
    expect(html).toContain('focus-blur="0.20"')
  })

  test("includes src-depth for fallback", () => {
    const html = formatParallaxSnippet({
      src: "/samples/lake.jpg",
      srcDepth: "/samples/lake.depth.png",
      renderer: "webgl",
      layer: "image",
      trigger: "hover",
      strength: 0.03,
      focusBlur: 0,
    })
    expect(html).toContain('src-depth="/samples/lake.depth.png"')
    expect(html).toContain('renderer="webgl"')
  })
})