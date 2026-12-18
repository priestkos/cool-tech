import { describe, expect, test } from 'bun:test'
import {
  averageStepMs,
  createGenerationTimingState,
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
})