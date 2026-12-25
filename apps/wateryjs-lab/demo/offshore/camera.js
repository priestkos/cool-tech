// Camera rigs that follow the ship's filtered pose, not the wave rhythm.
// A critically damped anchor (heave 6 s, heading 9 s) is advanced in the
// fixed simulation tick; roll and pitch are ignored. Pointer yaw/pitch (rad)
// and wheel zoom from the host are added to the preset orbit.
import * as T from 'three'

export const views = {
  // Broadside from slightly forward of the beam, bow near the left edge,
  // plenty of sea in front.
  beam: { target: [.44, 3.46, 0], azimuth: -2.045, elevation: .221, fit: 1.46, fov: 34, bias: .023, portraitFov: 46, portraitFit: 1.16, portraitShift: 0 },
  // Close to the weather flank at the bow: pile-up, bow wave and spray.
  bow: { target: [12.8, 2.45, -3.8], azimuth: -.86, elevation: .156, distance: 19.8, fov: 50, bias: .06 },
  // Dead ahead and low: the water piles up at the stem and parts.
  ahead: { target: [15, 3, 0], azimuth: .05, distance: 25, height: 2.2, fov: 40, bias: .03, portraitFov: 58 },
  // Just above the waves abeam: crests occlude the hull.
  water: { target: [0.5, 2.8, 0], azimuth: -1.89, distance: 39, height: 2.14, fov: 41, bias: -.012 }
}

export function createCameraRig({ length }) {
  const anchor = { x: 0, y: 0, z: 0, vy: 0, yaw: 0, vyaw: 0, ready: false }
  const target = new T.Vector3(), pos = new T.Vector3(), tmp = new T.Vector3()
  const yAxis = new T.Vector3(0, 1, 0)

  // Advance the filtered anchor toward the hull state (fixed tick).
  function follow(dt, hull) {
    const c = hull.point(hull.centre[0], 0, 0, [0, 0, 0])
    const yaw = hull.state.yaw
    if (!anchor.ready) {
      Object.assign(anchor, { x: c[0], y: c[1], z: c[2], vy: 0, yaw, vyaw: 0, ready: true })
      return
    }
    const wy = 2 * Math.PI / 6, wh = 2 * Math.PI / 9
    anchor.vy += (wy * wy * (c[1] * 0.55 - anchor.y) - 2 * wy * anchor.vy) * dt
    anchor.y += anchor.vy * dt
    let e = yaw - anchor.yaw
    e = Math.atan2(Math.sin(e), Math.cos(e))
    anchor.vyaw += (wh * wh * e - 2 * wh * anchor.vyaw) * dt
    anchor.yaw += anchor.vyaw * dt
    anchor.x = c[0]; anchor.z = c[2]
  }
  function reset() { anchor.ready = false }

  // Body-frame vector to world using the filtered heading.
  function toWorld(v, out, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw)
    out.set(c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2])
    return out
  }

  /**
   * Place the camera. `surface(x,z)` gives the rendered water height so a
   * low camera stays above the crests. `ahead` is the time since the last tick.
   */
  function apply(camera, name, inputs, surface, ahead = 0) {
    const yaw = anchor.yaw + anchor.vyaw*ahead
    const v = views[name] || views.beam
    const portrait = camera.aspect < 0.95
    const fov = portrait && v.portraitFov ? v.portraitFov : v.fov
    camera.fov = fov
    const tv = [...v.target]
    if (portrait && v.portraitShift) tv[0] += v.portraitShift
    toWorld(tv, target, yaw).add(tmp.set(anchor.x, anchor.y + anchor.vy*ahead, anchor.z))
    let distance = v.distance
    if (!distance) {
      // Fit the hull length into the horizontal field of view.
      const half = Math.atan(Math.tan(fov * Math.PI / 360) * camera.aspect)
      const fit = portrait ? v.portraitFit : v.fit
      distance = length * 0.5 * fit / Math.tan(half * 0.96) * Math.abs(Math.sin(v.azimuth)) + length * 0.5 * Math.abs(Math.cos(v.azimuth)) * 0.6
    }
    distance *= inputs.zoom
    const az = v.azimuth - inputs.yaw
    let el = v.elevation ?? 0
    if (v.height != null) el = Math.asin(T.MathUtils.clamp((v.height - target.y) / distance, -0.6, 0.6))
    el = T.MathUtils.clamp(el + inputs.pitch, -0.2, 1.35)
    const dir = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)]
    toWorld(dir, pos, yaw).multiplyScalar(distance).add(target)
    // Keep a margin above the rendered surface below the lens.
    const floor = surface(pos.x, pos.z) + 0.7
    if (pos.y < floor + 1.4) pos.y = floor + .22 * Math.log1p(Math.exp((pos.y-floor)/.22))
    camera.position.copy(pos)
    camera.up.copy(yAxis)
    camera.lookAt(target)
    // Composition bias: tilt down so the ship sits above the centre.
    camera.rotateX(-(v.bias ?? 0))
    camera.near = 0.3
    camera.far = 6000
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return camera
  }
  return { anchor, follow, apply, reset }
}
