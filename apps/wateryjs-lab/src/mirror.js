import {
  HalfFloatType, LinearFilter, LinearMipmapLinearFilter, PerspectiveCamera, Plane, RenderTarget,
  Vector3, Vector4, WebGPUCoordinateSystem
} from 'three'

// A reflected camera with a right-handed frame: flip world Y, then local
// up. The reflected image is sampled at (u,1-v), including lens shift.
// Replace the near plane in clip space. The far corner stays fixed under
// all three depth conventions (GL, zero-to-one and reversed zero-to-one).
export function mirrorCamera(camera, level, out = new PerspectiveCamera()) {
  out.copy(camera, false)
  // Camera.copy in r185 omits this flag. Avoid rebuilding our oblique matrix.
  out._reversedDepth = camera.reversedDepth
  out.matrixAutoUpdate = false
  out.matrixWorldAutoUpdate = true
  const m = out.matrix.copy(camera.matrixWorld).elements
  for (const i of [1,4,6,9]) m[i] = -m[i]
  m[13] = 2*level - m[13]
  out.matrix.decompose(out.position,out.quaternion,out.scale)
  out.updateMatrixWorld(true)
  const plane = new Plane(new Vector3(0,1,0), -level + 0.001).applyMatrix4(out.matrixWorldInverse)
  const clip = new Vector4(...plane.normal, plane.constant)
  const reverse = camera.reversedDepth
  const zero = reverse || camera.coordinateSystem === WebGPUCoordinateSystem
  const p = out.projectionMatrix.elements
  p[9] = -p[9]
  const corner = new Vector4(Math.sign(clip.x),Math.sign(clip.y),reverse ? 0 : 1,1)
    .applyMatrix4(out.projectionMatrixInverse.copy(out.projectionMatrix).invert())
  const span = clip.dot(corner)
  if (span <= 1e-6) return null
  clip.multiplyScalar((reverse ? -1 : zero ? 1 : 2)/span)
  p[2] = clip.x
  p[6] = clip.y
  p[10] = clip.z + (reverse ? -1 : zero ? 0 : 1)
  p[14] = clip.w
  out.projectionMatrixInverse.copy(out.projectionMatrix).invert()
  return out
}

// Optional host-side capture. Does not own the scene, change its layers,
// install callbacks or require an extra global clock.
export function createWaterMirror(renderer, { type = HalfFloatType, filtered = true } = {}) {
  const target = new RenderTarget(1,1,{type,minFilter:filtered?LinearMipmapLinearFilter:LinearFilter,
    magFilter:LinearFilter,generateMipmaps:filtered})
  target.texture.name = 'WateryJS reflected shore'
  const virtual = new PerspectiveCamera()
  let disposed = false
  return {
    capture(scene,camera,level,width,height) {
      if (disposed) throw new Error('Mirror disposed')
      if (!camera?.isPerspectiveCamera || ![height,width].every(n=>Number.isInteger(n) && n>0) ||
          !Number.isFinite(level)) throw new TypeError('Expected a perspective camera, level and positive dimensions')
      if (camera.matrixWorld.elements[13] <= level || !mirrorCamera(camera,level,virtual)) return null
      target.setSize(width,height)
      const previous = renderer.getRenderTarget()
      const face = renderer.getActiveCubeFace?.() ?? 0, mip = renderer.getActiveMipmapLevel?.() ?? 0
      const clear = renderer.autoClear
      try {
        renderer.autoClear = true
        renderer.setRenderTarget(target)
        renderer.render(scene,virtual)
        return target.texture
      } finally {
        renderer.setRenderTarget(previous,face,mip)
        renderer.autoClear = clear
      }
    },
    get texture() { return target.texture },
    dispose() { if (!disposed) target.dispose(); disposed = true }
  }
}
