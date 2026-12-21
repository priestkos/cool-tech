import { describe, expect, test } from 'bun:test'
import { formatSourceForDisplay } from './format-source'

describe('formatSourceForDisplay', () => {
  test('leaves short lines unchanged', () => {
    const source = 'const a = 1\nconst b = 2'
    expect(formatSourceForDisplay(source)).toEqual({
      text: source,
      truncatedLineCount: 0,
    })
  })

  test('keeps a 1000-character line intact', () => {
    const line = 'x'.repeat(1000)
    expect(formatSourceForDisplay(line)).toEqual({
      text: line,
      truncatedLineCount: 0,
    })
  })

  test('truncates only lines longer than 1000 characters', () => {
    const long = 'y'.repeat(1005)
    const { text, truncatedLineCount } = formatSourceForDisplay(`ok\n${long}\nend`)
    expect(truncatedLineCount).toBe(1)
    expect(text.startsWith('ok\n')).toBe(true)
    expect(text.endsWith('\nend')).toBe(true)
    expect(text).toContain(`${'y'.repeat(1000)}… [truncated 5 chars]`)
    expect(text).not.toContain('y'.repeat(1001))
  })
})
