import { describe, expect, test } from "bun:test"
import { frameGapToFps } from "./frame-gap.ts"

describe("frameGapToFps", () => {
  test("converts 16.67ms to ~60 fps", () => {
    expect(frameGapToFps(16.67)).toBe(60)
  })

  test("handles invalid input", () => {
    expect(frameGapToFps(0)).toBe(0)
    expect(frameGapToFps(null)).toBe(0)
  })
})