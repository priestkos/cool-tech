import { describe, expect, test } from 'bun:test'
import { FpsAccumulator, msFromDeltaSeconds } from './frame-ms.ts'

describe('msFromDeltaSeconds', () => {
  test('converts seconds to ms', () => {
    expect(msFromDeltaSeconds(1 / 60)).toBeCloseTo(16.67, 1)
  })
})

describe('FpsAccumulator', () => {
  test('emits fps after window', () => {
    const acc = new FpsAccumulator()
    let out = acc.tick(0, 1 / 60)
    expect(out).toBeNull()
    out = acc.tick(500, 1 / 60)
    expect(out).not.toBeNull()
    expect(out!.fps).toBeGreaterThan(0)
    expect(out!.msPerFrame).toBeCloseTo(16.67, 1)
  })
})