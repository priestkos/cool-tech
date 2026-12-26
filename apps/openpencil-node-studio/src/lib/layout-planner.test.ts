import { describe, expect, test } from 'bun:test'
import { createDefaultEditorState, createEditor } from '@open-pencil/core'
import { SceneGraph } from '@open-pencil/scene-graph'

import { applyPlannerAction, responsiveWrapWidth } from './layout-planner'
import { loadPreset } from './presets'

function editorWithPricing() {
  const graph = new SceneGraph()
  const page = graph.getPages()[0]!
  const editor = createEditor({ graph, state: createDefaultEditorState(page.id) })
  loadPreset(editor, 'pricing-grid')
  return editor
}

describe('layout planner', () => {
  test('tighten spacing reduces gaps on auto-layout frames', () => {
    const editor = editorWithPricing()
    const before = editor.graph
      .getChildren(editor.state.currentPageId)
      .find((n) => n.name === 'Pricing')
    expect(before?.itemSpacing).toBe(16)
    applyPlannerAction(editor, 'tighten-spacing')
    const after = editor.graph.getNode(before!.id)
    expect(after?.itemSpacing).toBe(10)
  })

  test('responsive plan wraps page content', () => {
    const editor = editorWithPricing()
    applyPlannerAction(editor, 'responsive-2col')
    const top = editor.graph.getChildren(editor.state.currentPageId)
    expect(top.some((n) => n.name === 'Responsive grid')).toBe(true)
  })

  test('responsive wrap width fits pairs but not only single-child width', () => {
    expect(responsiveWrapWidth([920])).toBe(952)
    expect(responsiveWrapWidth([200, 200])).toBe(448)
    expect(responsiveWrapWidth([200, 200])).toBeGreaterThan(232)
  })
})