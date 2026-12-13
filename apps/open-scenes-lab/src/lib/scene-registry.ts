export type LabSceneId = '02a-night-laundry' | '01c-dusk-corner'

export type LabScene = {
  id: LabSceneId
  code: string
  title: string
  description: string
  flythroughLabel: string
  flythroughParam: string
}

export const LAB_SCENES: LabScene[] = [
  {
    id: '02a-night-laundry',
    code: '02A',
    title: 'Laundry',
    description: 'Night laundry plate — carrier AGV fly-through on the street.',
    flythroughLabel: 'Carrier route',
    flythroughParam: 'carrier=1',
  },
  {
    id: '01c-dusk-corner',
    code: '01C',
    title: 'Dusk corner',
    description: 'Plaza intercept — guided drone-style street flight.',
    flythroughLabel: 'Guided intercept',
    flythroughParam: 'guided=1',
  },
]

export function sceneById(id: string): LabScene | undefined {
  return LAB_SCENES.find((s) => s.id === id)
}

export function defaultSceneId(): LabSceneId {
  return '02a-night-laundry'
}