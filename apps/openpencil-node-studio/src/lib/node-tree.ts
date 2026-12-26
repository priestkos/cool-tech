import type { SceneGraph, SceneNode } from '@open-pencil/scene-graph'

export type TreeNode = {
  id: string
  name: string
  type: string
  x: number
  y: number
  width: number
  height: number
  layoutMode?: string
  itemSpacing?: number
  paddingTop?: number
  paddingRight?: number
  paddingBottom?: number
  paddingLeft?: number
  cornerRadius?: number
  children: TreeNode[]
}

function toTreeNode(graph: SceneGraph, node: SceneNode): TreeNode {
  const children = graph.getChildren(node.id).map((child) => toTreeNode(graph, child))
  return {
    id: node.id,
    name: node.name,
    type: node.type,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    layoutMode: node.layoutMode !== 'NONE' ? node.layoutMode : undefined,
    itemSpacing: node.layoutMode !== 'NONE' ? node.itemSpacing : undefined,
    paddingTop: node.layoutMode !== 'NONE' ? node.paddingTop : undefined,
    paddingRight: node.layoutMode !== 'NONE' ? node.paddingRight : undefined,
    paddingBottom: node.layoutMode !== 'NONE' ? node.paddingBottom : undefined,
    paddingLeft: node.layoutMode !== 'NONE' ? node.paddingLeft : undefined,
    cornerRadius: node.cornerRadius || undefined,
    children,
  }
}

export function pageTreeJson(graph: SceneGraph, pageId: string): string {
  const page = graph.getNode(pageId)
  if (!page) return '[]'
  const tree = graph.getChildren(pageId).map((n) => toTreeNode(graph, n))
  return JSON.stringify(tree, null, 2)
}

const EDITABLE_KEYS = new Set([
  'name',
  'x',
  'y',
  'width',
  'height',
  'itemSpacing',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'cornerRadius',
])

/** Applies scalar edits from a parsed tree object onto a node (safe subset only). */
export function patchNodeFromTreeObject(
  nodeId: string,
  raw: unknown,
  existing: SceneNode,
): Partial<SceneNode> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (record.id !== nodeId) return null
  const changes: Partial<SceneNode> = {}
  for (const key of EDITABLE_KEYS) {
    if (!(key in record)) continue
    const val = record[key]
    if (key === 'name' && typeof val === 'string' && val !== existing.name) {
      changes.name = val
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      const current = existing[key as keyof SceneNode]
      if (current !== val) {
        Object.assign(changes, { [key]: val })
      }
    }
  }
  return Object.keys(changes).length > 0 ? changes : null
}