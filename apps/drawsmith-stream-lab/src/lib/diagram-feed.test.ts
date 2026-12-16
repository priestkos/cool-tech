import { describe, expect, test } from 'bun:test'
import { diagramFeedFromText } from './diagram-feed'
import { fixtureById } from './fixtures'

describe('diagramFeedFromText', () => {
  test('mermaid uses source feed', async () => {
    const text = fixtureById('mermaid-flowchart').stream
    const feed = await diagramFeedFromText('mermaid-flowchart', text, false)
    expect(feed.kind).toBe('source')
  })

  test('plantuml parses to doc when @startuml present', async () => {
    const text = fixtureById('plantuml-sequence').stream
    const feed = await diagramFeedFromText('plantuml-sequence', text, false)
    expect(feed.kind).toBe('doc')
  })
})