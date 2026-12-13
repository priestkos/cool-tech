import { describe, expect, test } from "bun:test"
import { motionDurationMs, shouldReduceMotion } from "./reduced-motion"

describe("reduced motion handling", () => {
  test("user override or system preference reduces motion", () => {
    expect(
      shouldReduceMotion({ systemPrefersReduced: false, userForceReduced: true }),
    ).toBe(true)
    expect(
      shouldReduceMotion({ systemPrefersReduced: true, userForceReduced: false }),
    ).toBe(true)
    expect(
      shouldReduceMotion({ systemPrefersReduced: false, userForceReduced: false }),
    ).toBe(false)
  })

  test("motionDurationMs collapses to zero when reduced", () => {
    const policy = { systemPrefersReduced: true, userForceReduced: false }
    expect(motionDurationMs(policy, 800)).toBe(0)
    expect(motionDurationMs({ systemPrefersReduced: false, userForceReduced: false }, 800)).toBe(800)
  })
})