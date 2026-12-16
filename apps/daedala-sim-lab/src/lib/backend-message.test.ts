import { describe, expect, test } from 'bun:test'
import { backendLabel, detectBackendFromFlags, FALLBACK_USER_MESSAGE } from './backend-message'

describe('backend detection', () => {
  test('prefers webgpu', () => {
    expect(detectBackendFromFlags(true, true)).toBe('webgpu')
    expect(detectBackendFromFlags(false, true)).toBe('webgl2')
    expect(detectBackendFromFlags(false, false)).toBe('none')
  })

  test('fallback message is fixed copy', () => {
    expect(FALLBACK_USER_MESSAGE).toContain('WebGPU')
    expect(backendLabel('none')).toBe('Unavailable')
  })
})