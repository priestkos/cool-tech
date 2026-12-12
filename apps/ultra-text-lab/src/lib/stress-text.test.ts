import { describe, expect, test } from 'bun:test'
import { approximateGlyphCount, stressParagraph } from './stress-text.ts'

describe('stress-text', () => {
  test('stressParagraph scales repeats', () => {
    const base = 'Hello.'
    const s = stressParagraph(base, 3)
    expect(s.split('Hello').length).toBe(4)
  })

  test('approximateGlyphCount', () => {
    expect(approximateGlyphCount('ab🚀')).toBe(3)
  })
})