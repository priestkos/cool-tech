import { describe, expect, test } from "bun:test"
import { applyEffectsToLab, DEFAULT_EFFECTS, toggleEffect } from "./effect-toggles"

describe("effect toggles", () => {
  test("toggleEffect flips one key", () => {
    const next = toggleEffect(DEFAULT_EFFECTS, "bloom")
    expect(next.bloom).toBe(false)
    expect(next.glass).toBe(true)
  })

  test("applyEffectsToLab writes lab flags", () => {
    const lab: Record<string, boolean> = {}
    applyEffectsToLab(lab, { ...DEFAULT_EFFECTS, shards: false }, true)
    expect(lab.shards).toBe(false)
    expect(lab.muted).toBe(true)
  })
})