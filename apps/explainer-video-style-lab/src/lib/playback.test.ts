import { describe, expect, test } from 'bun:test'
import { clampSeekTime, formatTime } from './playback'
import { labReducer, initialLabState } from './lab-state'

describe('playback utils', () => {
  test('clampSeekTime', () => {
    expect(clampSeekTime(-1, 20)).toBe(0)
    expect(clampSeekTime(25, 20)).toBe(20)
    expect(clampSeekTime(10, 20)).toBe(10)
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
})