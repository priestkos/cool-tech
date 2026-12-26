import type { Editor } from '@open-pencil/core'
import type { SceneNode } from '@open-pencil/scene-graph'

export type PlannerActionId = 'responsive-2col' | 'tighten-spacing' | 'dark-contrast'

export const PLANNER_ACTIONS: { id: PlannerActionId; label: string; detail: string }[] = [
  {
    id: 'responsive-2col',
    label: 'Make responsive 2-col',
    detail: 'Wrap top-level frames in a horizontal auto-layout with wrap.',
  },
  {
    id: 'tighten-spacing',
    label: 'Tighten spacing',
    detail: 'Reduce item spacing and padding on selected auto-layout frames.',
  },
  {
    id: 'dark-contrast',
    label: 'High-contrast dark tokens',
    detail: 'Shift theme color variables toward a darker, higher-contrast palette.',
  },
]

function pageChildren(editor: Editor): SceneNode[] {
  return editor.graph.getChildren(editor.state.currentPageId)
}

export function applyPlannerAction(editor: Editor, action: PlannerActionId): void {
  editor.recordEdit({ label: `Layout plan: ${action}` }, () => {
    switch (action) {
      case 'responsive-2col':
        applyResponsive(editor)
        break
      case 'tighten-spacing':
        applyTighten(editor)
        break
      case 'dark-contrast':
        applyDarkTokens(editor)
        break
      default: {
        const _exhaustive: never = action
        return _exhaustive
      }
    }
  })
}

function applyResponsive(editor: Editor) {
  const kids = pageChildren(editor)
  if (kids.length === 0) return
  editor.select(kids.map((k) => k.id))
  const wrapperProps: Partial<SceneNode> = {
    name: 'Responsive grid',
    layoutMode: 'HORIZONTAL',
    layoutWrap: 'WRAP',
    itemSpacing: 16,
    counterAxisSpacing: 16,
    paddingTop: 16,
    paddingBottom: 16,
    paddingLeft: 16,
    paddingRight: 16,
    primaryAxisSizing: 'HUG',
    counterAxisSizing: 'HUG',
  }
  const wrapper = editor.wrapSelectionInContainer('FRAME', kids, wrapperProps)
  if (wrapper) editor.select([wrapper])
}

function applyTighten(editor: Editor) {
  const ids =
    editor.state.selectedIds.size > 0
      ? [...editor.state.selectedIds]
      : pageChildren(editor).map((n) => n.id)
  for (const id of ids) {
    const node = editor.graph.getNode(id)
    if (!node || node.layoutMode === 'NONE') continue
    const gap = Math.max(4, Math.floor(node.itemSpacing * 0.55))
    const pad = Math.max(8, Math.floor(node.paddingTop * 0.65))
    editor.updateNodeWithUndo(id, {
      itemSpacing: gap,
      paddingTop: pad,
      paddingBottom: pad,
      paddingLeft: pad,
      paddingRight: pad,
    })
  }
}

function applyDarkTokens(editor: Editor) {
  for (const variable of editor.graph.variables.values()) {
    if (variable.type !== 'COLOR') continue
    const collection = editor.graph.variableCollections.get(variable.collectionId)
    if (!collection) continue
    const modeId = collection.defaultModeId
    const resolved = editor.graph.resolveVariable(variable.id, modeId)
    if (!resolved || typeof resolved !== 'object' || !('r' in resolved)) continue
    const c = resolved as { r: number; g: number; b: number; a: number }
    editor.updateVariableValue(variable.id, modeId, {
      r: Math.min(1, c.r * 0.55),
      g: Math.min(1, c.g * 0.55),
      b: Math.min(1, c.b * 0.75),
      a: c.a,
    })
  }
}