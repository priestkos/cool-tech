import { constrain, solveConstraints } from '@gelatin/engine/constraints'

export interface ConstraintToggleState {
  ground: boolean
  stack: boolean
  clearance: boolean
  align: boolean
}

export const DEFAULT_CONSTRAINT_TOGGLES: ConstraintToggleState = {
  ground: true,
  stack: true,
  clearance: true,
  align: true,
}

export type ConstraintNode = {
  id: string
  pos?: [number, number, number]
  rot?: [number, number, number]
  scale?: number | [number, number, number]
  size?: [number, number, number]
  radius?: number
  isGround?: boolean
}

export function buildConstraintStudioNodes(): ConstraintNode[] {
  return [
    { id: 'floor', isGround: true, pos: [0, 0, 0] },
    { id: 'pedestal', pos: [0, 0.2, 0], size: [1.4, 0.4, 1.4] },
    { id: 'sphere', pos: [0, 1.2, 0], radius: 0.42 },
    { id: 'crate', pos: [1.1, 0.55, -0.3], size: [0.55, 0.55, 0.55] },
    { id: 'marker', pos: [0.25, 2.1, 0.35], radius: 0.12 },
  ]
}

export function constraintsForToggles(toggles: ConstraintToggleState) {
  const list = []
  if (toggles.ground) {
    list.push(constrain.ground('pedestal'))
    list.push(constrain.ground('crate'))
  }
  if (toggles.stack) {
    list.push(constrain.on('sphere', 'pedestal'))
    list.push(constrain.on('marker', 'sphere'))
  }
  if (toggles.clearance) {
    list.push(constrain.clearance('crate', 'pedestal', { minDistance: 0.25, mode: 'resolve' }))
    list.push(constrain.avoid('marker', 'crate', { minDistance: 0.35, mode: 'resolve' }))
  }
  if (toggles.align) {
    list.push(constrain.align('crate', 'pedestal', { axes: ['x', 'z'], mode: 'center' }))
  }
  return list
}

export function solveConstraintStudio(toggles: ConstraintToggleState) {
  const nodes = buildConstraintStudioNodes()
  const constraints = constraintsForToggles(toggles)
  return solveConstraints(nodes as never, constraints)
}