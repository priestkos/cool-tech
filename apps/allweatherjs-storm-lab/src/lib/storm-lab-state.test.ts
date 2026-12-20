import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_STORM_FRONT_DURATION,
  stormFrontProgressFromSeconds,
  weatherPatchFromControls,
  wetnessReadoutFromState,
  defaultStormLabControls,
} from './storm-lab-state'

describe('stormFrontProgressFromSeconds', () => {
  test('maps midpoint of 30s front', () => {
    const { progress, phase } = stormFrontProgressFromSeconds(15, DEFAULT_STORM_FRONT_DURATION)
    expect(progress).toBeCloseTo(0.5)
    expect(phase).toBeCloseTo(15)
  })

  test('clamps high values', () => {
    const { progress } = stormFrontProgressFromSeconds(99, 30)
    expect(progress).toBe(1)
  })
})

describe('weatherPatchFromControls', () => {
  test('rain mode sets storm intensity from precip', () => {
    const patch = weatherPatchFromControls({
      ...defaultStormLabControls('autumn'),
      precipPercent: 80,
      snowMode: false,
      windMps: 12,
    })
    expect(patch.speed).toBe(12)
    expect(patch.rain).toBeCloseTo(0.8)
    expect(patch.storm).toBeGreaterThan(0.5)
  })

  test('snow mode maps precip to snow', () => {
    const patch = weatherPatchFromControls({
      ...defaultStormLabControls('winter'),
      precipPercent: 60,
      snowMode: true,
    })
    expect(patch.snow).toBeCloseTo(0.6)
    expect(patch.rain).toBe(0)
  })
})

describe('wetnessReadoutFromState', () => {
  test('merges runoff drop count', () => {
    const readout = wetnessReadoutFromState(
      { wetness: 0.4, leafWater: 0.55, fabric: 0.3, snowCover: 0 },
      3,
    )
    expect(readout.runoffDrops).toBe(3)
    expect(readout.rainSkinWet).toBeCloseTo(0.55)
  })
})