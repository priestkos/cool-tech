import { fromDrawio } from '@drawsmith/core/drawio'
import { fromPlantUML } from '@drawsmith/core/plantuml'
import type { DiagramFormat } from './fixtures'

export type DiagramFeed =
  | { kind: 'source'; source: string; streaming: boolean }
  | { kind: 'doc'; doc: unknown; streaming: boolean }
  | { kind: 'waiting'; hint: string }

function extractMxFile(text: string): string | null {
  const start = text.indexOf('<mxfile')
  if (start < 0) return null
  const end = text.indexOf('</mxfile>')
  if (end < 0) return text.slice(start)
  return text.slice(start, end + '</mxfile>'.length)
}

/** Map streamed chat text to props for `<Diagram />` per fixture format. */
export async function diagramFeedFromText(
  formatId: DiagramFormat,
  text: string,
  streaming: boolean,
): Promise<DiagramFeed> {
  if (formatId.startsWith('mermaid-')) {
    return { kind: 'source', source: text, streaming }
  }

  if (formatId.startsWith('plantuml-')) {
    if (!text.includes('@startuml')) {
      return { kind: 'waiting', hint: 'Streaming toward @startuml…' }
    }
    const parsed = await fromPlantUML(text)
    if (parsed.status === 'ok') {
      return { kind: 'doc', doc: parsed.doc, streaming }
    }
    if (parsed.status === 'empty') {
      return { kind: 'waiting', hint: 'PlantUML block not complete yet' }
    }
  }

  if (formatId.startsWith('drawio-')) {
    const xml = extractMxFile(text)
    if (!xml) {
      return { kind: 'waiting', hint: 'Waiting for <mxfile>…' }
    }
    const parsed = await fromDrawio(xml)
    if (parsed.status === 'ok') {
      return { kind: 'doc', doc: parsed.doc, streaming }
    }
    if (parsed.status === 'empty') {
      return { kind: 'waiting', hint: 'draw.io XML still arriving' }
    }
  }

  return { kind: 'source', source: text, streaming }
}