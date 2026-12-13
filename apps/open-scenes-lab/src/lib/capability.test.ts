import { describe, expect, test } from 'bun:test'
import { backendLabel, isActiveBackend, parseRendererDataset } from './capability.ts'

describe('capability badge', () => {
  test('parses renderer dataset', () => {
    expect(parseRendererDataset('webgpu')).toBe('webgpu')
    expect(parseRendererDataset('webgl2')).toBe('webgl2')
    expect(backendLabel('webgpu')).toBe('WebGPU')
    expect(isActiveBackend('webgl2')).toBe(true)
    expect(isActiveBackend('unknown')).toBe(false)
  })
})