import { describe, expect, it } from "bun:test"
import engine from "../upstream/inkworks-kit/js/mechanisms/engine.js"
import {
  defaultBounds,
  phaseForFocusedUnit,
  phaseIndexAtPhi,
  phiForUnit,
  type PhaseMechanismLike,
} from "../src/lib/phase-info"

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

  it("stays on the first phase before the start and the last phase past the end", () => {
    const bounds = [0, 10, 25]
    expect(phaseIndexAtPhi(-4, bounds)).toBe(0)
    expect(phaseIndexAtPhi(0, bounds)).toBe(0)
    expect(phaseIndexAtPhi(9.9, bounds)).toBe(0)
    expect(phaseIndexAtPhi(10, bounds)).toBe(1)
    expect(phaseIndexAtPhi(24.9, bounds)).toBe(1)
    expect(phaseIndexAtPhi(25, bounds)).toBe(2)
    expect(phaseIndexAtPhi(400, bounds)).toBe(2)
    expect(phaseIndexAtPhi(3, [])).toBe(0)
  })

  it("wraps a negative angle into the cycle", () => {
    expect(phiForUnit(0, 0, 360)).toBe(0)
    expect(phiForUnit(10, 0, 360)).toBe(10)
    expect(phiForUnit(-1, 0, 360)).toBe(359)
    expect(phiForUnit(10, 30, 360)).toBe(340)
    expect(phiForUnit(-20, 15, 90)).toBe(55)
  })

  it("treats a missing unit offset as zero", () => {
    const mech: PhaseMechanismLike = {
      cycle: 4,
      phases: [
        { name: "intake", nick: "in", color: "#000", text: "in" },
        { name: "power", nick: "pow", color: "#111", text: "pow" },
      ],
      instances: { count: 2 },
    }
    const focused = phaseForFocusedUnit(mech, 3, 5)
    expect(focused.phi).toBe(3)
    expect(focused.index).toBe(1)
    expect(focused.phase.name).toBe("power")
    expect(focused.bounds).toEqual([0, 2])
  })
})
