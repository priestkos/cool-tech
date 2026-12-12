import { describe, expect, test } from 'bun:test'
import { FpsAccumulator, msFromDeltaSeconds } from './frame-ms.ts'

describe('frame-ms', () => {
  test('msFromDeltaSeconds', () => {
    expect(msFromDeltaSeconds(0)).toBe(0)
    expect(msFromDeltaSeconds(-0.5)).toBe(0)
    expect(msFromDeltaSeconds(Number.NaN)).toBe(0)
    expect(msFromDeltaSeconds(0.016)).toBeCloseTo(16, 1)
  })

  test('FpsAccumulator windows', () => {
    const acc = new FpsAccumulator()
    expect(acc.tick(0, 0.016)).toBeNull()
    let out = null
    for (let t = 16; t <= 600; t += 16) {
      out = acc.tick(t, 0.016)
      if (out) break
    }
    expect(out).not.toBeNull()
    expect(out!.fps).toBeGreaterThan(10)
  })
})