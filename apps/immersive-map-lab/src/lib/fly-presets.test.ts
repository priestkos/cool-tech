import { describe, expect, test } from 'bun:test'
import { FLY_PRESETS, getFlyPreset } from './fly-presets.ts'

describe('fly presets', () => {
  test('matterhorn coordinates near summit', () => {
    const m = getFlyPreset('matterhorn')
    expect(m.position.latitudeDegrees).toBeCloseTo(45.9763, 3)
    expect(m.position.longitudeDegrees).toBeCloseTo(7.6586, 3)
    expect(m.position.zoom).toBeGreaterThan(12)
  })

  test('manhattan looks at downtown', () => {
    const n = getFlyPreset('manhattan')
    expect(n.position.latitudeDegrees).toBeGreaterThan(40.6)
    expect(n.position.longitudeDegrees).toBeLessThan(-73.9)
  })

  test('rome uses city helper', () => {
    const r = getFlyPreset('rome')
    expect(r.position.latitudeDegrees).toBeCloseTo(41.9028, 2)
  })

  test('overview is low zoom globe-friendly', () => {
    const o = getFlyPreset('overview')
    expect(o.position.zoom).toBeLessThan(5)
  })

  test('every preset has positive flight duration', () => {
    for (const p of FLY_PRESETS) {
      expect(p.flight.duration).toBeGreaterThan(0)
    }
  })
})