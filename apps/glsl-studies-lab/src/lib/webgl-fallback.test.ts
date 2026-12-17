import { describe, expect, test } from "bun:test"
import { WEBGL2_UNAVAILABLE_MESSAGE } from "./webgl-fallback"

describe("webgl fallback", () => {
  test("uses fixed user-facing message", () => {
    expect(WEBGL2_UNAVAILABLE_MESSAGE).toContain("WebGL2")
    expect(WEBGL2_UNAVAILABLE_MESSAGE.length).toBeGreaterThan(20)
  })
})