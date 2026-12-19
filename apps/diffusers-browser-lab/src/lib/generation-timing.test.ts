import { describe, expect, test } from 'bun:test'
import {
  averageStepMs,
  createGenerationTimingState,
  elapsedMs,
  finishGenerationTiming,
  recordDenoiseStep,
  startGenerationTiming,
} from './generation-timing'

describe('generation timing', () => {
  test('records denoise samples and averages', () => {
    let state = createGenerationTimingState()
    state = startGenerationTiming(state, 'generating')
    state = recordDenoiseStep(state, 1, 4, 120)
    state = recordDenoiseStep(state, 2, 4, 80)
    state = finishGenerationTiming(state, 'done')
    expect(state.samples).toHaveLength(2)
    expect(averageStepMs(state)).toBe(100)
  })

  test('elapsed and average stay null until timing starts', () => {
    const idle = createGenerationTimingState()
    expect(elapsedMs(idle)).toBeNull()
    expect(averageStepMs(idle)).toBeNull()
  })

  test('a later loading start keeps the original startedAt', () => {
    let state = startGenerationTiming(createGenerationTimingState(), 'loading')
    const startedAt = state.startedAt
    state = startGenerationTiming(state, 'generating')
    expect(state.startedAt).toBe(startedAt)
    expect(state.samples).toEqual([])
    state = finishGenerationTiming(state, 'cancelled')
    expect(state.stage).toBe('cancelled')
    expect(elapsedMs(state)).toBeGreaterThanOrEqual(0)
  })
})