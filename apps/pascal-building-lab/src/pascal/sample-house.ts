import {
  DoorNode,
  SlabNode,
  WallNode,
  WindowNode,
  ZoneNode,
} from '@pascal-app/core'

import { useScene } from '@pascal-app/core'

import { getLevel0Id, PLUGIN_ID, runSettled } from './scene-utils'

/** 6 m × 4 m closed loop with one door and one window (deterministic). */
export function buildSampleHouseDocument(): void {
  useScene.getState().clearScene()
  const levelId = getLevel0Id()

  runSettled(() => {
    const walls = [
      WallNode.parse({ start: [0, 0], end: [6, 0], height: 2.5, thickness: 0.2 }),
      WallNode.parse({ start: [6, 0], end: [6, 4], height: 2.5, thickness: 0.2 }),
      WallNode.parse({ start: [6, 4], end: [0, 4], height: 2.5, thickness: 0.2 }),
      WallNode.parse({ start: [0, 4], end: [0, 0], height: 2.5, thickness: 0.2 }),
    ]

    for (const wall of walls) {
      useScene.getState().createNode(wall, levelId)
    }

    const south = walls[0]
    const east = walls[1]

    const door = DoorNode.parse({
      wallId: south.id,
      position: [3, 0, 0],
      width: 0.9,
      height: 2.1,
      doorType: 'hinged',
    })
    useScene.getState().createNode(door, south.id)

    const window = WindowNode.parse({
      wallId: east.id,
      position: [2, 0.9, 0],
      width: 1.5,
      height: 1.5,
      windowType: 'fixed',
    })
    useScene.getState().createNode(window, east.id)

    const slab = SlabNode.parse({
      polygon: [
        [0.1, 0.1],
        [5.9, 0.1],
        [5.9, 3.9],
        [0.1, 3.9],
      ],
      thickness: 0.12,
    })
    useScene.getState().createNode(slab, levelId)

    const zone = ZoneNode.parse({
      name: 'Living room',
      polygon: [
        [0, 0],
        [6, 0],
        [6, 4],
        [0, 4],
      ],
    })
    useScene.getState().createNode(zone, levelId)
  })

  useScene.getState().setInstalledPlugins([PLUGIN_ID], { explicit: true })
}