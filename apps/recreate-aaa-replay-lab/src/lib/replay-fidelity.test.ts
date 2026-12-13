import { describe, expect, test } from "bun:test"
import {
  ANALYSIS_HEIGHT,
  ANALYSIS_WIDTH,
  fidelityBetween,
  makeGradientFrame,
  makeSolidFrame,
  METRIC_ID,
} from "./replay-fidelity"

describe("replay fidelity metric", () => {
  test("identical frames score near 1", () => {
    const frame = makeSolidFrame(80, 120, 200)
    const result = fidelityBetween(frame, frame)
    expect(result.fidelity_metric).toBeGreaterThan(0.95)
  })

  test("different frames score lower than identical", () => {
    const ref = makeGradientFrame(0)
    const replay = makeGradientFrame(0.35)
    const same = fidelityBetween(ref, ref)
    const drift = fidelityBetween(ref, replay)
    expect(drift.fidelity_metric).toBeLessThan(same.fidelity_metric)
    expect(METRIC_ID).toContain("replay-frame-similarity")
  })

  test("identical solid frames stay at 1 across two calls", () => {
    const frame = makeSolidFrame(80, 120, 200)
    const first = fidelityBetween(frame, frame)
    const second = fidelityBetween(frame, frame)
    expect(second).toEqual(first)
    expect(first).toEqual({
      fidelity_metric: 1,
      fidelity_components: { structure: 1, edges: 1, colour: 1 },
    })
  })

  test("solid versus gradient is symmetric and weaker on edges", () => {
    const solid = makeSolidFrame(80, 120, 200)
    const gradient = makeGradientFrame(0)
    const same = fidelityBetween(solid, solid)
    const forward = fidelityBetween(solid, gradient)
    const backward = fidelityBetween(gradient, solid)
    expect(forward.fidelity_metric).toBe(backward.fidelity_metric)
    expect(forward.fidelity_metric).toBeLessThan(same.fidelity_metric)
    expect(forward.fidelity_components.edges).toBeLessThan(same.fidelity_components.edges)
  })

  test("HUD margin pixels are masked and a center edit is not", () => {
    const original = makeSolidFrame(80, 120, 200)
    const hud = new Uint8Array(original)
    const hudRows = Math.round(ANALYSIS_HEIGHT * 0.12)
    for (let y = 0; y < hudRows; y++) {
      for (let x = 0; x < ANALYSIS_WIDTH; x++) {
        const i = (y * ANALYSIS_WIDTH + x) * 3
        hud[i] = 10
        hud[i + 1] = 20
        hud[i + 2] = 30
      }
    }
    const hudScore = fidelityBetween(original, hud)
    expect(hudScore.fidelity_metric).toBeGreaterThan(0.99)

    const center = new Uint8Array(original)
    for (let y = 72 - 10; y < 72 + 10; y++) {
      for (let x = 128 - 10; x < 128 + 10; x++) {
        const i = (y * ANALYSIS_WIDTH + x) * 3
        center[i] = 10
        center[i + 1] = 20
        center[i + 2] = 30
      }
    }
    expect(fidelityBetween(original, center).fidelity_metric).toBeLessThan(hudScore.fidelity_metric)
  })

  test("a short frame buffer yields NaN", () => {
    const result = fidelityBetween(makeSolidFrame(80, 120, 200), new Uint8Array(12))
    expect(Number.isNaN(result.fidelity_metric)).toBe(true)
  })
})