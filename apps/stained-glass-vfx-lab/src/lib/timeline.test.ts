import { describe, expect, test } from "bun:test"
import {
  SEQUENCE_END,
  clampScrub,
  playbackDelta,
  progressFraction,
  togglePlaying,
  toggleQuarterSpeed,
  wrapSequenceTime,
} from "./timeline"

describe("timeline", () => {
  test("clampScrub bounds to sequence", () => {
    expect(clampScrub(-1)).toBe(0)
    expect(clampScrub(99)).toBe(SEQUENCE_END - 0.01)
    expect(clampScrub(3.5)).toBe(3.5)
  })

  test("togglePlaying and quarter speed", () => {
    expect(togglePlaying(true)).toBe(false)
    expect(toggleQuarterSpeed(1)).toBe(0.25)
    expect(toggleQuarterSpeed(0.25)).toBe(1)
  })

  test("playbackDelta respects pause and scrub", () => {
    expect(playbackDelta(0.016, 1, false, false)).toBe(0)
    expect(playbackDelta(0.016, 1, true, true)).toBe(0)
    expect(playbackDelta(0.1, 0.25, true, false)).toBeCloseTo(0.025)
  })

  test("wrap and progress", () => {
    expect(wrapSequenceTime(16)).toBe(1)
    expect(progressFraction(7.5)).toBeCloseTo(0.5)
  })
})