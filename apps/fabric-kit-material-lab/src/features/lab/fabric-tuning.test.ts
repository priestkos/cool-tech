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

  test("stiffness clamps below 0 and above 100", () => {
    expect(stiffnessToFollowXY(-10)).toBe(stiffnessToFollowXY(0))
    expect(stiffnessToFollowXY(0)).toBe(0.06)
    expect(stiffnessToFollowXY(150)).toBe(stiffnessToFollowXY(100))
    expect(stiffnessToFollowXY(100)).toBe(0.06 + 0.79)
    expect(stiffnessToFollowXY(100)).toBeCloseTo(0.85, 5)
  })

  test("dither palette clamps the knob and still zeros when the effect is off", () => {
    expect(ditherPaletteTokens(-5, true)).toEqual(ditherPaletteTokens(0, true))
    expect(ditherPaletteTokens(0, true)).toEqual({ foldShade: 0.08, weave: 0.12 })
    expect(ditherPaletteTokens(200, true)).toEqual(ditherPaletteTokens(100, true))
    expect(ditherPaletteTokens(100, true).foldShade).toBe(0.08 + 0.72)
    expect(ditherPaletteTokens(100, true).weave).toBe(0.87)
    expect(ditherPaletteTokens(100, true).foldShade).toBeCloseTo(0.8, 5)
    expect(ditherPaletteTokens(999, false)).toEqual({ foldShade: 0, weave: 0 })
    expect(ditherPaletteTokens(-50, false)).toEqual({ foldShade: 0, weave: 0 })
  })

  test("theme attribute matches upstream data-theme light", () => {
    expect(themeAttribute("light")).toEqual({ light: true })
    expect(themeAttribute("dark")).toEqual({ light: false })
    expect(DEFAULT_MATERIAL_LAB_STATE.theme).toBe("dark")
  })
})