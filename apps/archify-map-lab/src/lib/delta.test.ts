import { describe, expect, test } from 'bun:test'
import { summarizeDeltaRows } from './delta.ts'

describe('summarizeDeltaRows', () => {
  test('counts change buckets', () => {
    const summary = summarizeDeltaRows([
      { kind: 'Component', kindKey: 'component', status: 'added', id: 'x' },
      { kind: 'Component', kindKey: 'component', status: 'removed', id: 'y' },
      { kind: 'Relationship', kindKey: 'relationship', status: 'changed', id: 'z' },
      { kind: 'Relationship', kindKey: 'relationship', status: 'geometry-changed', id: 'w' },
      { kind: 'Component', kindKey: 'component', status: 'unchanged', id: 'v' },
    ])
    expect(summary).toEqual({ added: 1, removed: 1, changed: 2, total: 5 })
  })
})