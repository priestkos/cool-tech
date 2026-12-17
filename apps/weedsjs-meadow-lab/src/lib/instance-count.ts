/** Count plant instances from a Three.js object tree (WeedsJS uses Mesh + InstancedBufferGeometry). */

export type TraverseRoot = {
  traverse: (callback: (obj: InstancedCountable) => void) => void
}

export type InstancedCountable = {
  isInstancedMesh?: boolean
  isMesh?: boolean
  count?: number
  geometry?: {
    isInstancedBufferGeometry?: boolean
    instanceCount?: number
  }
}

export function countPlantInstances(root: TraverseRoot | null | undefined): number {
  if (!root) return 0
  let total = 0
  root.traverse((obj) => {
    if (obj.isInstancedMesh && typeof obj.count === 'number') {
      total += obj.count
      return
    }
    const geo = obj.geometry
    if (obj.isMesh && geo?.isInstancedBufferGeometry) {
      total += geo.instanceCount ?? 0
    }
  })
  return total
}

/** True when stats wrongly used triangle count as instance count (legacy bug). */
export function usedTriangleCountAsInstances(instances: number, triangles: number): boolean {
  return instances > 0 && triangles > 0 && instances === triangles
}

export function formatHudStats(instances: number, triangles: number): {
  instances: number
  triangles: number
  trianglesLabel: string
} {
  return {
    instances,
    triangles,
    trianglesLabel: `${(triangles / 1e6).toFixed(2)} M △`,
  }
}