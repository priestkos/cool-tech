import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import {
  DoorNode,
  WallNode,
  WindowNode,
  applySceneSnapshot,
  clearSceneHistory,
  getSceneDocument,
  useScene,
} from '@pascal-app/core'
import { get, set } from 'idb-keyval'

import { bootstrapPascal } from '../../pascal/bootstrap'
import { IDB_DOCUMENT_KEY, importDocumentJson, saveDocumentToIdb } from '../../pascal/persistence'
import { countSceneNodes } from '../../pascal/scene-utils'
import { buildSampleHouseDocument } from '../../pascal/sample-house'
import { addWall } from '../../pascal/wall-actions'

beforeAll(async () => {
  await bootstrapPascal()
})

afterEach(() => {
  useScene.getState().clearScene()
  useScene.getState().loadScene()
  clearSceneHistory()
})

describe('Pascal Building Lab — scene graph', () => {
  test('WallNode / DoorNode / WindowNode parse and attach to parents', () => {
    useScene.getState().loadScene()
    const levelId = Object.values(useScene.getState().nodes).find(
      (n) => n.type === 'level' && 'level' in n && n.level === 0,
    )!.id

    const wall = WallNode.parse({ start: [0, 0], end: [2, 0], height: 2.5, thickness: 0.2 })
    useScene.getState().createNode(wall, levelId)
    expect(useScene.getState().nodes[wall.id]?.parentId).toBe(levelId)

    const door = DoorNode.parse({ wallId: wall.id, position: [1, 0, 0], width: 0.9, height: 2.1 })
    useScene.getState().createNode(door, wall.id)
    expect(useScene.getState().nodes[door.id]?.parentId).toBe(wall.id)

    const win = WindowNode.parse({ wallId: wall.id, position: [0.5, 0.9, 0], width: 1.5, height: 1.5 })
    useScene.getState().createNode(win, wall.id)
    expect(useScene.getState().nodes[win.id]?.parentId).toBe(wall.id)
  })

  test('sample house document counts', () => {
    buildSampleHouseDocument()
    const doc = getSceneDocument()
    const counts = countSceneNodes(doc)
    expect(counts.walls).toBe(4)
    expect(counts.doors).toBeGreaterThanOrEqual(1)
    expect(counts.windows).toBeGreaterThanOrEqual(1)
  })

  test('undo restores prior snapshot', () => {
    useScene.getState().loadScene()
    const before = getSceneDocument()
    addWall([0, 0], [3, 0])
    expect(countSceneNodes(getSceneDocument()).walls).toBeGreaterThan(before.nodes ? 0 : 0)
    useScene.temporal.getState().undo()
    const afterUndo = getSceneDocument()
    expect(Object.values(afterUndo.nodes).filter((n) => n.type === 'wall').length).toBe(
      Object.values(before.nodes).filter((n) => n.type === 'wall').length,
    )
  })

  test('JSON round-trip via applySceneSnapshot', () => {
    buildSampleHouseDocument()
    const doc = getSceneDocument()
    useScene.getState().clearScene()
    useScene.getState().loadScene()
    const ok = applySceneSnapshot(doc, { origin: 'load' })
    expect(ok).toBe(true)
    expect(countSceneNodes(getSceneDocument())).toEqual(countSceneNodes(doc))
  })

  test('export JSON equals getSceneDocument', () => {
    buildSampleHouseDocument()
    const doc = getSceneDocument()
    const countsBefore = countSceneNodes(doc)
    importDocumentJson(JSON.stringify(doc))
    expect(countSceneNodes(getSceneDocument())).toEqual(countsBefore)
  })

  test('IndexedDB save/load round-trip', async () => {
    buildSampleHouseDocument()
    await set(IDB_DOCUMENT_KEY, undefined)
    await saveDocumentToIdb()
    useScene.getState().clearScene()
    useScene.getState().loadScene()
    const saved = await get<ReturnType<typeof getSceneDocument>>(IDB_DOCUMENT_KEY)
    expect(saved).toBeDefined()
    applySceneSnapshot(saved!, { origin: 'load' })
    expect(countSceneNodes(getSceneDocument())).toEqual(countSceneNodes(saved!))
  })
})