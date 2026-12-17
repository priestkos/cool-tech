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
    expect(defaultMeadowLabState().seed).toBe(713)
  })

  test('wind vector from strength and bearing', () => {
    const v = windVector(100, 0)
    expect(v.x).toBeCloseTo(1, 3)
    expect(v.z).toBeCloseTo(0, 3)
  })

  test('ball contact mapping', () => {
    expect(contactFromBall(1.2, -0.5, 1.4)).toEqual({
      x: 1.2,
      z: -0.5,
      strength: 1,
    })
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
  })
})