import { describe, expect, test } from "bun:test"
import { divider, duration, shots } from "../../../vendor/neural-clouds/site/flight.js"
import { SUN_ANGLE_PRESETS } from "../../lib/neural-clouds/sun-presets.ts"

describe("neural-clouds flight metadata", () => {
  test("duration matches last shot end", () => {
    expect(duration).toBe(shots.at(-1)!.end)
    expect(duration).toBe(30)
  })

  test("divider peaks during scatter shot", () => {
    expect(divider(9)).toBe(0)
    expect(divider(12)).toBeGreaterThan(0.4)
    expect(divider(15)).toBe(0)
  })

  test("sun presets stay inside timeline", () => {
    for (const preset of SUN_ANGLE_PRESETS) {
      expect(preset.time).toBeGreaterThanOrEqual(0)
      expect(preset.time).toBeLessThanOrEqual(duration)
    }
  })
})