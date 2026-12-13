import { describe, expect, test } from "bun:test"
import { buildTriggerAttribute, parseTriggerAttribute } from "./triggers"

describe("buildTriggerAttribute", () => {
  test("combines enabled inputs", () => {
    expect(buildTriggerAttribute({ hover: true, scroll: true, gyro: false })).toBe("hover scroll")
  })

  test("falls back to manual when all off", () => {
    expect(buildTriggerAttribute({ hover: false, scroll: false, gyro: false })).toBe("manual")
  })

  test("emits gyro alone", () => {
    expect(buildTriggerAttribute({ hover: false, scroll: false, gyro: true })).toBe("gyro")
  })
})

describe("parseTriggerAttribute", () => {
  test("reads hover and scroll tokens", () => {
    expect(parseTriggerAttribute("hover scroll")).toEqual({
      hover: true,
      scroll: true,
      gyro: false,
    })
  })

  test("reads both, auto, manual, empty, and a padded gyro token", () => {
    expect(parseTriggerAttribute("BOTH")).toEqual({ hover: true, scroll: true, gyro: false })
    expect(parseTriggerAttribute("auto")).toEqual({ hover: true, scroll: true, gyro: true })
    expect(parseTriggerAttribute("manual")).toEqual({ hover: false, scroll: false, gyro: false })
    expect(parseTriggerAttribute("")).toEqual({ hover: false, scroll: false, gyro: false })
    expect(parseTriggerAttribute("  Gyro  ")).toEqual({ hover: false, scroll: false, gyro: true })
  })
})