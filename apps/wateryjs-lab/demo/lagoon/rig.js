// Camera paths of the R04 study, in metres, seconds and radians. Pure
// functions of time; pointer, wheel and keys are applied on top.
export const lagoonViews = Object.freeze({ reef: 'Sandbar', cross: 'Dive', up: 'Look up', meadow: 'Seagrass', coral: 'Reef garden', glide: 'Reef dive', garden: 'Coral garden' })
export const crossPeriod = 16
const TAU = 2 * Math.PI
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const wrap = (t, p) => t - Math.floor(t / p) * p

// Air → water → air. The height lingers at the waterline (zero slope),
// so the moving split line crosses the port slowly.
export function crossHeight(t) {
  const u = wrap(t, crossPeriod)
  const s = 1 - 2 * (ease(2.2, 6.4, u) - ease(9.6, 13.8, u))
  return s >= 0 ? .42 * s * s : -.95 * s * s
}

export function basePose(view, t, aspect = 16 / 9) {
  let pose
  if (view === 'meadow') {
    pose = {
      x: -.158 + .177 * Math.sin(.154*t), y: -.892 + .042 * Math.sin(.215*t), z: 1.778 + .12 * Math.cos(.167*t),
      yaw: -.163 + .063 * Math.sin(.127*t), pitch: -.283 + .04 * Math.sin(.22*t), fov: 57, wide: 61
    }
  } else if (view === 'coral') {
    pose = {
      x: .52+.096*Math.sin(.163*t), y: -1.023+.045*Math.sin(.215*t), z: 1.68+.1*Math.cos(.157*t),
      yaw: -.239+.062*Math.sin(.143*t), pitch: -.139+.047*Math.sin(.19*t), fov: 55, wide: 64
    }
  } else if (view === 'garden') {
    // Stay low enough to read the branching crowns against open water.
    pose = {
      x: -1.07+.119*Math.sin(.172*t), y: -1.285+.035*Math.sin(.207*t), z: 1.405+.08*Math.cos(.166*t),
      yaw: .085+.059*Math.sin(.161*t), pitch: -.301+.038*Math.sin(.197*t), fov: 51, wide: 66
    }
  } else if (view === 'glide') {
    // Slow to a zero vertical speed at the moving waterline.
    const a=TAU*wrap(t,26)/26, f=.5-.5*Math.cos(a)
    const y=3.03*(1-ease(.03,.54,f))-1.08*ease(.54,.91,f)
    pose = {
      x: 1.04-.62*f-.13*Math.sin(a), y, z: 1.79-.70*f+.092*Math.sin(a),
      yaw: -.2-.07*Math.sin(a), pitch: -.91+.74*ease(.03,.94,f), fov: 56, wide: 63
    }
  } else if (view === 'cross') {
    const w = TAU * wrap(t, crossPeriod) / crossPeriod, y = crossHeight(t)
    const pitch = y > 0 ? -.072 - .455 * Math.min(1, y / .42) : -.072 - .112 * Math.min(1, -y / .95)
    pose = { x: -.3 + .4 * Math.sin(w), y, z: 1.72 - .62 * (1 - Math.cos(w)), yaw: -.1 + .1 * Math.sin(w), pitch, fov: 54, wide: 64 }
  } else if (view === 'up') {
    pose = { x: .5 + .08 * Math.sin(.1 * t), y: -1.38 + .02 * Math.sin(.3 * t), z: -1.2, yaw: 2.7 + .04 * t, pitch: 1.14 + .03 * Math.sin(.2 * t), fov: 76, wide: 80 }
  } else {
    pose = {
      x: .05 * Math.sin(.21 * t), y: -1.05 + .025 * Math.sin(.37 * t + 1), z: .06 * Math.sin(.13 * t),
      yaw: -.04 + .035 * Math.sin(.11 * t), pitch: -.221 + .012 * Math.sin(.23 * t), fov: 54, wide: 62
    }
  }
  // Portrait: keep a usable horizontal angle and turn towards the bank.
  if (aspect < 1) {
    pose.fov = Math.min(94, Math.max(pose.fov, 2 * Math.atan(Math.tan(pose.wide * Math.PI / 360) / aspect) * 180 / Math.PI))
    if (view === 'reef') { pose.yaw += .14; pose.pitch -= .04 }
  }
  return pose
}

export function createRig({ height, stones = [] }) {
  const velocity = { x: 0, y: 0, z: 0 }, swim = { x: 0, z: 0 }
  let view = null
  const state = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 50 }
  function reset() {
    velocity.x = velocity.y = velocity.z = 0
    swim.x = swim.z = 0
  }
  // Keys move with a smoothed velocity that decays to rest in ~0.6 s.
  function apply(camera, next, t, dt, inputs, wall = 0) {
    if (next !== view) { view = next; reset() }
    const pose = basePose(view, t, camera.aspect)
    const keys = inputs.keys ?? new Set()
    const step = dt > 0 ? Math.min(dt, .1) : Math.min(Math.max(wall, 0), .1)
    const blend = 1 - Math.exp(-step / .16)
    const lift = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0)
    const ahead = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    const side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    const yaw = pose.yaw + (Number.isFinite(inputs.yaw) ? inputs.yaw : 0)
    const fx = Math.sin(yaw), fz = -Math.cos(yaw)
    velocity.y += (.7 * lift - velocity.y) * blend
    velocity.x += (.8 * (ahead * fx - side * fz) - velocity.x) * blend
    velocity.z += (.8 * (ahead * fz + side * fx) - velocity.z) * blend
    for (const k of ['x', 'y', 'z']) if (Math.abs(velocity[k]) < 1e-4) velocity[k] = 0
    swim.x = clamp(swim.x + velocity.x * step, -12, 12)
    swim.z = clamp(swim.z + velocity.z * step, -12, 12)
    const x = pose.x + swim.x, z = pose.z + swim.z
    let y = inputs.height != null && Number.isFinite(inputs.height) ? inputs.height : pose.y
    if (velocity.y) inputs.height = y = clamp(y + velocity.y * step, -6, 12)
    y = Math.max(y, height(x, z) + .14)
    for (const s of stones) {
      const dx = x - s.x, dz = z - s.z, r = s.radius + .14
      if (dx * dx + dz * dz < r * r) y = Math.max(y, s.y + Math.sqrt(r * r - dx * dx - dz * dz))
    }
    const pitch = clamp(pose.pitch + (Number.isFinite(inputs.pitch) ? inputs.pitch : 0), -1.48, 1.48)
    const zoom = Number.isFinite(inputs.zoom) && inputs.zoom > 0 ? inputs.zoom : 1
    const fov = clamp(pose.fov * zoom, 18, 105)
    camera.position.set(x, y, z)
    camera.lookAt(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z - Math.cos(yaw) * Math.cos(pitch))
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    Object.assign(state, { x, y, z, yaw, pitch, fov })
    return !!(velocity.x || velocity.y || velocity.z || lift || ahead || side)
  }
  return { apply, reset, rewind: reset, state }
}
