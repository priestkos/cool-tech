import { describe, expect, test } from 'bun:test'
import {
  formatAvailabilityForDisplay,
  formatWebGpuSummary,
  type ModelAvailabilityState,
  type WebGpuDiagnosticState,
} from './webgpu-diagnostics'

describe('webgpu diagnostics formatting', () => {
  test('formats missing WebGPU', () => {
    const state: WebGpuDiagnosticState = {
      hasNavigatorGpu: false,
      adapterDescription: null,
      adapterVendor: null,
      adapterArchitecture: null,
      adapterDevice: null,
      features: [],
      limits: {},
      fallbackMessage: 'no gpu',
      errorMessage: null,
    }
    expect(formatWebGpuSummary(state)).toContain('missing')
  })

  test('formats availability reason', () => {
    const avail: ModelAvailabilityState = {
      modelId: 'test/model',
      ok: false,
      reason: 'too small',
      checkedAt: new Date().toISOString(),
    }
    expect(formatAvailabilityForDisplay(avail)).toBe('too small')
  })
})