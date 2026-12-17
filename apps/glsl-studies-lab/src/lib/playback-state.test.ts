import { describe, expect, test } from "bun:test"
import {
  advanceTime,
  createPlayback,
  LOOP_SECONDS,
  pausePlayback,
  scrubTime,
  togglePlayback,
} from "./playback-state"

describe("playback state", () => {
  test("toggle and pause", () => {
    const initial = createPlayback(0.5)
    const playing = togglePlayback(initial)
    expect(playing.playing).toBe(true)
    expect(pausePlayback(playing).playing).toBe(false)
  })

  test("scrub clamps to loop", () => {
    const state = scrubTime(createPlayback(), LOOP_SECONDS + 4)
    expect(state.timeSeconds).toBe(LOOP_SECONDS)
    expect(state.playing).toBe(false)
  })

  test("advance wraps at loop boundary", () => {
    const state = { playing: true, timeSeconds: LOOP_SECONDS - 0.5 }
    const next = advanceTime(state, 1)
    expect(next.timeSeconds).toBeCloseTo(0.5, 5)
  })

  test("pause and advance leave a paused clock untouched", () => {
    const paused = createPlayback(1)
    expect(pausePlayback(paused)).toBe(paused)
    expect(advanceTime(paused, LOOP_SECONDS)).toBe(paused)
    expect(advanceTime(paused, -1)).toBe(paused)
  })

  test("a full loop lands on zero and scrub below zero pauses at the start", () => {
    expect(advanceTime({ playing: true, timeSeconds: 0 }, LOOP_SECONDS).timeSeconds).toBe(0)
    expect(advanceTime({ playing: true, timeSeconds: 1 }, 0)).toEqual({
      playing: true,
      timeSeconds: 1,
    })
    expect(scrubTime({ playing: true, timeSeconds: 1 }, -0.4)).toEqual({
      playing: false,
      timeSeconds: 0,
    })
  })
})