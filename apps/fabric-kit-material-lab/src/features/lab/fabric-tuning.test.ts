import { describe, expect, test } from "bun:test"
import {
  DEFAULT_MATERIAL_LAB_STATE,
  ditherPaletteTokens,
  stiffnessToFollowXY,
  themeAttribute,
} from "./fabric-tuning-params"

describe("fabric material lab tuning", () => {
  test("stiffness maps into ClothDrop.FOLD.followXY range", () => {
    expect(stiffnessToFollowXY(0)).toBeCloseTo(0.06, 5)
    expect(stiffnessToFollowXY(100)).toBeCloseTo(0.85, 5)
    expect(stiffnessToFollowXY(42)).toBeGreaterThan(0.12)
  })

  test("dither palette tokens zero when effect off", () => {
    expect(ditherPaletteTokens(80, false)).toEqual({ foldShade: 0, weave: 0 })
    const on = ditherPaletteTokens(50, true)
    expect(on.foldShade).toBeGreaterThan(0.3)
    expect(on.weave).toBeGreaterThan(0.4)
  })

  test("theme attribute matches upstream data-theme light", () => {
    expect(themeAttribute("light")).toEqual({ light: true })
    expect(themeAttribute("dark")).toEqual({ light: false })
    expect(DEFAULT_MATERIAL_LAB_STATE.theme).toBe("dark")
  })
})