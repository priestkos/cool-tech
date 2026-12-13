import { describe, expect, test } from 'bun:test'
import { summarizeDeltaRows } from './delta.ts'

describe('summarizeDeltaRows', () => {
  test('counts change buckets', () => {
    const summary = summarizeDeltaRows([
      { kind: 'Component', kindKey: 'component', status: 'added', id: 'x' },
      { kind: 'Component', kindKey: 'component', status: 'removed', id: 'y' },
      { kind: 'Relationship', kindKey: 'relationship', status: 'changed', id: 'z' },
    ])
    expect(summary).toEqual({ added: 1, removed: 1, changed: 1, total: 3 })
  })
})