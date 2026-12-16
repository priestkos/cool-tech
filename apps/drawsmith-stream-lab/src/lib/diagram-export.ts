import { renderDiagram } from '@drawsmith/core/render'
import type { Colors } from '@drawsmith/core/theme'
import type { DefaultLayout } from '@drawsmith/core'

export type ExportOptions = {
  source: string
  colors: Colors
  defaultLayout?: DefaultLayout
}

export type ExportOutcome =
  | { ok: true; svg: string }
  | { ok: false; reason: string }

export async function exportDiagramSvg(options: ExportOptions): Promise<ExportOutcome> {
  const result = await renderDiagram(options.source, {
    colors: options.colors,
    defaultLayout: options.defaultLayout,
  })

  switch (result.status) {
    case 'ok':
      return { ok: true, svg: result.svg }
    case 'empty':
      return { ok: false, reason: result.reason === 'not-mermaid' ? 'No diagram in text yet' : 'Empty input' }
    case 'unsupported':
      return { ok: false, reason: `Unsupported type: ${result.type}` }
    case 'error':
      return { ok: false, reason: result.message }
    default:
      return { ok: false, reason: 'Unknown result' }
  }
}

export function downloadTextFile(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}