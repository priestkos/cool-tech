import { describe, expect, test } from 'bun:test'
import { pieces, popular } from '../vendor/openpiano/score/src/catalogue/index.ts'

describe('curated catalogue', () => {
  test('ships eight classical pieces', () => {
    expect(pieces).toHaveLength(8)
    expect(popular).toHaveLength(8)
    for (const path of popular) {
      expect(pieces.some((p) => p.path === path)).toBe(true)
    }
  })
})