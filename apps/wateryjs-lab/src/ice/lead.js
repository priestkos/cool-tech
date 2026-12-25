import * as THREE from 'three'

const MIN_SEGMENTS = 32
const MAX_SEGMENTS = 384
const LINEAR_WEIGHT = 0.035
const CUBIC_WEIGHT = 0.008
const MAX_GPU_DISPLACEMENT = 0.012

/**
 * Maps a normalized coordinate u in [-1, 1] to [-extent, extent].
 * C2-smooth, odd, and strictly monotonic: dense near the origin (5-8 mm pitch
 * within |x|,|z| < 0.30 m at defaults) and smoothly coarsening toward extent.
 */
function warpAxis(u, extent, focus) {
  const s = Math.sign(u)
  const t = Math.abs(u)
  const tail = t > focus ? (t - focus) / (1 - focus) : 0
  const tailWeight = 1 - LINEAR_WEIGHT - CUBIC_WEIGHT
  const g = LINEAR_WEIGHT * t + CUBIC_WEIGHT * t * t * t + tailWeight * tail * tail * tail
  return s * extent * g
}

/**
 * Creates a non-uniform Y-up water surface grid for an ice lead.
 *
 * @param {object} [options]
 * @param {number} [options.segments=192] Even integer in [32, 384].
 * @param {number} [options.extent=19] Half-width in metres (1e-5 to 1e6).
 * @param {number} [options.focus=0.43] Normalized transition point in (0, 1).
 * @returns {THREE.BufferGeometry}
 */
export function createIceLeadGeometry({ segments = 192, extent = 19, focus = 0.43 } = {}) {
  if (!Number.isInteger(segments) || segments < MIN_SEGMENTS || segments > MAX_SEGMENTS || segments % 2 !== 0) {
    throw new RangeError(`segments must be an even integer in [${MIN_SEGMENTS}, ${MAX_SEGMENTS}], got ${segments}`)
  }
  if (!Number.isFinite(extent) || extent < 1e-5 || extent > 1e6) {
    throw new RangeError(`extent must be between 1e-5 and 1e6 metres, got ${extent}`)
  }
  if (typeof focus !== 'number' || !Number.isFinite(focus) || focus <= 0 || focus >= 1) {
    throw new RangeError(`focus must be a finite number in (0, 1), got ${focus}`)
  }

  // PlaneGeometry selects Uint16 vs Uint32 index automatically based on vertex count.
  const geometry = new THREE.PlaneGeometry(2, 2, segments, segments)
  const { position, normal, uv } = geometry.attributes
  const axis = Float64Array.from({ length: segments + 1 }, (_, i) => warpAxis(2 * i / segments - 1, extent, focus))
  for (let j = 0, k = 0; j <= segments; ++j) for (let i = 0; i <= segments; ++i, ++k) {
    position.setXYZ(k, axis[i], 0, axis[j])
    normal.setXYZ(k, 0, 1, 0)
    uv.setXY(k, .5 + axis[i] / (2 * extent), .5 - axis[j] / (2 * extent))
  }

  // Pad vertical bounds so frustum culling accounts for GPU height displacement.
  geometry.boundingBox = new THREE.Box3(
    new THREE.Vector3(-extent, -MAX_GPU_DISPLACEMENT, -extent),
    new THREE.Vector3(extent, MAX_GPU_DISPLACEMENT, extent),
  )
  geometry.boundingSphere = new THREE.Sphere()
  geometry.boundingBox.getBoundingSphere(geometry.boundingSphere)

  return geometry
}
