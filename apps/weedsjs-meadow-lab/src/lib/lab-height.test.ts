import { describe, expect, test } from 'bun:test'
import { labHeight } from './lab-height'

describe('meadow height field', () => {
  test('the origin sits on the flat cosine term', () => {
    expect(labHeight(0, 0)).toBeCloseTo(0.06, 8)
  })

  test('the rim drops once a point leaves the 19 unit bowl', () => {
    const inside = labHeight(10, 0)
    const outside = labHeight(24, 0)
    const wave =
      0.19 * Math.sin(0.63 * 24) + 0.115 * Math.sin(0) + 0.06 * Math.cos(24 * 1.1)
    const drop = 0.014 * (24 - 19) ** 2
    expect(outside).toBeCloseTo(wave - drop, 8)
    expect(outside).toBeLessThan(inside)
  })
})
