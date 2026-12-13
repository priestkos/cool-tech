import { describe, expect, test } from 'bun:test'
import { fitDistanceForBounds } from './fit-camera.ts'

describe('fit-camera', () => {
  test('wider content needs longer distance', () => {
    const narrow = fitDistanceForBounds(200, 100, 45, 1.5, 1.2)
    const wide = fitDistanceForBounds(800, 100, 45, 1.5, 1.2)
    expect(wide).toBeGreaterThan(narrow)
  })

  test('padding increases distance', () => {
    const tight = fitDistanceForBounds(400, 200, 45, 16 / 9, 1.1)
    const loose = fitDistanceForBounds(400, 200, 45, 16 / 9, 1.5)
    expect(loose).toBeGreaterThan(tight)
  })
})