import type { Fill } from '@open-pencil/scene-graph'

export function solidFill(r: number, g: number, b: number, a = 1): Fill[] {
  return [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g, b, a } }]
}