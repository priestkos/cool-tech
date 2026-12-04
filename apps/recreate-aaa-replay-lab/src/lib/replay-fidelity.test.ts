import { describe, expect, test } from "bun:test"
import {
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
})