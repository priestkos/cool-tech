import { describe, expect, test } from 'bun:test'
import { clampSeekTime, formatTime } from './playback'
import { labReducer, initialLabState } from './lab-state'

describe('playback utils', () => {
  test('clampSeekTime', () => {
    expect(clampSeekTime(-1, 20)).toBe(0)
    expect(clampSeekTime(25, 20)).toBe(20)
    expect(clampSeekTime(10, 20)).toBe(10)
    expect(clampSeekTime(Number.NaN, 20)).toBe(0)
    expect(clampSeekTime(Number.POSITIVE_INFINITY, 20)).toBe(0)
    expect(clampSeekTime(4, 0)).toBe(0)
    expect(clampSeekTime(4, -3)).toBe(0)
  })

  test('formatTime', () => {
    expect(formatTime(65)).toBe('1:05')
    expect(formatTime(0)).toBe('0:00')
  })
})

describe('labReducer playback', () => {
  test('select style resets playback', () => {
    const s0 = { ...initialLabState(), playback: 'playing' as const, currentTime: 5 }
    const s1 = labReducer(s0, { type: 'select_style', styleId: 'kurzgesagt-cosmos' })
    expect(s1.selectedStyleId).toBe('kurzgesagt-cosmos')
    expect(s1.playback).toBe('paused')
    expect(s1.currentTime).toBe(0)
    expect(s1.stageReady).toBe(false)
  })

  test('seek pauses', () => {
    const s1 = labReducer(initialLabState(), { type: 'seek', time: 3.5 })
    expect(s1.currentTime).toBe(3.5)
    expect(s1.playback).toBe('paused')
  })

  test('export state', () => {
    const s1 = labReducer(initialLabState(), {
      type: 'set_export',
      exportState: { status: 'recording', progress: 0.5 },
    })
    expect(s1.exportState.status).toBe('recording')
  })

  test('play waits until the stage is ready', () => {
    const idle = initialLabState()
    expect(labReducer(idle, { type: 'play' })).toBe(idle)
    const ready = labReducer(idle, { type: 'stage_ready', duration: 12 })
    expect(ready.stageReady).toBe(true)
    expect(ready.duration).toBe(12)
    expect(ready.currentTime).toBe(0)
    expect(ready.playback).toBe('paused')
    expect(labReducer(ready, { type: 'play' }).playback).toBe('playing')
  })

  test('unknown style is ignored and aspect change drops the live stage', () => {
    const playing = labReducer(
      labReducer(initialLabState(), { type: 'stage_ready', duration: 12 }),
      { type: 'play' },
    )
    expect(labReducer(playing, { type: 'select_style', styleId: '../evil' })).toBe(playing)
    const aspect = labReducer(playing, { type: 'set_aspect', aspect: '9:16' })
    expect(aspect.aspect).toBe('9:16')
    expect(aspect.stageReady).toBe(false)
    expect(aspect.playback).toBe('paused')
    expect(aspect.currentTime).toBe(0)
  })

  test('tick keeps the previous duration when the stage reports a non-positive length', () => {
    const ready = labReducer(initialLabState(), { type: 'stage_ready', duration: 12 })
    const kept = labReducer(ready, { type: 'tick', time: 3, duration: 0 })
    expect(kept.currentTime).toBe(3)
    expect(kept.duration).toBe(12)
    expect(labReducer(kept, { type: 'tick', time: 4, duration: -1 }).duration).toBe(12)
    expect(labReducer(kept, { type: 'tick', time: 4, duration: 9 }).duration).toBe(9)
  })

  test('selecting a style clears an in-progress export', () => {
    const recording = labReducer(initialLabState(), {
      type: 'set_export',
      exportState: { status: 'recording', progress: 0.4 },
    })
    const next = labReducer(recording, { type: 'select_style', styleId: 'kurzgesagt-cosmos' })
    expect(next.exportState).toEqual({ status: 'idle' })
    expect(next.stageReady).toBe(false)
  })
})