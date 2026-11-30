import { describe, expect, test } from 'bun:test'
import type { SceneSnapshot } from '@pascal-app/core'

import { countSceneNodes, nearestOnWall, snapGrid, snapPoint, wallLength } from './scene-utils'

describe('snapGrid', () => {
  test('rounds to the half-meter grid', () => {
    expect(snapGrid(0)).toBe(0)
    expect(snapGrid(0.24)).toBe(0)
    expect(snapGrid(0.25)).toBe(0.5)
    expect(snapGrid(0.75)).toBe(1)
    // Math.round yields -0 here. Numeric equality is 0; bun toBe uses Object.is.
    expect(snapGrid(-0.24) === 0 ? 0 : snapGrid(-0.24)).toBe(0)
    expect(snapGrid(-0.26)).toBe(-0.5)
    expect(snapGrid(1.2)).toBe(1)
    expect(snapGrid(1.25)).toBe(1.5)
  })

  test('snapPoint delegates each axis', () => {
    expect(snapPoint(0.25, 0.75)).toEqual([snapGrid(0.25), snapGrid(0.75)])
    expect(snapPoint(1.2, 1.25)).toEqual([1, 1.5])
  })
})

describe('wallLength', () => {
  test('3-4-5 and a zero-length wall', () => {
    expect(wallLength({ start: [0, 0], end: [3, 4] })).toBe(5)
    expect(wallLength({ start: [1, 1], end: [1, 1] })).toBe(0)
  })
})

describe('nearestOnWall', () => {
  const horizontal = { start: [0, 0] as [number, number], end: [4, 0] as [number, number] }
  const diagonal = { start: [0, 0] as [number, number], end: [3, 4] as [number, number] }

  test('clamps a horizontal wall and measures a diagonal', () => {
    expect(nearestOnWall({ start: [2, 2], end: [2, 2] }, [9, 9])).toBe(0)
    expect(nearestOnWall(horizontal, [0, 0])).toBe(0)
    expect(nearestOnWall(horizontal, [4, 0])).toBe(4)
    expect(nearestOnWall(horizontal, [2, 8])).toBe(2)
    expect(nearestOnWall(horizontal, [-3, 0])).toBe(0)
    expect(nearestOnWall(horizontal, [9, 0])).toBe(4)
    expect(nearestOnWall(diagonal, [3, 4])).toBe(5)
    expect(nearestOnWall(diagonal, [1.5, 2])).toBe(2.5)
  })
})

describe('countSceneNodes', () => {
  test('counts wall, door, and window and ignores other types', () => {
    const snapshot = {
      nodes: {
        wall: { type: 'wall' },
        door: { type: 'door' },
        window: { type: 'window' },
        slab: { type: 'slab' },
        zone: { type: 'zone' },
      },
      rootNodeIds: [],
      collections: {},
      materials: {},
      installedPlugins: [],
    } as unknown as SceneSnapshot
    expect(countSceneNodes(snapshot)).toEqual({ walls: 1, doors: 1, windows: 1 })
  })

  test('empty nodes count zeros', () => {
    const snapshot = {
      nodes: {},
      rootNodeIds: [],
      collections: {},
      materials: {},
      installedPlugins: [],
    } as unknown as SceneSnapshot
    expect(countSceneNodes(snapshot)).toEqual({ walls: 0, doors: 0, windows: 0 })
  })
})
