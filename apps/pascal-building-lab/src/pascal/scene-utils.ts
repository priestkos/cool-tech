import type { AnyNode, AnyNodeId } from '@pascal-app/core'
import {
  clearSceneHistory,
  getSceneDocument,
  useScene,
  type SceneSnapshot,
} from '@pascal-app/core'
import { runAsSettledSceneStep } from '@pascal-app/core/runtime'

export const GRID_STEP = 0.5
export const PLUGIN_ID = 'pascal:core'

export function snapGrid(value: number): number {
  return Math.round(value / GRID_STEP) * GRID_STEP
}

export function snapPoint(x: number, z: number): [number, number] {
  return [snapGrid(x), snapGrid(z)]
}

export function isLevelNode(n: AnyNode): n is AnyNode & { type: 'level'; level: number } {
  return n.type === 'level' && 'level' in n
}

export function isWallNode(n: AnyNode): n is AnyNode & { type: 'wall'; start: [number, number]; end: [number, number] } {
  return n.type === 'wall'
}

export function getLevel0Id(): AnyNodeId {
  const { nodes } = useScene.getState()
  const level = Object.values(nodes).find(
    (n): n is AnyNode & { type: 'level'; level: number; id: AnyNodeId } =>
      isLevelNode(n) && n.level === 0,
  )
  if (!level) {
    throw new Error('Level 0 missing; call loadScene() first')
  }
  return level.id
}

export function wallLength(wall: { start: [number, number]; end: [number, number] }): number {
  const dx = wall.end[0] - wall.start[0]
  const dz = wall.end[1] - wall.start[1]
  return Math.hypot(dx, dz)
}

export function nearestOnWall(
  wall: { start: [number, number]; end: [number, number] },
  point: [number, number],
): number {
  const [x0, z0] = wall.start
  const [x1, z1] = wall.end
  const dx = x1 - x0
  const dz = z1 - z0
  const len2 = dx * dx + dz * dz
  if (len2 < 1e-9) return 0
  const t = ((point[0] - x0) * dx + (point[1] - z0) * dz) / len2
  return Math.max(0, Math.min(1, t)) * Math.sqrt(len2)
}

export function listWalls() {
  return Object.values(useScene.getState().nodes).filter(isWallNode)
}

export function countSceneNodes(doc: SceneSnapshot): {
  walls: number
  doors: number
  windows: number
} {
  const nodes = Object.values(doc.nodes)
  return {
    walls: nodes.filter((n) => n.type === 'wall').length,
    doors: nodes.filter((n) => n.type === 'door').length,
    windows: nodes.filter((n) => n.type === 'window').length,
  }
}

export function replaceDocument(snapshot: SceneSnapshot): void {
  useScene.getState().setScene(snapshot.nodes, snapshot.rootNodeIds, {
    materials: snapshot.materials,
    collections: snapshot.collections,
    installedPlugins: snapshot.installedPlugins ?? [PLUGIN_ID],
    hasExplicitPluginInstallState: true,
  })
  clearSceneHistory()
}

export { getSceneDocument }

export function runSettled<T>(run: () => T): T {
  return runAsSettledSceneStep(useScene, run)
}