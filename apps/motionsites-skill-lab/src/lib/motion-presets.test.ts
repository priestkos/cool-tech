import { describe, expect, test } from "bun:test"
import {
  getMotionPreset,
  isMotionPresetId,
  MOTION_PRESET_IDS,
} from "./motion-presets"

describe("motion preset registry", () => {
  test("lists four skill-backed presets", () => {
    expect(MOTION_PRESET_IDS).toHaveLength(4)
    expect(isMotionPresetId("blur-rise")).toBe(true)
    expect(isMotionPresetId("nope")).toBe(false)
  })

  test("getMotionPreset returns skill ref", () => {
    const preset = getMotionPreset("scroll-reveal")
    expect(preset.skillRef).toContain("scroll.md")
  })
})