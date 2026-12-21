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

  test('clamps negative seconds and treats a zero duration as idle', () => {
    expect(stormFrontProgressFromSeconds(-4, 30)).toEqual({ progress: 0, phase: 0 })
    expect(stormFrontProgressFromSeconds(12, 0)).toEqual({ progress: 0, phase: 0 })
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
    expect(patch.storm).toBe(0)
  })

  test('caps storm intensity at 1', () => {
    const patch = weatherPatchFromControls({
      ...defaultStormLabControls('summer'),
      precipPercent: 200,
      snowMode: false,
    })
    expect(patch.storm).toBe(1)
  })
})

describe('defaultStormLabControls', () => {
  test('winter starts in snow mode', () => {
    expect(defaultStormLabControls('winter').snowMode).toBe(true)
    expect(defaultStormLabControls('autumn').snowMode).toBe(false)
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

  test('rain-skin wetness follows the wetter of leaf water and surface wetness', () => {
    const readout = wetnessReadoutFromState({
      wetness: 0.8,
      leafWater: 0.2,
      fabric: 0.1,
      snowCover: 0,
    })
    expect(readout.rainSkinWet).toBeCloseTo(0.8)
    expect(readout.runoffDrops).toBe(0)
  })
})