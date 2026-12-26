import { createDefaultEditorState, createEditor, type Editor } from '@open-pencil/core'
import { SceneGraph } from '@open-pencil/scene-graph'
import { reactive } from 'vue'

export function createStudioEditor(): Editor {
  const graph = new SceneGraph()
  const page = graph.getPages()[0]
  if (!page) throw new Error('Expected initial page')
  graph.renameNodes(new Map([[page.id, 'Studio']]))
  return createEditor({ graph, state: reactive(createDefaultEditorState(page.id)) })
}