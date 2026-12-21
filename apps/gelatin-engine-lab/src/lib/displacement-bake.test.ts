import { describe, expect, test } from 'bun:test'
import { plane } from '@gelatin/engine'
import { compileMaterialPreset } from './material-presets'
import {
  bakeVertexDisplacement,
  bakedMeshHasFinitePositions,
  captureBaseMesh,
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