import { describe, expect, test } from 'bun:test'
import { backendLabel, patchMeadowLabState, defaultMeadowLabState } from './meadow-lab-state'

describe('backend toggle state', () => {
  test('backend labels', () => {
    expect(backendLabel('webgpu')).toBe('WebGPU')
    expect(backendLabel('webgl2')).toBe('WebGL 2')
  })

  test('can patch backend preference', () => {
    const next = patchMeadowLabState(defaultMeadowLabState(), { backend: 'webgl2' })
    expect(next.backend).toBe('webgl2')
  })
})