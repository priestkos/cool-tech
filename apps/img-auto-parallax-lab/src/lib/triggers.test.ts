import { describe, expect, test } from "bun:test"
import { buildTriggerAttribute, parseTriggerAttribute } from "./triggers"

describe("buildTriggerAttribute", () => {
  test("combines enabled inputs", () => {
    expect(buildTriggerAttribute({ hover: true, scroll: true, gyro: false })).toBe("hover scroll")
  })

  test("falls back to manual when all off", () => {
    expect(buildTriggerAttribute({ hover: false, scroll: false, gyro: false })).toBe("manual")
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
})