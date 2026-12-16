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

  test('mermaid keeps the streaming flag on the raw source', async () => {
    const feed = await diagramFeedFromText('mermaid-flowchart', 'partial', true)
    expect(feed).toEqual({ kind: 'source', source: 'partial', streaming: true })
  })

  test('plantuml waits until @startuml arrives', async () => {
    const feed = await diagramFeedFromText('plantuml-sequence', 'still talking', true)
    expect(feed).toEqual({ kind: 'waiting', hint: 'Streaming toward @startuml…' })
  })

  test('drawio waits without mxfile and parses a complete file', async () => {
    const waiting = await diagramFeedFromText('drawio-simple', 'no xml yet', true)
    expect(waiting).toEqual({ kind: 'waiting', hint: 'Waiting for <mxfile>…' })
    const feed = await diagramFeedFromText('drawio-simple', fixtureById('drawio-simple').stream, false)
    expect(feed.kind).toBe('doc')
    if (feed.kind === 'doc') expect(feed.streaming).toBe(false)
  })
})