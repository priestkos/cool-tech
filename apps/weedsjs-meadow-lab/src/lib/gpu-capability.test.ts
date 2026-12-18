import { describe, expect, test } from 'bun:test'
import { probeGpuCapability } from './gpu-capability'

describe('gpu capability', () => {
  test('outside a browser the lab says a GPU check needs one', () => {
    expect(typeof document).toBe('undefined')
    expect(probeGpuCapability()).toEqual({
      ok: false,
      message: 'GPU check requires a browser.',
    })
  })
})
