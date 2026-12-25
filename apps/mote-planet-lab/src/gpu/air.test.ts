import { describe, expect, test } from "bun:test"
import { exposureFor, hazeRange } from "./air.ts"

describe("hazeRange", () => {
  test("starts at the ground for a low eye and grows with height", () => {
    const [nearLow, farLow] = hazeRange(0)
    const [nearHigh, farHigh] = hazeRange(200)
    expect(nearLow).toBe(0)
    expect(farLow).toBeGreaterThan(0)
    expect(nearHigh).toBeGreaterThan(nearLow)
    expect(farHigh).toBeGreaterThan(farLow)
  })

  test("never uses a zero height that would collapse the horizon math", () => {
    const [near, far] = hazeRange(-10)
    expect(near).toBe(0)
    expect(far).toBeGreaterThan(0)
    expect(Number.isFinite(far)).toBe(true)
  })
})

describe("exposureFor", () => {
  test("noon stays near 1 and night is brighter than noon", () => {
    const noon = exposureFor(0.7, 1)
    const night = exposureFor(-0.4, 1)
    expect(noon).toBeGreaterThan(0.85)
    expect(noon).toBeLessThan(1.2)
    expect(night).toBeGreaterThan(noon)
    expect(night).toBeLessThanOrEqual(30 + 1e-9)
  })

  test("from far out the exposure is pulled back toward 1", () => {
    const groundNight = exposureFor(-0.2, 1)
    const orbitNight = exposureFor(-0.2, 2000)
    expect(orbitNight).toBeLessThan(groundNight)
    expect(orbitNight).toBeGreaterThan(0.85)
  })
})
