import { describe, expect, it } from "bun:test"
import { speedLabel, stepPhase, type InkworksSheetBridge } from "../src/lib/inkworks-bridge"

function phaseOf(phi: number, bounds: number[]): number {
  let index = 0
  for (let cursor = 0; cursor < bounds.length; cursor++) {
    if (phi >= bounds[cursor]) index = cursor
  }
  return index
}

function sheetAt(phi: number, bounds: number[]) {
  const jumps: Array<{ phi: number; dir?: number }> = []
  const sheet = {
    state: { phi: [phi], focus: 0 },
    api: {
      bounds: () => bounds,
      phaseOf,
      cycle: 180,
    },
    jumpTo(next: number, dir?: number) {
      jumps.push({ phi: next, dir })
    },
  } as unknown as InkworksSheetBridge
  return { sheet, jumps }
}

describe("speedLabel", () => {
  it("prints 1x only for a slow value of 1", () => {
    expect(speedLabel(1)).toBe("1x")
    expect(speedLabel(2)).toBe("1/2")
    expect(speedLabel(4)).toBe("1/4")
    expect(speedLabel(0)).toBe("1/0")
    expect(speedLabel(-3)).toBe("1/-3")
  })
})

describe("stepPhase", () => {
  it("steps forward into the next bound plus one degree", () => {
    const { sheet, jumps } = sheetAt(10, [0, 10, 20])
    stepPhase(sheet, 1)
    expect(jumps).toEqual([{ phi: 21, dir: 1 }])
  })

  it("wraps forward from the last phase to the first", () => {
    const { sheet, jumps } = sheetAt(20, [0, 10, 20])
    stepPhase(sheet, 1)
    expect(jumps).toEqual([{ phi: 1, dir: 1 }])
  })

  it("wraps backward from the first phase to the last", () => {
    const { sheet, jumps } = sheetAt(0, [0, 10, 20])
    stepPhase(sheet, -1)
    expect(jumps).toEqual([{ phi: 21, dir: -1 }])
  })

  it("steps backward to the start of the previous phase, not the current one", () => {
    const mid = sheetAt(15, [0, 10, 20])
    stepPhase(mid.sheet, -1)
    expect(mid.jumps).toEqual([{ phi: 1, dir: -1 }])

    const last = sheetAt(20, [0, 10, 20])
    stepPhase(last.sheet, -1)
    expect(last.jumps).toEqual([{ phi: 11, dir: -1 }])
  })

  it("a single bound steps onto that bound plus one degree in either direction", () => {
    const forward = sheetAt(0, [0])
    stepPhase(forward.sheet, 1)
    expect(forward.jumps).toEqual([{ phi: 1, dir: 1 }])
    const back = sheetAt(0, [0])
    stepPhase(back.sheet, -1)
    expect(back.jumps).toEqual([{ phi: 1, dir: -1 }])
  })
})
