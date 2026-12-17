import { describe, expect, test } from 'bun:test'
import {
  countPlantInstances,
  usedTriangleCountAsInstances,
} from './instance-count'

function mockField(instances: number, useInstancedMesh = false) {
  const geo = {
    isInstancedBufferGeometry: true as const,
    instanceCount: instances,
  }
  const mesh = useInstancedMesh
    ? { isInstancedMesh: true, count: instances, geometry: geo }
    : { isMesh: true, geometry: geo }
  return {
    traverse(fn: (obj: unknown) => void) {
      fn(mesh)
    },
  }
}

describe('instance count', () => {
  test('sums geometry.instanceCount on Mesh + InstancedBufferGeometry', () => {
    const root = mockField(12_480)
    expect(countPlantInstances(root)).toBe(12_480)
  })

  test('does not equate instances to renderer triangle count', () => {
    const instances = countPlantInstances(mockField(4_120))
    const rendererTriangles = 17_704_330
    expect(instances).not.toBe(rendererTriangles)
    expect(usedTriangleCountAsInstances(instances, rendererTriangles)).toBe(false)
    expect(usedTriangleCountAsInstances(rendererTriangles, rendererTriangles)).toBe(true)
  })

  test('legacy fallback would have matched triangles exactly', () => {
    const instances = countPlantInstances(mockField(0))
    const triangles = 4_953_220
    const legacyInstances = instances === 0 ? triangles : instances
    expect(legacyInstances).toBe(triangles)
    expect(usedTriangleCountAsInstances(legacyInstances, triangles)).toBe(true)
  })
})