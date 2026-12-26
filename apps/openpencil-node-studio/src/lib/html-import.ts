import { readHTMLDocument } from '@open-pencil/core/io/formats/html/import'
import type { Editor } from '@open-pencil/core'

import type { HtmlSnippet } from './html-snippets'
import { fitPageInView } from './viewport-fit'

export async function importHtmlSnippet(editor: Editor, snippet: HtmlSnippet): Promise<void> {
  const { graph } = await readHTMLDocument(snippet.html, {
    cssText: snippet.cssText,
    pageName: `HTML · ${snippet.label}`,
    framed: true,
    viewport: { width: 800, height: 600 },
  })
  editor.recordEdit({ label: `Import HTML ${snippet.label}` }, () => {
    editor.replaceGraph(graph)
    const page = graph.getPages()[0]
    if (page) editor.moveToPage(page.id)
    editor.select([])
    fitPageInView(editor)
  })
}