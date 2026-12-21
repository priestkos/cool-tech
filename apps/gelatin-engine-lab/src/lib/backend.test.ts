import { describe, expect, test } from 'bun:test'
import {
  backendLabel,
  displacementModeLabel,
  fixedBackendFailureMessage,
  suggestFallbackAfterFailure,
} from './backend'

describe('backend helpers', () => {
  test('labels and fallback chain', () => {
    expect(backendLabel('webgpu')).toBe('WebGPU')
    expect(suggestFallbackAfterFailure('webgpu')).toBe('webgl2')
    expect(suggestFallbackAfterFailure('software')).toBeNull()
    expect(fixedBackendFailureMessage('webgl2')).toContain('strictBackend')
  })

  test('displacement mode labels are honest per backend', () => {
    expect(displacementModeLabel('webgpu', true, false)).toContain('GPU-native')
    expect(displacementModeLabel('webgl2', true, true)).toContain('CPU-baked')
    expect(displacementModeLabel('software', false, false)).toContain('off')
  })
})