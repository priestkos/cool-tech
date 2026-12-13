import { describe, expect, test } from 'bun:test'
import { resolveRuntimePath } from './probe-path.ts'

describe('resolveRuntimePath', () => {
  test('uses webgpu when available', () => {
    const path = resolveRuntimePath({ webgpu: true, shaderF16: true }, 'auto', true)
    expect(path.backend).toBe('webgpu')
    expect(path.precision).toBe('auto')
    expect(path.f16Allowed).toBe(true)
  })

  test('downgrades f16 when shader-f16 missing', () => {
    const path = resolveRuntimePath({ webgpu: true, shaderF16: false }, 'f16', true)
    expect(path.precision).toBe('fp32')
    expect(path.note).toContain('shader-f16')
  })

  test('cpu fallback when no webgpu and allowed', () => {
    const path = resolveRuntimePath({ webgpu: false, shaderF16: false }, 'f16', true)
    expect(path.backend).toBe('cpu-ref')
    expect(path.precision).toBe('fp32')
  })

  test('webgpu required message when no gpu and no fallback', () => {
    const path = resolveRuntimePath({ webgpu: false, shaderF16: false }, 'auto', false)
    expect(path.backend).toBe('webgpu')
    expect(path.note).toContain('WebGPU required')
  })
})