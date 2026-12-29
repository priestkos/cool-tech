import { describe, expect, test } from "bun:test"
import { meanRgbFromImageData } from "./canvas-luminance.ts"

describe("meanRgbFromImageData", () => {
  test("returns 0 for empty", () => {
    expect(meanRgbFromImageData(new Uint8ClampedArray(0))).toBe(0)
  })

  test("averages rgb", () => {
    const px = new Uint8ClampedArray([100, 100, 100, 255, 200, 200, 200, 255])
    expect(meanRgbFromImageData(px)).toBe(150)
  })
})