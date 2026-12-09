import { describe, expect, test } from "bun:test"
import {
  clampFocusBlur,
  clampStrength,
  sliderFromStrength,
  strengthFromSlider,
} from "./sliders"

describe("sliders", () => {
  test("clamps strength", () => {
    expect(clampStrength(0.5)).toBe(0.3)
    expect(clampStrength(-1)).toBe(0)
  })

  test("maps slider percent to strength", () => {
    expect(strengthFromSlider(10)).toBeCloseTo(0.03)
    expect(sliderFromStrength(0.03)).toBeCloseTo(10)
  })

  test("clamps focus blur", () => {
    expect(clampFocusBlur(2)).toBe(1)
    expect(clampFocusBlur(-0.2)).toBe(0)
  })
})