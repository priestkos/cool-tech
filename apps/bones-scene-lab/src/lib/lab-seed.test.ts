import { describe, expect, test } from 'bun:test'
import { seedAfterReload, seedForViewport } from './lab-seed'

describe('seed draft vs committed', () => {
  test('viewport uses applied seed only', () => {
    expect(seedForViewport(42, 11)).toBe(11)
    expect(seedForViewport(99, 7)).toBe(7)
  })

  test('reload commits draft', () => {
    expect(seedAfterReload(42.9)).toBe(42)
    expect(seedAfterReload(-3)).toBe(0)
  })
})