import { describe, expect, test } from "bun:test"
import { Vector3 } from "three"
import { axialFocusMeters } from "./focus-math"
import { defaultFocusForSubject, focusSliderBounds } from "./scene-layout"

describe("axialFocusMeters", () => {
  test("projects depth along view axis", () => {
    const cam = new Vector3(0, 0, 0)
    const view = new Vector3(0, 0, -1)
    expect(axialFocusMeters(cam, new Vector3(0, 0, -0.565), view)).toBeCloseTo(0.565, 3)
    expect(axialFocusMeters(cam, new Vector3(0.2, 0.1, -0.565), view)).toBeCloseTo(0.565, 3)
  })

  test("default cube focus matches orbit pitch", () => {
    const cubeFocus = defaultFocusForSubject("cube")
    const sphereFocus = defaultFocusForSubject("sphere")
    const torusFocus = defaultFocusForSubject("torus")
    expect(sphereFocus).toBeLessThan(cubeFocus)
    expect(cubeFocus).toBeLessThan(torusFocus)
    expect(cubeFocus).toBeGreaterThan(1.4)
    expect(cubeFocus).toBeLessThan(1.85)
  })

  test("focus slider bounds cover subjects and background orbs", () => {
    const { min, max } = focusSliderBounds()
    const sphereFocus = defaultFocusForSubject("sphere")
    const cubeFocus = defaultFocusForSubject("cube")
    const torusFocus = defaultFocusForSubject("torus")
    expect(min).toBeLessThanOrEqual(sphereFocus)
    expect(max).toBeGreaterThanOrEqual(torusFocus)
    expect(cubeFocus).toBeGreaterThanOrEqual(min)
    expect(cubeFocus).toBeLessThanOrEqual(max)
  })

  test("clamps near focus", () => {
    const cam = new Vector3(0, 0, 0)
    const view = new Vector3(0, 0, -1)
    expect(axialFocusMeters(cam, new Vector3(0, 0, 0.02), view)).toBe(0.05)
  })
})