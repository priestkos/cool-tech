import type { Editor } from '@open-pencil/core'
import { SceneGraph, type SceneNode } from '@open-pencil/scene-graph'

import { NO_FILL, solidFill } from './fills'
import { fitPageInView } from './viewport-fit'

export type PresetId = 'mobile-card' | 'saas-header' | 'pricing-grid' | 'design-system'

const PRESET_PAGE_NAMES: Record<PresetId, string> = {
  'mobile-card': 'Mobile card',
  'saas-header': 'SaaS header',
  'pricing-grid': 'Pricing grid',
  'design-system': 'Design system',
}

function freshPageGraph(pageName: string): SceneGraph {
  const graph = new SceneGraph()
  const page = graph.getPages()[0]
  if (!page) throw new Error('Expected initial page')
  graph.renameNodes(new Map([[page.id, pageName]]))
  return graph
}

function parentId(editor: Editor): string {
  return editor.state.currentPageId
}

function frame(
  editor: Editor,
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  parent?: string,
  extra?: Partial<SceneNode>,
): string {
  const id = editor.createShape('FRAME', x, y, w, h, parent ?? parentId(editor), name)
  if (extra) editor.updateNodeWithUndo(id, extra, `Style ${name}`)
  return id
}

function rect(
  editor: Editor,
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  parent: string,
  fill: ReturnType<typeof solidFill>,
): string {
  const id = editor.createShape('RECTANGLE', x, y, w, h, parent, name)
  editor.updateNodeWithUndo(id, { fills: fill, cornerRadius: 8 })
  return id
}

function label(
  editor: Editor,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  parent: string,
  size = 16,
  bold = false,
): string {
  const id = editor.createShape('TEXT', x, y, w, h, parent, text.slice(0, 24))
  editor.updateNodeWithUndo(id, {
    text,
    fontSize: size,
    fontFamily: 'Inter',
    fontWeight: bold ? 700 : 400,
    textAutoResize: 'HEIGHT',
    fills: solidFill(0.93, 0.94, 0.97),
  })
  return id
}

function buildMobileCard(editor: Editor) {
  const card = frame(editor, 32, 32, 320, 460, 'Card', undefined, {
    layoutMode: 'VERTICAL',
    primaryAxisSizing: 'HUG',
    counterAxisSizing: 'FIXED',
    itemSpacing: 16,
    paddingTop: 24,
    paddingBottom: 24,
    paddingLeft: 20,
    paddingRight: 20,
    cornerRadius: 24,
    fills: solidFill(0.11, 0.12, 0.15),
  })
  rect(editor, 0, 0, 280, 140, 'Hero', card, solidFill(0.29, 0.45, 0.92))
  label(editor, 0, 0, 280, 32, 'Weekend getaway', card, 22, true)
  label(editor, 0, 0, 280, 48, 'Cabin with lake views, 2 nights from $240', card, 14)
  const row = frame(editor, 0, 0, 280, 44, 'Actions', card, {
    layoutMode: 'HORIZONTAL',
    itemSpacing: 12,
    primaryAxisSizing: 'HUG',
    counterAxisSizing: 'HUG',
    fills: NO_FILL,
  })
  rect(editor, 0, 0, 120, 40, 'Primary', row, solidFill(0.29, 0.56, 0.89))
  rect(editor, 0, 0, 120, 40, 'Ghost', row, solidFill(0.2, 0.22, 0.28))
}

function buildSaasHeader(editor: Editor) {
  const bar = frame(editor, 40, 56, 900, 72, 'Header', undefined, {
    layoutMode: 'HORIZONTAL',
    counterAxisAlign: 'CENTER',
    itemSpacing: 24,
    paddingLeft: 24,
    paddingRight: 24,
    cornerRadius: 16,
    fills: solidFill(0.07, 0.09, 0.12),
  })
  label(editor, 0, 0, 160, 28, 'OpenPencil Cloud', bar, 20, true)
  const nav = frame(editor, 0, 0, 360, 32, 'Nav', bar, {
    layoutMode: 'HORIZONTAL',
    itemSpacing: 20,
    primaryAxisSizing: 'HUG',
    counterAxisSizing: 'HUG',
    fills: NO_FILL,
  })
  label(editor, 0, 0, 80, 24, 'Product', nav, 14)
  label(editor, 0, 0, 80, 24, 'Pricing', nav, 14)
  label(editor, 0, 0, 80, 24, 'Docs', nav, 14)
  rect(editor, 0, 0, 96, 36, 'CTA', bar, solidFill(0.25, 0.55, 0.95))
}

function buildPricingGrid(editor: Editor) {
  const grid = frame(editor, 32, 40, 920, 360, 'Pricing', undefined, {
    layoutMode: 'HORIZONTAL',
    itemSpacing: 16,
    paddingTop: 16,
    paddingBottom: 16,
    paddingLeft: 16,
    paddingRight: 16,
    cornerRadius: 20,
    fills: solidFill(0.09, 0.1, 0.13),
  })
  for (const [name, price, accent] of [
    ['Starter', '$0', 0.22],
    ['Pro', '$24', 0.35],
    ['Team', '$79', 0.48],
  ] as const) {
    const col = frame(editor, 0, 0, 280, 300, name, grid, {
      layoutMode: 'VERTICAL',
      itemSpacing: 12,
      paddingTop: 20,
      paddingBottom: 20,
      paddingLeft: 18,
      paddingRight: 18,
      cornerRadius: 16,
      fills: solidFill(accent * 0.25, accent * 0.35, 0.55),
    })
    label(editor, 0, 0, 200, 28, name, col, 18, true)
    label(editor, 0, 0, 200, 36, price, col, 28, true)
    rect(editor, 0, 0, 200, 36, 'Choose', col, solidFill(0.29, 0.56, 0.89))
  }
}

function buildDesignSystem(editor: Editor) {
  const sheet = frame(editor, 48, 48, 520, 420, 'Tokens', undefined, {
    layoutMode: 'VERTICAL',
    itemSpacing: 20,
    paddingTop: 24,
    paddingBottom: 24,
    paddingLeft: 24,
    paddingRight: 24,
    cornerRadius: 16,
    fills: solidFill(0.13, 0.14, 0.17),
  })
  label(editor, 0, 0, 400, 32, 'Design system sheet', sheet, 22, true)
  const swatches = frame(editor, 0, 0, 460, 64, 'Colors', sheet, {
    layoutMode: 'HORIZONTAL',
    itemSpacing: 12,
    fills: NO_FILL,
  })
  rect(editor, 0, 0, 64, 64, 'Primary', swatches, solidFill(0.29, 0.56, 0.89))
  rect(editor, 0, 0, 64, 64, 'Accent', swatches, solidFill(0.58, 0.4, 0.95))
  rect(editor, 0, 0, 64, 64, 'Surface', swatches, solidFill(0.18, 0.19, 0.22))
  const type = frame(editor, 0, 0, 460, 120, 'Type', sheet, {
    layoutMode: 'VERTICAL',
    itemSpacing: 8,
    fills: NO_FILL,
  })
  label(editor, 0, 0, 400, 28, 'Display / 32', type, 32, true)
  label(editor, 0, 0, 400, 22, 'Body / 16 regular', type, 16)
  label(editor, 0, 0, 400, 18, 'Caption / 12', type, 12)

  const theme = editor.graph.createCollection('Theme')
  const primary = editor.graph.createVariable('colors/primary', 'COLOR', theme.id, {
    r: 0.29,
    g: 0.56,
    b: 0.89,
    a: 1,
  })
  const spacing = editor.graph.createVariable('spacing/md', 'FLOAT', theme.id, 16)
  void primary
  void spacing
}

const BUILDERS: Record<PresetId, (editor: Editor) => void> = {
  'mobile-card': buildMobileCard,
  'saas-header': buildSaasHeader,
  'pricing-grid': buildPricingGrid,
  'design-system': buildDesignSystem,
}

export function loadPreset(editor: Editor, preset: PresetId): void {
  editor.recordEdit({ label: `Load preset ${preset}` }, () => {
    const graph = freshPageGraph(PRESET_PAGE_NAMES[preset])
    const page = graph.getPages()[0]
    if (!page) throw new Error('Expected page')
    editor.replaceGraph(graph)
    editor.moveToPage(page.id)
    BUILDERS[preset](editor)
    editor.select([])
    fitPageInView(editor)
  })
}