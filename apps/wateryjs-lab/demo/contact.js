import {
  DoubleSide, Mesh, MeshStandardMaterial, Quaternion, Shape, ShapeGeometry, SphereGeometry, Vector3
} from 'three'

// Contact study for the creek. Two matte proxies set down into the water,
// the larger one holds still in the current, wades upstream and lifts out;
// the smaller one crosses its wake from the side. A neutral leaf drifts with the queried current. Every input is
// a pure function of time; a rewind or a gap replays fixed 1/60 s ticks
// from calm water, so any frame is reproducible in any call order.
export const contactPeriod = 12
const rate = 60

// [t, x, z, centre height] keys. Heights above the radius are in the air.
const routes = [
  { id: 'hull', radius: .1, keys: [
    [0, .48, -.5, .25], [.55, .42, -.63, .12], [1.1, .34, -.78, .035], [1.9, .24, -.94, .03],
    [2.3, .21, -1.0, .03], [3.5, .22, -1.01, .03], [4.4, .38, -1.36, .03], [5.3, .5, -1.84, .03],
    [6.2, .55, -2.26, .05], [7, .58, -2.5, .27]] },
  { id: 'cross', radius: .058, keys: [
    [2.8, 1.34, -.74, .2], [3.25, 1.16, -.83, .02], [4.4, .74, -.97, .015], [5.3, .3, -1.1, .015],
    [5.8, .14, -1.15, .16]] }
]

function hermite(keys, t, out) {
  if (t <= keys[0][0]) return out.set(keys[0][1], keys[0][3], keys[0][2])
  const n = keys.length - 1
  if (t >= keys[n][0]) return out.set(keys[n][1], keys[n][3], keys[n][2])
  let i = 0
  while (keys[i + 1][0] < t) i++
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], s = (t - a[0]) / h
  const tangent = (j, c) => {
    const p = keys[Math.max(0, j - 1)], q = keys[Math.min(n, j + 1)]
    return (q[c] - p[c]) / (q[0] - p[0]) * h
  }
  const h00 = 2 * s ** 3 - 3 * s * s + 1, h10 = s ** 3 - 2 * s * s + s, h01 = -2 * s ** 3 + 3 * s * s, h11 = s ** 3 - s * s
  const value = c => h00 * a[c] + h10 * tangent(i, c) + h01 * b[c] + h11 * tangent(i + 1, c)
  return out.set(value(1), value(3), value(2))
}

function leafGeometry() {
  const s = new Shape()
  s.moveTo(-.046, 0)
  s.bezierCurveTo(-.026, .027, .02, .026, .05, 0)
  s.bezierCurveTo(.02, -.025, -.026, -.026, -.046, 0)
  return new ShapeGeometry(s, 10).rotateX(-Math.PI / 2)
}

export function contactStudy(scene, water, { spray, renderer } = {}) {
  const grey = new MeshStandardMaterial({ color: 0x8b8a86, roughness: .93, metalness: 0 })
  const bodies = routes.map(route => {
    const mesh = new Mesh(new SphereGeometry(route.radius, 48, 32), grey)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.visible = false
    scene.add(mesh)
    return { ...route, mesh, at: new Vector3(), live: false }
  })
  const leaf = new Mesh(leafGeometry(), new MeshStandardMaterial({ color: 0x6b5a3e, roughness: .86, side: DoubleSide }))
  leaf.castShadow = leaf.receiveShadow = true
  scene.add(leaf)
  const sun = scene.children.find(o => o.isDirectionalLight)
  const q = {}, east = {}, west = {}, north = {}, south = {}, up = new Vector3(0, 1, 0), normal = new Vector3()
  const tilt = new Quaternion(), turn = new Quaternion()
  const start = { x: .33, z: -2.3, yaw: .6 }
  const state = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, spin: 0, y: 0, nx: 0, ny: 1, nz: 0 }
  let tick, splashed = false

  function inputs(t) {
    for (const b of bodies) {
      const end = b.keys[b.keys.length - 1][0]
      hermite(b.keys, t, b.at)
      const r = b.radius, depth = Math.max(0, r - b.at.y)
      const live = t >= b.keys[0][0] && t < end && depth > .002
      if (live) water.contact(b.id, { x: b.at.x, z: b.at.z, radius: Math.sqrt(Math.max(r * r - b.at.y * b.at.y, (.2 * r) ** 2)), depth }, t)
      else if (b.live) water.contact(b.id, null, t)
      b.live = live
      b.mesh.visible = t >= b.keys[0][0] && t < end + .4
      b.mesh.position.copy(b.at)
      if (t >= end) b.mesh.position.y = b.keys[b.keys.length - 1][3] + (t - end) * .8
    }
  }
  function reset() {
    water.clear()
    for (const b of bodies) b.live = false
    Object.assign(state, { x: start.x, z: start.z, vx: 0, vz: 0, yaw: start.yaw, spin: 0, y: water.heightAt(start.x, start.z, 0), nx: 0, ny: 1, nz: 0 })
    splashed = false
    tick = -1
  }
  // Leaf: first-order drag toward the local current, rigid rotation with
  // half the local vorticity, filtered height and tilt.
  function drift(t) {
    const dt = 1 / rate, e = .03
    water.query(state.x, state.z, q, t)
    const ux = q.vx, uz = q.vz
    water.sample(state.x + e, state.z, east, t); water.sample(state.x - e, state.z, west, t)
    water.sample(state.x, state.z + e, south, t); water.sample(state.x, state.z - e, north, t)
    const curl = ((east.z - west.z) - (south.x - north.x)) / (2 * e)
    const k = 1 - Math.exp(-dt / .28)
    state.vx += (ux - state.vx) * k
    state.vz += (uz - state.vz) * k
    let x = state.x + state.vx * dt, z = state.z + state.vz * dt
    for (const b of bodies) {
      if (!b.live) continue
      const dx = x - b.at.x, dz = z - b.at.z, d = Math.hypot(dx, dz), keep = b.radius + .028
      if (d < keep && d > 1e-5) { x = b.at.x + dx / d * keep; z = b.at.z + dz / d * keep }
    }
    water.query(x, z, east, t)
    if (east.wet && east.depth !== 0) { state.x = x; state.z = z } else { state.vx *= .3; state.vz *= .3 }
    state.spin += (.5 * curl - state.spin) * (1 - Math.exp(-dt / .35))
    state.yaw += state.spin * dt
    const f = 1 - Math.exp(-dt / .1)
    state.y += (q.surface - state.y) * f
    state.nx += (q.nx - state.nx) * f; state.ny += (q.ny - state.ny) * f; state.nz += (q.nz - state.nz) * f
  }
  function step(t) {
    inputs(t)
    drift(t)
    if (!splashed && t >= 3.25 && spray) { spray.impact(1.16, 0, -.83, 3.25, .55); splashed = true }
  }
  return {
    bodies, leaf,
    update(seconds) {
      const t = ((seconds % contactPeriod) + contactPeriod) % contactPeriod
      const now = Math.floor(t * rate + 1e-6)
      if (tick === undefined || now < tick) reset()
      // Replay every missing tick so the history never depends on frame rate.
      for (let k = tick + 1; k < now; k++) {
        step(k / rate)
        water.advance(k / rate)
      }
      if (now > tick) step(now / rate)
      inputs(t)
      tick = now
      leaf.position.set(state.x, state.y + .0025, state.z)
      normal.set(state.nx, state.ny, state.nz).normalize()
      tilt.setFromUnitVectors(up, normal)
      turn.setFromAxisAngle(up, state.yaw)
      leaf.quaternion.multiplyQuaternions(tilt, turn)
      if (sun && bodies.some(b => b.mesh.visible) && renderer) {
        renderer.shadowMap.needsUpdate = true
        sun.shadow.needsUpdate = true
      }
      return t
    },
    proof() {
      const c = water.stats.contact
      return { study: 'contact', value: +(c.flux * 1000).toFixed(4), unit: 'L/s displaced by contact hulls (water frame)',
        sources: c.sources, mode: c.mode, field: !!c.field?.running, jumps: c.jumps,
        leaf: { x: +state.x.toFixed(4), z: +state.z.toFixed(4), spin: +state.spin.toFixed(4) } }
    },
    dispose() {
      for (const b of bodies) { b.mesh.removeFromParent(); b.mesh.geometry.dispose() }
      grey.dispose()
      leaf.removeFromParent(); leaf.geometry.dispose(); leaf.material.dispose()
      water.clear()
    }
  }
}
