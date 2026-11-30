import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { clearSceneHistory, getSceneDocument, useScene } from '@pascal-app/core'

import { bootstrapPascal } from './bootstrap'
import { countSceneNodes, listWalls } from './scene-utils'
import { addDoorOnWall, addWall, addWindowOnWall } from './wall-actions'

beforeAll(async () => {
  await bootstrapPascal()
  useScene.getState().loadScene()
})

afterEach(() => {
  useScene.getState().clearScene()
  useScene.getState().loadScene()
  clearSceneHistory()
})

describe('addWall', () => {
  test('does not add a wall when both ends snap to the same point', () => {
    addWall([0.1, 0.1], [0.2, 0.24])
    expect(countSceneNodes(getSceneDocument()).walls).toBe(0)
  })

  test('snaps a wall onto the grid', () => {
    addWall([0.2, 0.2], [1.2, 0.2])
    const walls = listWalls()
    expect(walls).toHaveLength(1)
    expect(walls[0]?.start).toEqual([0, 0])
    expect(walls[0]?.end).toEqual([1, 0])
  })
})

describe('openings on a missing wall', () => {
  test('addDoorOnWall does not throw or add a door', () => {
    expect(() => addDoorOnWall('missing-wall', [1, 0])).not.toThrow()
    expect(countSceneNodes(getSceneDocument()).doors).toBe(0)
  })

  test('addWindowOnWall does not throw or add a window', () => {
    expect(() => addWindowOnWall('missing-wall', [1, 0])).not.toThrow()
    expect(countSceneNodes(getSceneDocument()).windows).toBe(0)
  })
})
