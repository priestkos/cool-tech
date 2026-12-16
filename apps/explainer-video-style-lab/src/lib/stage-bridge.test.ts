import { describe, expect, test } from 'bun:test'
import {
  getDemoWindow,
  seekStage,
  syncStagePlayback,
  type ExplainerStageHandle,
} from './stage-bridge'

function frame(win: object | null): HTMLIFrameElement {
  return { contentWindow: win } as HTMLIFrameElement
}

function stage(): ExplainerStageHandle {
  return {
    playing: false,
    currentTime: 0,
    meta: { duration: 10 },
    W: 16,
    H: 9,
    setAspect: () => {},
  }
}

describe('stage bridge', () => {
  test('a missing frame has no demo window', () => {
    expect(getDemoWindow(null)).toBeNull()
    expect(getDemoWindow(frame(null))).toBeNull()
  })

  test('sync writes playing only when a stage exists', () => {
    const live = stage()
    syncStagePlayback(frame({}), true)
    syncStagePlayback(frame({ STAGE: live }), true)
    expect(live.playing).toBe(true)
    syncStagePlayback(frame({ STAGE: live }), false)
    expect(live.playing).toBe(false)
  })

  test('seek prefers seekTo and otherwise writes the stage clock', () => {
    const live = stage()
    let sought: number | null = null
    seekStage(
      frame({
        STAGE: live,
        seekTo: (t: number) => {
          sought = t
        },
      }),
      4,
    )
    expect(sought).toBe(4)
    expect(live.currentTime).toBe(0)

    seekStage(frame({ STAGE: live }), 6)
    expect(live.currentTime).toBe(6)
    expect(() => seekStage(frame({}), 1)).not.toThrow()
  })
})
