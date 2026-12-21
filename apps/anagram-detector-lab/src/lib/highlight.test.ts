import { describe, expect, test } from 'bun:test'
import { buildHighlightChunks, classForKind } from './highlight'
import type { SegmentRow } from './api'

function seg(
  label: string,
  start: number,
  end: number,
): SegmentRow {
  return { label, start, end, length: end - start, preview: '' }
}

describe('buildHighlightChunks', () => {
  test('empty text yields no chunks', () => {
    expect(buildHighlightChunks('', [seg('H', 0, 4)])).toEqual([])
  })

  test('uncovered text is a gap and adjacent same labels merge', () => {
    const chunks = buildHighlightChunks('abcdef', [seg('H', 1, 3), seg('H', 3, 5)])
    expect(chunks).toEqual([
      { start: 0, end: 1, kind: 'gap' },
      { start: 1, end: 5, kind: 'H' },
      { start: 5, end: 6, kind: 'gap' },
    ])
  })

  test('first covering segment wins on overlap', () => {
    const chunks = buildHighlightChunks('abcd', [seg('AA', 0, 3), seg('AG', 1, 4)])
    expect(chunks).toEqual([
      { start: 0, end: 3, kind: 'AA' },
      { start: 3, end: 4, kind: 'AG' },
    ])
  })

  test('clamps ranges to the document and treats unknown labels as gaps', () => {
    const chunks = buildHighlightChunks('abcd', [
      seg('XX', -4, 2),
      seg('H', 2, 99),
      seg('AG', 3, 1),
    ])
    expect(chunks).toEqual([
      { start: 0, end: 2, kind: 'gap' },
      { start: 2, end: 4, kind: 'H' },
    ])
  })
})

describe('classForKind', () => {
  test('unknown kinds fall back to the gap class', () => {
    expect(classForKind('H')).not.toBe(classForKind('gap'))
    expect(classForKind('nope' as 'gap')).toBe(classForKind('gap'))
  })
})
