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

  test('null field counts as zero', () => {
    expect(countPlantInstances(null)).toBe(0)
    expect(countPlantInstances(undefined)).toBe(0)
  })

  test('InstancedMesh count is used once and non-instanced meshes are ignored', () => {
    const root = {
      traverse(fn: (obj: unknown) => void) {
        fn({
          isInstancedMesh: true,
          count: 10,
          isMesh: true,
          geometry: { isInstancedBufferGeometry: true, instanceCount: 99 },
        })
        fn({
          isMesh: true,
          geometry: { isInstancedBufferGeometry: true, instanceCount: 4 },
        })
        fn({
          isMesh: true,
          geometry: { isInstancedBufferGeometry: true },
        })
        fn({ isMesh: true, geometry: { instanceCount: 500 } })
      },
    }
    expect(countPlantInstances(root)).toBe(14)
  })

  test('legacy fallback would have matched triangles exactly', () => {
    const instances = countPlantInstances(mockField(0))
    const triangles = 4_953_220
    const legacyInstances = instances === 0 ? triangles : instances
    expect(legacyInstances).toBe(triangles)
    expect(usedTriangleCountAsInstances(legacyInstances, triangles)).toBe(true)
  })
})