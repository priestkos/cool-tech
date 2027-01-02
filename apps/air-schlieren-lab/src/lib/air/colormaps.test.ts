import { describe, expect, test } from "bun:test"
import { applyColorMap } from "./colormaps"

describe("applyColorMap", () => {
  test("gray is identity", () => {
    expect(applyColorMap(200, "gray")).toEqual([200, 200, 200])
  })
  test("thermal warms above center", () => {
    const [r, , b] = applyColorMap(200, "thermal")
    expect(r).toBeGreaterThan(140)
    expect(b).toBeLessThan(100)
  })
})