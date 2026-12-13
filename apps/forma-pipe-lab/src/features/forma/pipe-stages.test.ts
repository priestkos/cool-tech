import { describe, expect, test } from "bun:test"
import { buildPipeStages, codeForStage } from "./pipe-stages"
import { presetBySlug } from "./presets"

describe("pipe scrubber stages", () => {
  test("mug preset exposes one stage per pipe op on final assignment", () => {
    const stages = buildPipeStages(presetBySlug("mug").code)
    expect(stages.length).toBeGreaterThanOrEqual(3)
    expect(stages.length).toBe(3)
    expect(stages.at(-1)?.code).toContain("mat(")
  })

  test("codeForStage returns cumulative prefix", () => {
    const source = presetBySlug("enclosure").code
    const stages = buildPipeStages(source)
    const mid = codeForStage(source, 1)
    expect(mid).toContain("bevel")
    expect(stages.length).toBe(4)
  })
})