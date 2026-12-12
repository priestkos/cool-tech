import { expect, test } from "bun:test"
import { createSvgPreviewUrl } from "./svg-preview"

test("creates an SVG image blob", async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="2"/></svg>'
  const url = createSvgPreviewUrl(svg)!
  try {
    expect(url.startsWith("blob:")).toBe(true)
    const image = await fetch(url)
    expect(image.headers.get("content-type")).toBe("image/svg+xml")
    expect(await image.text()).toBe(svg)
  } finally {
    URL.revokeObjectURL(url)
  }
})

test("does not create an image URL for non-SVG input", () => {
  expect(createSvgPreviewUrl("<div>Not an SVG</div>")).toBeNull()
})
