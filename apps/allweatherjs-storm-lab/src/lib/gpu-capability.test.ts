import { describe, expect, test } from 'bun:test'
import { probeGpuCapability } from './gpu-capability'

describe('probeGpuCapability', () => {
  test('returns ok without window', () => {
    const probe = probeGpuCapability()
    expect(probe.ok).toBe(true)
  })
})