import { describe, expect, test } from "bun:test"
import { Vector3 } from "three"
import { axialFocusMeters } from "./focus-math"
import { defaultFocusForSubject } from "./scene-layout"

describe("axialFocusMeters", () => {
  test("projects depth along view axis", () => {
    const cam = new Vector3(0, 0, 0)
    const view = new Vector3(0, 0, -1)
    expect(axialFocusMeters(cam, new Vector3(0, 0, -0.565), view)).toBeCloseTo(0.565, 3)
    expect(axialFocusMeters(cam, new Vector3(0.2, 0.1, -0.565), view)).toBeCloseTo(0.565, 3)
  })

  test("default cube focus matches orbit pitch", () => {
    expect(defaultFocusForSubject("cube")).toBeCloseTo(0.612, 2)
  })

  test("clamps near focus", () => {
    const cam = new Vector3(0, 0, 0)
    const view = new Vector3(0, 0, -1)
    expect(axialFocusMeters(cam, new Vector3(0, 0, 0.02), view)).toBe(0.05)
  })
})