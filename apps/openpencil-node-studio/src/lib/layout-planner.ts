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

export function responsiveWrapWidth(childWidths: number[]): number {
  const horizontalPad = 32
  const itemSpacing = 16
  const minWidth = 420
  const maxWidth = 1024
  if (childWidths.length === 0) return minWidth
  const maxChildW = Math.max(...childWidths)
  const singleFit = maxChildW + horizontalPad
  if (childWidths.length === 1) {
    return Math.min(maxWidth, singleFit)
  }
  const sorted = [...childWidths].sort((a, b) => a - b)
  const widestPair =
    sorted[sorted.length - 1]! + sorted[sorted.length - 2]! + itemSpacing + horizontalPad
  return Math.min(maxWidth, Math.max(minWidth, widestPair, Math.min(singleFit, maxWidth)))
}

function applyResponsive(editor: Editor) {
  const kids = pageChildren(editor)
  if (kids.length === 0) return
  editor.select(kids.map((k) => k.id))
  const wrapWidth = responsiveWrapWidth(kids.map((k) => k.width))
  const wrapperProps: Partial<SceneNode> = {
    name: 'Responsive grid',
    layoutMode: 'HORIZONTAL',
    layoutWrap: 'WRAP',
    width: wrapWidth,
    itemSpacing: 16,
    counterAxisSpacing: 16,
    paddingTop: 16,
    paddingBottom: 16,
    paddingLeft: 16,
    paddingRight: 16,
    primaryAxisSizing: 'FIXED',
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
    const tighten = (value: number, min: number) =>
      value <= 0 ? value : Math.max(min, Math.floor(value * 0.65))
    editor.updateNodeWithUndo(id, {
      itemSpacing: tighten(node.itemSpacing, 4),
      paddingTop: tighten(node.paddingTop, 0),
      paddingBottom: tighten(node.paddingBottom, 0),
      paddingLeft: tighten(node.paddingLeft, 0),
      paddingRight: tighten(node.paddingRight, 0),
    })
  }
}

function applyDarkTokens(editor: Editor) {
  const theme = [...editor.graph.variableCollections.values()].find((c) => c.name === 'Theme')
  if (!theme) return

  for (const variable of editor.getVariablesForCollection(theme.id)) {
    if (variable.type !== 'COLOR') continue
    const modeId = theme.defaultModeId
    const raw = variable.valuesByMode[modeId]
    if (raw && typeof raw === 'object' && 'aliasId' in raw) continue
    if (!raw || typeof raw !== 'object' || !('r' in raw)) continue
    const c = raw as { r: number; g: number; b: number; a: number }
    editor.updateVariableValue(variable.id, modeId, {
      r: Math.min(1, c.r * 0.55),
      g: Math.min(1, c.g * 0.55),
      b: Math.min(1, c.b * 0.75),
      a: c.a,
    })
  }
}