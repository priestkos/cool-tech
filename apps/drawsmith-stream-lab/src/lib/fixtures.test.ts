import { describe, expect, test } from 'bun:test'
import { STREAM_FIXTURES, fixtureById, type DiagramFormat } from './fixtures'

describe('fixtures', () => {
  test('includes mermaid, plantuml, and drawio samples', () => {
    const ids = STREAM_FIXTURES.map((f) => f.id)
    expect(ids).toContain('mermaid-flowchart')
    expect(ids).toContain('mermaid-sequence')
    expect(ids).toContain('plantuml-sequence')
    expect(ids).toContain('drawio-simple')
  })

  test('fixture bodies include diagram markers', () => {
    expect(fixtureById('mermaid-flowchart').stream.includes('```mermaid')).toBe(true)
    expect(fixtureById('plantuml-sequence').stream.includes('@startuml')).toBe(true)
    expect(fixtureById('drawio-simple').stream.includes('<mxfile')).toBe(true)
  })
})