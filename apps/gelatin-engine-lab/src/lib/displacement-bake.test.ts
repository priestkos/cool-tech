import { describe, expect, test } from 'bun:test'
import { plane } from '@gelatin/engine'
import { compileMaterialPreset } from './material-presets'
import {
  bakeVertexDisplacement,
  bakedMeshHasFinitePositions,
  captureBaseMesh,
  needsCpuDisplacementBake,
} from './displacement-bake'

describe('displacement bake', () => {
  test('produces finite displaced positions with correct evalVertexCpu inputs', () => {
    const mat = compileMaterialPreset('water-waves', true)
    const mesh = plane(4, 4, 16, 16)
    const buffers = captureBaseMesh({
      positions: Float32Array.from(mesh.positions),
      normals: Float32Array.from(mesh.normals),
    })
    const baked = bakeVertexDisplacement(
      buffers,
      mat.fieldGraph.evalVertexCpu,
      { waveAmp: 0.18, waveFreq: 2.8, chop: 0.35 },
      0.5,
    )
    expect(bakedMeshHasFinitePositions(baked)).toBe(true)
    let maxDy = 0
    for (let i = 0; i < baked.vertexCount; i++) {
      const dy = Math.abs(baked.positions[i * 3 + 1] - baked.basePositions[i * 3 + 1])
      if (dy > maxDy) maxDy = dy
    }
    expect(maxDy).toBeGreaterThan(0.02)
  })
})

describe('needsCpuDisplacementBake', () => {
  test('bakes only on CPU-side backends when displacement and a vertex stage are on', () => {
    expect(needsCpuDisplacementBake('webgl2', true, true)).toBe(true)
    expect(needsCpuDisplacementBake('software', true, true)).toBe(true)
    expect(needsCpuDisplacementBake('webgpu', true, true)).toBe(false)
    expect(needsCpuDisplacementBake('webgl2', false, true)).toBe(false)
    expect(needsCpuDisplacementBake('software', true, false)).toBe(false)
    expect(needsCpuDisplacementBake(null, true, true)).toBe(false)
  })
})

describe('bakeVertexDisplacement edges', () => {
  const buffers = captureBaseMesh({
    positions: [0, 0, 0, 1, 0, 0],
    normals: [0, 0, 0, 0, 2, 0],
  })

  test('returns the original buffers when no CPU evaluator is provided', () => {
    expect(bakeVertexDisplacement(buffers, undefined, {}, 0)).toBe(buffers)
  })

  test('replaces a zero normal with +Y and applies positionOffset', () => {
    const baked = bakeVertexDisplacement(
      buffers,
      ({ normal }) => ({
        positionOffset: [0, normal?.[1] ?? 0, 0],
        vertexNormal: [0, 0, 0],
      }),
      {},
      0,
    )
    expect(baked.positions[1]).toBeCloseTo(1)
    expect(baked.normals[0]).toBe(0)
    expect(baked.normals[1]).toBe(1)
    expect(baked.normals[2]).toBe(0)
    expect(baked.positions[4]).toBeCloseTo(1)
  })

  test('prefers displacedPosition over positionOffset', () => {
    const baked = bakeVertexDisplacement(
      buffers,
      () => ({
        displacedPosition: [9, 8, 7],
        positionOffset: [1, 1, 1],
      }),
      {},
      0,
    )
    expect([...baked.positions.slice(0, 3)]).toEqual([9, 8, 7])
  })

  test('rejects non-finite baked positions', () => {
    const broken = {
      ...buffers,
      positions: Float32Array.from([0, Number.NaN, 0]),
    }
    expect(bakedMeshHasFinitePositions(broken)).toBe(false)
    expect(bakedMeshHasFinitePositions({ ...buffers, positions: Float32Array.from([0, Infinity, 0]) })).toBe(
      false,
    )
  })
})