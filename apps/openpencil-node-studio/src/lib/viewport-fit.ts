import type { Editor } from '@open-pencil/core'
import { getAxisAlignedWorldBounds } from '@open-pencil/scene-graph/coordinate'

/** Extra padding so presets are not clipped at the canvas edges. */
const COMFORT_INSETS = { left: 80, right: 96, top: 72, bottom: 72 }
/** World-space margin around content before fitting. */
const WORLD_PADDING = 32

function unionPageBounds(editor: Editor): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const kids = editor.graph.getChildren(editor.state.currentPageId)
  if (kids.length === 0) return null

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const kid of kids) {
    const bounds = getAxisAlignedWorldBounds(kid, editor.graph)
    if (!bounds) continue
    minX = Math.min(minX, bounds.x)
    minY = Math.min(minY, bounds.y)
    maxX = Math.max(maxX, bounds.x + bounds.width)
    maxY = Math.max(maxY, bounds.y + bounds.height)
  }

  if (!Number.isFinite(minX)) return null
  return { minX, minY, maxX, maxY }
}

function fitOnce(editor: Editor): boolean {
  const { width, height } = editor.getViewportSize()
  if (width < 80 || height < 80) return false

  const bounds = unionPageBounds(editor)
  if (!bounds) {
    editor.zoomToFit()
  } else {
    editor.zoomToBounds(
      bounds.minX - WORLD_PADDING,
      bounds.minY - WORLD_PADDING,
      bounds.maxX + WORLD_PADDING,
      bounds.maxY + WORLD_PADDING,
      { insets: COMFORT_INSETS, maxZoom: 1 },
    )
  }
  editor.requestRender()
  return true
}

const scheduleFrame =
  typeof globalThis.requestAnimationFrame === 'function'
    ? globalThis.requestAnimationFrame.bind(globalThis)
    : (cb: FrameRequestCallback) => {
        cb(0)
        return 0
      }

/** Fit the current page in the viewport after layout and canvas size are known. */
export function fitPageInView(editor: Editor, options?: { settlePasses?: number }): void {
  const settlePasses = Math.max(1, options?.settlePasses ?? 1)
  let settleLeft = settlePasses

  const attempt = (triesLeft: number) => {
    scheduleFrame(() => {
      const ok = fitOnce(editor)
      if (ok) {
        settleLeft -= 1
        if (settleLeft > 0) {
          attempt(triesLeft)
          return
        }
      }
      if (!ok && triesLeft > 0) attempt(triesLeft - 1)
    })
  }
  attempt(8)
}