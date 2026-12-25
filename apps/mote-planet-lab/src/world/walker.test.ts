import { describe, expect, test } from "bun:test"
import { lookingSoon } from "./walker.ts"

describe("lookingSoon", () => {
  test("returns a unit gaze when the head is still", () => {
    const soon = lookingSoon([0, 0, 2], [0, 0, 0])
    expect(soon[0]).toBeCloseTo(0, 10)
    expect(soon[1]).toBeCloseTo(0, 10)
    expect(soon[2]).toBeCloseTo(1, 10)
  })

  test("clamps swing so a wild turn cannot throw the predicted gaze away", () => {
    const mild = lookingSoon([0, 0, 1], [1, 0, 0])
    const wild = lookingSoon([0, 0, 1], [40, 0, 0])
    const capped = lookingSoon([0, 0, 1], [4, 0, 0])
    expect(wild[0]).toBeCloseTo(capped[0], 10)
    expect(wild[2]).toBeCloseTo(capped[2], 10)
    expect(Math.abs(mild[0]!)).toBeLessThan(Math.abs(capped[0]!))
    expect(Math.hypot(...wild)).toBeCloseTo(1, 10)
  })
})
