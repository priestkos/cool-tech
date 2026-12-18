import { describe, expect, test } from 'bun:test'
import {
  BIOME_KEYS,
  CROP_KEYS,
  contactFromBall,
  defaultMeadowLabState,
  lodLabel,
  parseSeedInput,
  patchMeadowLabState,
  requiresFieldRebuild,
  sliderValue,
  windVector,
} from './meadow-lab-state'

describe('meadow lab state', () => {
  test('biome and crop catalogs match upstream 0.14.0 sets', () => {
    expect(BIOME_KEYS).toEqual([
      'meadow',
      'dry',
      'reeds',
      'floodplain',
      'thicket',
      'garden',
      'tracks',
    ])
    expect(CROP_KEYS).toContain('vineyard')
    expect(CROP_KEYS).toHaveLength(12)
  })

  test('seed parsing and defaults', () => {
    expect(parseSeedInput('713')).toBe(713)
    expect(parseSeedInput('')).toBe(713)
    expect(parseSeedInput(1_000_000)).toBe(999_999)
    expect(parseSeedInput('999999')).toBe(999_999)
    expect(parseSeedInput(-8)).toBe(0)
    expect(parseSeedInput(12.9)).toBe(12)
    expect(parseSeedInput('12.9')).toBe(12)
    expect(parseSeedInput('nope')).toBe(713)
    expect(parseSeedInput(Number.POSITIVE_INFINITY)).toBe(713)
    expect(defaultMeadowLabState().seed).toBe(713)
  })

  test('slider values fall back when the control emits no number', () => {
    expect(sliderValue(42)).toBe(42)
    expect(sliderValue([37])).toBe(37)
    expect(sliderValue([])).toBe(0)
  })

  test('wind vector from strength and bearing', () => {
    const v = windVector(100, 0)
    expect(v.x).toBeCloseTo(1, 3)
    expect(v.z).toBeCloseTo(0, 3)
    const cross = windVector(100, 90)
    expect(cross.x).toBeCloseTo(0, 6)
    expect(cross.z).toBeCloseTo(1, 6)
    expect(windVector(250, 90)).toEqual(cross)
    expect(windVector(-10, 90)).toEqual({ x: 0, z: 0 })
  })

  test('ball contact mapping', () => {
    expect(contactFromBall(1.2, -0.5, 1.4)).toEqual({
      x: 1.2,
      z: -0.5,
      strength: 1,
    })
    expect(contactFromBall(0, 0, -0.4).strength).toBe(0)
    expect(contactFromBall(0, 0, 0.25).strength).toBe(0.25)
  })

  test('patch clamps seed, density, bearing, and contact without mutating the previous state', () => {
    const base = defaultMeadowLabState()
    const next = patchMeadowLabState(base, {
      density: 140,
      windStrength: -5,
      windBearingDeg: -20,
      ballStrength: 3,
      seed: -4,
    })
    expect(base.density).toBe(100)
    expect(next.density).toBe(100)
    expect(next.windStrength).toBe(0)
    expect(next.windBearingDeg).toBe(340)
    expect(next.ballStrength).toBe(1)
    expect(next.seed).toBe(0)
    expect(patchMeadowLabState(base, { windBearingDeg: 360 + 15 }).windBearingDeg).toBe(15)
  })

  test('LOD labels', () => {
    expect(lodLabel('near')).toBe('Detail')
    expect(lodLabel('far')).toBe('Overview')
  })

  test('rebuild detection', () => {
    const base = defaultMeadowLabState()
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { windStrength: 10 }))).toBe(false)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { seed: 42 }))).toBe(true)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { biome: 'dry' }))).toBe(true)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { density: 40 }))).toBe(true)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { crop: 'wheat' }))).toBe(true)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { grassStyle: 'lawn' }))).toBe(true)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { collection: 'crop' }))).toBe(true)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { lod: 'far' }))).toBe(false)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { backend: 'webgl2' }))).toBe(false)
    expect(
      requiresFieldRebuild(base, patchMeadowLabState(base, { ballX: 3, ballZ: -1, ballStrength: 1 })),
    ).toBe(false)
    expect(requiresFieldRebuild(base, patchMeadowLabState(base, { windBearingDeg: 10 }))).toBe(false)
  })
})