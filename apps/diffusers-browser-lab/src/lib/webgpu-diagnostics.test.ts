import { describe, expect, test } from 'bun:test'
import {
  formatAdapterDisplayName,
  formatAvailabilityForDisplay,
  formatLimitsSummary,
  formatWebGpuSummary,
  type ModelAvailabilityState,
  type WebGpuDiagnosticState,
} from './webgpu-diagnostics'

const emptyAdapterBase: WebGpuDiagnosticState = {
  hasNavigatorGpu: true,
  hasAdapter: true,
  adapterDescription: null,
  adapterVendor: 'google',
  adapterArchitecture: 'swiftshader',
  adapterDevice: null,
  features: ['texture-compression-bc'],
  limits: {
    maxTextureDimension2D: 8192,
    maxBufferSize: 268_435_456,
    maxStorageBufferBindingSize: 134_217_728,
  },
  fallbackMessage: null,
  errorMessage: null,
}

describe('webgpu diagnostics formatting', () => {
  test('formats missing WebGPU', () => {
    const state: WebGpuDiagnosticState = {
      hasNavigatorGpu: false,
      hasAdapter: false,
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

  test('adapter name uses vendor/arch when description and device are empty', () => {
    expect(formatAdapterDisplayName(emptyAdapterBase)).toBe('google / swiftshader')
    expect(formatWebGpuSummary(emptyAdapterBase)).toContain('google / swiftshader')
    expect(formatWebGpuSummary(emptyAdapterBase)).not.toContain('no adapter')
  })

  test('treats empty-string description as absent', () => {
    const state: WebGpuDiagnosticState = {
      ...emptyAdapterBase,
      adapterDescription: '',
      adapterDevice: '',
    }
    expect(formatAdapterDisplayName(state)).toBe('google / swiftshader')
  })

  test('formats limits summary concisely', () => {
    const summary = formatLimitsSummary(emptyAdapterBase.limits)
    expect(summary).toContain('tex2D')
    expect(summary).toContain('8,192')
    expect(summary).toContain('buf')
    expect(summary).toContain('storage')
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