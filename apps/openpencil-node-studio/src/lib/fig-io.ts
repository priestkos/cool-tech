import { exportFigFile, parseFigFile } from '@open-pencil/core/io/formats/fig'
import type { Editor } from '@open-pencil/core'

import { fitPageInView } from './viewport-fit'

export async function importFigFile(editor: Editor, file: File): Promise<void> {
  const buffer = await file.arrayBuffer()
  const graph = await parseFigFile(buffer, { populate: 'first-page' })
  editor.recordEdit({ label: 'Import .fig' }, () => {
    editor.replaceGraph(graph)
    const page = graph.getPages()[0]
    if (page) editor.moveToPage(page.id)
    editor.select([])
    fitPageInView(editor)
  })
}

export async function exportFigDocument(editor: Editor): Promise<Uint8Array> {
  return exportFigFile(editor.graph)
}