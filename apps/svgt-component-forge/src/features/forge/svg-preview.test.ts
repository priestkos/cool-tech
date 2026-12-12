import { expect, test } from "bun:test"
import { createSvgPreviewUrl } from "./svg-preview"

test("creates an opaque-origin SVG image URL without modifying its contents", async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><use href="#icon"/><title>Été</title></svg>'
  const url = createSvgPreviewUrl(svg)!
  expect(url.startsWith("data:image/svg+xml")).toBe(true)
  expect(new URL(url).origin).toBe("null")
  const image = await fetch(url)
  expect(image.headers.get("content-type")).toBe("image/svg+xml;charset=utf-8")
  expect(await image.text()).toBe(svg)
})

test("does not create an image URL for non-SVG input", () => {
  expect(createSvgPreviewUrl("<div>Not an SVG</div>")).toBeNull()
  expect(createSvgPreviewUrl("<svg-icon/>")).toBeNull()
})

test("adds the default namespace to the SVG root only", async () => {
  const svg = "  <svg xmlns:xlink='http://www.w3.org/1999/xlink' data-note=\"a > xmlns='decoy'\"><g xmlns='nested'/></svg>"
  const image = await fetch(createSvgPreviewUrl(svg)!)
  expect(await image.text()).toBe(svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'))
})

test("adds the namespace to a self-closing root", async () => {
  const image = await fetch(createSvgPreviewUrl("<svg/>")!)
  expect(await image.text()).toBe('<svg xmlns="http://www.w3.org/2000/svg"/>')
})
