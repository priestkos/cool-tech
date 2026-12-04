import { describe, expect, it } from "bun:test"
import engine from "../upstream/inkworks-kit/js/mechanisms/engine.js"
import { defaultBounds, phaseForFocusedUnit, phaseIndexAtPhi } from "../src/lib/phase-info"

describe("phase info panel logic", () => {
  it("derives phase index from bounds like the sheet", () => {
    const bounds = defaultBounds(engine)
    expect(phaseIndexAtPhi(0, bounds)).toBe(0)
    expect(phaseIndexAtPhi(bounds[1] - 1, bounds)).toBe(0)
    expect(phaseIndexAtPhi(bounds[1], bounds)).toBe(1)
  })

  it("returns phase metadata for a theta on cylinder 1", () => {
    const { phase, index } = phaseForFocusedUnit(engine, 0, 0)
    expect(index).toBe(0)
    expect(phase.name).toBe(engine.phases[0].name)
  })
})