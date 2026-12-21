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

  test('clamps negative distance and time, and caps distance at 100 km', () => {
    expect(thunderArrivalDelaySeconds(-50, -2)).toBe(0)
    expect(thunderArrivalDelaySeconds(250_000, 0)).toBeCloseTo(100_000 / SOUND_SPEED_MPS)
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

  test('flash to the left pans negative and a coincident flash is centered', () => {
    expect(
      stereoPanFromFlash({ x: -40, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }),
    ).toBeLessThan(0)
    expect(
      stereoPanFromFlash({ x: 5, y: 1, z: 2 }, { x: 5, y: 1, z: 2 }, { x: 1, y: 0, z: 0 }),
    ).toBe(0)
  })

  test('clamps pan into [-1, 1]', () => {
    const pan = stereoPanFromFlash(
      { x: 10, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 4, y: 0, z: 0 },
    )
    expect(pan).toBe(1)
  })
})