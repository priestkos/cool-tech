import { DoorNode, WallNode, WindowNode, useScene, type AnyNodeId } from '@pascal-app/core'

import { getLevel0Id, nearestOnWall, runSettled, snapPoint } from './scene-utils'

export function addWall(start: [number, number], end: [number, number]): void {
  const [s, e] = [snapPoint(start[0], start[1]), snapPoint(end[0], end[1])]
  if (s[0] === e[0] && s[1] === e[1]) return
  const levelId = getLevel0Id()
  const wall = WallNode.parse({
    start: s,
    end: e,
    height: 2.5,
    thickness: 0.2,
  })
  runSettled(() => {
    useScene.getState().createNode(wall, levelId)
  })
}

export function addDoorOnWall(wallId: string, planPoint: [number, number]): void {
  const wall = useScene.getState().nodes[wallId as AnyNodeId]
  if (!wall || wall.type !== 'wall') return
  const localX = nearestOnWall(wall, planPoint)
  const door = DoorNode.parse({
    wallId,
    position: [localX, 0, 0],
    width: 0.9,
    height: 2.1,
    doorType: 'hinged',
  })
  runSettled(() => {
    useScene.getState().createNode(door, wallId as AnyNodeId)
  })
}

export function addWindowOnWall(wallId: string, planPoint: [number, number]): void {
  const wall = useScene.getState().nodes[wallId as AnyNodeId]
  if (!wall || wall.type !== 'wall') return
  const localX = nearestOnWall(wall, planPoint)
  const window = WindowNode.parse({
    wallId,
    position: [localX, 0.9, 0],
    width: 1.5,
    height: 1.5,
    windowType: 'fixed',
  })
  runSettled(() => {
    useScene.getState().createNode(window, wallId as AnyNodeId)
  })
}