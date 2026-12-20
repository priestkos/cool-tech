import type { ViewerBackend } from './backend'

export interface MeshBuffers {
  positions: Float32Array
  normals: Float32Array
  basePositions: Float32Array
  baseNormals: Float32Array
  vertexCount: number
}

type EvalVertexCpu = (
  uniforms: Record<string, number>,
  inputs: {
    position: [number, number, number]
    normal: [number, number, number]
    uv: [number, number]
    time: number
  },
) => {
  positionOffset?: [number, number, number]
  displacedPosition?: [number, number, number]
  vertexNormal?: [number, number, number]
}

export function needsCpuDisplacementBake(
  backend: ViewerBackend | null,
  displacementOn: boolean,
  hasVertexStage: boolean,
): boolean {
  if (!displacementOn || !hasVertexStage) return false
  return backend === 'webgl2' || backend === 'software'
}

export function captureBaseMesh(mesh: {
  positions: ArrayLike<number>
  normals: ArrayLike<number>
}): MeshBuffers {
  const positions = Float32Array.from(mesh.positions as ArrayLike<number>)
  const normals = Float32Array.from(mesh.normals as ArrayLike<number>)
  return {
    positions,
    normals,
    basePositions: positions.slice(),
    baseNormals: normals.slice(),
    vertexCount: positions.length / 3,
  }
}

export function bakeVertexDisplacement(
  buffers: MeshBuffers,
  evalVertexCpu: EvalVertexCpu | undefined,
  uniforms: Record<string, number>,
  time: number,
): MeshBuffers {
  if (!evalVertexCpu) return buffers
  const { basePositions, baseNormals, vertexCount } = buffers
  const positions = new Float32Array(basePositions.length)
  const normals = new Float32Array(baseNormals.length)
  for (let i = 0; i < vertexCount; i++) {
    const bi = i * 3
    const pos: [number, number, number] = [
      basePositions[bi],
      basePositions[bi + 1],
      basePositions[bi + 2],
    ]
    const nrm: [number, number, number] = [
      baseNormals[bi],
      baseNormals[bi + 1],
      baseNormals[bi + 2],
    ]
    const uv: [number, number] = [pos[0] * 0.1 + 0.5, pos[2] * 0.1 + 0.5]
    const out = evalVertexCpu(uniforms, { position: pos, normal: nrm, uv, time })
    const displaced = out.displacedPosition ?? [
      pos[0] + (out.positionOffset?.[0] ?? 0),
      pos[1] + (out.positionOffset?.[1] ?? 0),
      pos[2] + (out.positionOffset?.[2] ?? 0),
    ]
  positions[bi] = displaced[0]
    positions[bi + 1] = displaced[1]
    positions[bi + 2] = displaced[2]
    const vn = out.vertexNormal ?? nrm
    normals[bi] = vn[0]
    normals[bi + 1] = vn[1]
    normals[bi + 2] = vn[2]
  }
  return { ...buffers, positions, normals }
}