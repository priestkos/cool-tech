import { describe, expect, test } from 'bun:test'
import { buildTraceGraph, traverseDownstream } from './trace.ts'

describe('trace graph', () => {
  test('walks downstream reachability', () => {
    const graph = buildTraceGraph(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
    )
    expect(traverseDownstream(graph, 'a')).toEqual(['b', 'c'])
  })
})