// Camera rig for the skiff: a heading and focus smoothed on the simulation
// ticks (so a frame time always gives the same shot), four framings and
// additive pointer orbit / wheel zoom from the host.
export const shots = {
  chase: { back: 7.38, side: .16, up: 2.45, ahead: 2.55, lookY: -0.26 },
  high: { back: 5.85, side: 1.25, up: 6.75, ahead: 2.2, lookY: 0 },
  top: { back: 4.3, side: 2.3, up: 9.75, ahead: 0.52, lookY: 0 },
  stern: { back: 5.95, side: -1.25, up: 4.15, ahead: -0.4, lookY: -0.15 }
}

export function createRig({ ground }) {
  const s = { heading: 0, rate: 0, x: 0, z: 0, slow: 0 }
  function reset(craft) {
    const c = craft.state
    Object.assign(s, { heading: c.heading, rate: 0, x: c.x, z: c.z, slow: c.heading })
  }
  function tick(dt, craft) {
    const c = craft.state
    // Critically damped follow of the heading (ω = 2.4 rad/s), first-order focus.
    let e = c.heading - s.heading
    e = Math.atan2(Math.sin(e), Math.cos(e))
    const w = 2.4
    s.rate += (w * w * e - 2 * w * s.rate) * dt
    s.heading += s.rate * dt
    let e2 = c.heading - s.slow
    e2 = Math.atan2(Math.sin(e2), Math.cos(e2))
    s.slow += e2 * (1 - Math.exp(-dt / 2.6))
    const k = 1 - Math.exp(-dt / 0.18)
    s.x += (c.x - s.x) * k
    s.z += (c.z - s.z) * k
  }
  tick.reset = reset
  /** Place the camera for a framing; inputs {yaw, pitch, zoom} are additive. `at` is the displayed anchor. */
  function place(camera, view, inputs, aspect, at = s) {
    const v = shots[view] ?? shots.chase
    const h = view === 'high' ? at.slow : at.heading
    const fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h)
    const tx = at.x + fx * v.ahead, tz = at.z + fz * v.ahead, ty = v.lookY
    const ex = at.x - fx * v.back + rx * v.side, ez = at.z - fz * v.back + rz * v.side
    let dx = ex - tx, dy = v.up - ty, dz = ez - tz
    let rad = Math.hypot(dx, dy, dz)
    let az = Math.atan2(dx, dz), el = Math.asin(dy / rad)
    az += inputs?.yaw ?? 0
    el = Math.min(1.5, Math.max(0.03, el + (inputs?.pitch ?? 0)))
    const portrait = aspect < 1 ? 1 + 0.95 * (1 - aspect) : 1
    rad *= Math.min(2.7, Math.max(0.42, inputs?.zoom ?? 1)) * portrait
    dx = rad * Math.cos(el) * Math.sin(az); dy = rad * Math.sin(el); dz = rad * Math.cos(el) * Math.cos(az)
    let x = tx + dx, y = ty + dy, z = tz + dz
    y = Math.max(y, ground(x, z) + 0.9, 0.5)
    camera.position.set(x, y, z)
    camera.up.set(0, 1, 0)
    camera.lookAt(tx, ty, tz)
    camera.updateMatrixWorld()
  }
  return { state: s, tick, reset, place }
}
