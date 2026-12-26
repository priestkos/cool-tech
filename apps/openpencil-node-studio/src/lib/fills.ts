import type { Fill } from '@open-pencil/scene-graph'

/** Transparent container background for nested auto-layout frames. */
export const NO_FILL: Fill[] = []

export function solidFill(r: number, g: number, b: number, a = 1): Fill[] {
  return [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g, b, a } }]
}