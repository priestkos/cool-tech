import { describe, expect, test } from 'bun:test'
import { SOUND_SPEED_MPS, stereoPanFromFlash, thunderArrivalDelaySeconds } from './thunder'

describe('thunderArrivalDelaySeconds', () => {
  test('scales linearly with distance', () => {
    const d = 1200
    expect(thunderArrivalDelaySeconds(d, 0)).toBeCloseTo(d / SOUND_SPEED_MPS)
  })

  test('adds reference time', () => {
    expect(thunderArrivalDelaySeconds(343, 2)).toBeCloseTo(3)
  })
})

describe('stereoPanFromFlash', () => {
  test('flash to the right pans positive', () => {
    const pan = stereoPanFromFlash(
      { x: 100, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    )
    expect(pan).toBeGreaterThan(0)
  })
})