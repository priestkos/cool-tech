import { describe, expect, test } from 'bun:test'
import { nextTheme } from './theme-state'

describe('theme-state', () => {
  test('rotates evangelion themes', () => {
    expect(nextTheme('original')).toBe('modern')
    expect(nextTheme('modern')).toBe('mono')
    expect(nextTheme('mono')).toBe('original')
  })
})