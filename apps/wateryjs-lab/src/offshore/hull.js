// Rigid hull in a sea: plan form, buoyancy columns, heave/pitch/roll dynamics
// and waterline contact. Renderer independent. Metres, seconds, kilograms.
//
// Body frame: +X bow, +Y up, +Z starboard, origin at the design waterline
// amidships. The plan form is shared by the visual hull, the buoyancy
// columns, the contact ring and the shader mask that removes water inside.
import { clamp } from './random.js'

export const seaDensity = 1025

/** Waterline plan: parallel body, a fine entrance and a rounded transom. */
export function hullPlan({ length = 38, beam = 10.4, entrance = 0.36, fullness = 2.1, stern = 2.2 } = {}) {
  if (!(Number.isFinite(length) && Number.isFinite(beam) && Number.isFinite(entrance) &&
    Number.isFinite(fullness) && Number.isFinite(stern) &&
    length > 2 && beam > 0.5 && entrance > 0.05 && entrance < 0.9 && fullness > 1 && stern >= 0))
    throw new RangeError('Invalid hull plan')
  const half = length / 2, startX = half - entrance * length
  // Half-breadth at the waterline. Identical formula in the shader mask.
  function halfBreadth(x) {
    if (x < -half || x > half) return 0
    const u = clamp((x - startX) / (half - startX), 0, 1)
    let b = beam / 2 * Math.sqrt(Math.max(0, 1 - u ** fullness))
    const v = clamp((x + half) / Math.max(1e-6, stern), 0, 1)
    b *= 0.86 + 0.14 * Math.sqrt(v)
    return b
  }
  // Outward unit normal of the plan at (x, side * halfBreadth(x)).
  function normal(x, side, out = [0, 0]) {
    const e = 0.02
    const db = (halfBreadth(Math.min(half, x + e)) - halfBreadth(Math.max(-half, x - e))) / (2 * e)
    const l = Math.hypot(db, 1)
    out[0] = -db / l; out[1] = side / l
    return out
  }
  // Closed waterline ring: port side bow to stern, transom, starboard back.
  function ring(count = 48) {
    const points = []
    const side = Math.max(4, Math.round(count * 0.42)), transom = Math.max(2, count - 2 * side)
    // Sample by arc length. Equal X steps undersample the tight turn at the
    // stem, leaving a gap between the last port and starboard contacts.
    const subdivisions = 512
    const arc = new Float64Array(subdivisions+1)
    const xAt = i => half*Math.cos(i*Math.PI/subdivisions)
    let prevX = half, prevZ = 0
    for (let i=1;i<=subdivisions;i++) {
      const x=xAt(i), z=halfBreadth(x)
      arc[i]=arc[i-1]+Math.hypot(x-prevX,z-prevZ)
      prevX=x; prevZ=z
    }
    const ds = arc[subdivisions]/side
    function xs(i) {
      const s = i*ds
      let a=0, b=subdivisions
      while (b-a>1) {
        const mid=(b+a)>>1
        if (arc[mid]<s) a=mid
        else b=mid
      }
      return xAt(a+(s-arc[a])/(arc[b]-arc[a]))
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < side; i++) {
        const x = xs(i + 0.5), b = halfBreadth(x), n = normal(x, s)
        points.push({ x, z: s * b, nx: n[0], nz: n[1], ds, side: s, bow: clamp((x - startX) / (half - startX), 0, 1) })
      }
    }
    const bt = halfBreadth(-half + 1e-4)
    for (let i = 0; i < transom; i++) {
      const z = -bt + (i + 0.5) / transom * 2 * bt
      points.push({ x: -half, z, nx: -1, nz: 0, ds: 2 * bt / transom, side: 0, bow: 0 })
    }
    return points
  }
  return { length, beam, entrance, fullness, stern, half, startX, halfBreadth, normal, ring }
}

const v3 = () => new Float64Array(3)

const MAX_COLUMNS_AXIS = 256
const MAX_COLUMNS_TOTAL = 4096

/**
 * Heave, pitch and roll of a hull sampled on vertical buoyancy columns.
 * Horizontal position and heading are held by a dynamic positioning law.
 * `rollDrag` is the dimensionless quadratic roll damping coefficient (rad^-1,
 * bilge-keel / eddy drag normalized by roll inertia at full immersion; 0 disables).
 */
export function createHullDynamics({
  sea, plan, keel, deck, columns = [12, 4], kg = 4.1, gyration = [0.37, 0.26],
  added = { heave: 0.85, roll: 0.22, pitch: 0.9 }, damping = 7.5, rollDamping = 0.03,
  rollDrag = 0.8, heading = 0, position = [0, 0], density = seaDensity, smithDepth = 1.3
}) {
  if (!sea?.sample || !sea?.attenuation || !plan?.halfBreadth || typeof keel !== 'function' || typeof deck !== 'function')
    throw new TypeError('Expected sea, plan, keel(x) and deck(x)')
  if (!Array.isArray(columns) || columns.length < 2) throw new RangeError('Invalid hull columns')
  const [nx, nz] = columns
  if (!(Number.isInteger(nx) && Number.isInteger(nz) && nx >= 1 && nz >= 1 &&
    nx <= MAX_COLUMNS_AXIS && nz <= MAX_COLUMNS_AXIS && nx * nz <= MAX_COLUMNS_TOTAL))
    throw new RangeError('Invalid hull columns')
  if (!(Number.isFinite(plan.length) && plan.length > 0 && Number.isFinite(plan.beam) && plan.beam > 0 &&
    Number.isFinite(plan.half) && plan.half > 0))
    throw new RangeError('Invalid hull plan')
  if (!(Number.isFinite(kg) && kg >= 0 && Number.isFinite(density) && density > 0 &&
    Number.isFinite(damping) && damping >= 0 && Number.isFinite(rollDamping) && rollDamping >= 0 &&
    Number.isFinite(rollDrag) && rollDrag >= 0 && Number.isFinite(heading) &&
    Number.isFinite(smithDepth) && smithDepth >= 0))
    throw new RangeError('Invalid hull parameters')
  if (!Array.isArray(gyration) || gyration.length < 2 ||
    !(Number.isFinite(gyration[0]) && gyration[0] > 0 && Number.isFinite(gyration[1]) && gyration[1] > 0))
    throw new RangeError('Invalid hull gyration')
  if (!added || !(Number.isFinite(added.heave) && added.heave >= 0 &&
    Number.isFinite(added.roll) && added.roll >= 0 && Number.isFinite(added.pitch) && added.pitch >= 0))
    throw new RangeError('Invalid hull added mass')
  if (!Array.isArray(position) || position.length < 2 ||
    !(Number.isFinite(position[0]) && Number.isFinite(position[1])))
    throw new RangeError('Invalid hull position')

  const cols = []
  const dx = plan.length / nx
  let volume = 0, mx = 0, rollDragNorm = 0, totalArea = 0
  for (let i = 0; i < nx; i++) {
    const x = -plan.half + (i + 0.5) * dx
    const b = plan.halfBreadth(x), w = 2 * b / nz
    const yk = keel(x), yd = deck(x)
    if (!(Number.isFinite(b) && b >= 0 && Number.isFinite(yk) && Number.isFinite(yd) && yk < 0 && yd > yk))
      throw new RangeError('Invalid hull section')
    for (let j = 0; j < nz; j++) {
      const z = -b + (j + 0.5) * w
      const area = dx * w
      // Radiation damping acts mostly near the centre plane: heave and pitch
      // radiate strongly, roll of a wall-sided hull only weakly.
      const radiate = Math.exp(-5 * (z / (plan.beam / 2)) ** 2)
      // Bilge-keel / eddy quadratic roll drag scales with area * |z|^3 along the hull.
      const bilgeWeight = area * Math.abs(z) ** 3
      cols.push({ x, z, area, keel: yk, height: yd - yk, radiate, bilgeWeight, wet: 0, force: 0 })
      volume += area * -yk
      mx += area * -yk * x
      rollDragNorm += bilgeWeight
      totalArea += area
    }
  }
  if (!(Number.isFinite(volume) && volume > 0)) throw new RangeError('Invalid hull volume')
  const mass = density * volume
  const draft = -Math.min(...cols.map(c => c.keel))
  const centre = [mx / volume, -draft + kg, 0]
  const inertia = {
    heave: mass * (1 + added.heave),
    roll: mass * (gyration[0] * plan.beam) ** 2 * (1 + added.roll),
    pitch: mass * (gyration[1] * plan.length) ** 2 * (1 + added.pitch)
  }
  const weights = sea.attenuation(smithDepth)
  const sampleOptions = { weights, iterations: 2, channels:'heave' }
  const state = { y: 0, vy: 0, roll: 0, vroll: 0, pitch: 0, vpitch: 0, yaw: heading, vyaw: 0, target: heading }
  const initial = { ...state }
  const R = new Float64Array(9)
  const water = {}
  let time = 0

  function rotation(out = R) {
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw)
    const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch)
    const cr = Math.cos(state.roll), sr = Math.sin(state.roll)
    // R = Ry(yaw) * Rz(pitch) * Rx(roll), row-major.
    const a00 = cp, a01 = -sp * cr, a02 = sp * sr
    const a10 = sp, a11 = cp * cr, a12 = -cp * sr
    const a20 = 0, a21 = sr, a22 = cr
    out[0] = cy * a00 + sy * a20; out[1] = cy * a01 + sy * a21; out[2] = cy * a02 + sy * a22
    out[3] = a10; out[4] = a11; out[5] = a12
    out[6] = -sy * a00 + cy * a20; out[7] = -sy * a01 + cy * a21; out[8] = -sy * a02 + cy * a22
    return out
  }
  // World position of a body point.
  function point(x, y, z, out = v3()) {
    const rx = x - centre[0], ry = y - centre[1], rz = z - centre[2]
    out[0] = position[0] + centre[0] + R[0] * rx + R[1] * ry + R[2] * rz
    out[1] = state.y + centre[1] + R[3] * rx + R[4] * ry + R[5] * rz
    out[2] = position[1] + centre[2] + R[6] * rx + R[7] * ry + R[8] * rz
    return out
  }
  // Velocity of a body point (heave plus rotation about the centre of gravity).
  const omega = v3()
  function velocity(x, y, z, out = v3()) {
    // Body rates mapped to world axes (small-angle composition is sufficient).
    const ax = R[0], ay = R[3], az = R[6], cx = R[2], cy = R[5], cz = R[8]
    omega[0] = ax * state.vroll + cx * state.vpitch
    omega[1] = ay * state.vroll + cy * state.vpitch + state.vyaw
    omega[2] = az * state.vroll + cz * state.vpitch
    const rx = x - centre[0], ry = y - centre[1], rz = z - centre[2]
    const wx = R[0] * rx + R[1] * ry + R[2] * rz, wy = R[3] * rx + R[4] * ry + R[5] * rz, wz = R[6] * rx + R[7] * ry + R[8] * rz
    out[0] = omega[1] * wz - omega[2] * wy
    out[1] = omega[2] * wx - omega[0] * wz + state.vy
    out[2] = omega[0] * wy - omega[1] * wx
    return out
  }

  const pb = v3(), pv = v3()
  let lastForce = 0
  function step(dt, endTime = time + dt) {
    if (!(dt > 0 && dt < 0.2) || !Number.isFinite(endTime)) throw new RangeError('Invalid hull step')
    rotation()
    const upx = R[1], upy = R[4], upz = R[7]
    let fy = 0, tx = 0, ty = 0, tz = 0, wetBilge = 0, wetArea = 0
    const gx = position[0] + centre[0], gy = state.y + centre[1], gz = position[1] + centre[2]
    for (const c of cols) {
      point(c.x, c.keel, c.z, pb)
      const reach = -c.keel
      sea.sample(pb[0] + upx * reach, pb[2] + upz * reach, time, water, sampleOptions)
      const s = clamp((water.y - pb[1]) / Math.max(0.2, upy), 0, c.height)
      const wet = clamp(s / 0.35, 0, 1)
      wetBilge += c.bilgeWeight * wet
      wetArea += c.area * wet
      velocity(c.x, c.keel + s * 0.5, c.z, pv)
      // Hydrostatic + Froude-Krylov buoyancy and linear radiation damping.
      const f = density * 9.81 * c.area * s - density * c.area * c.radiate * damping * (pv[1] - water.vy) * wet
      c.wet = s; c.force = f
      const px = pb[0] + upx * s * 0.5 - gx, py = pb[1] + upy * s * 0.5 - gy, pz = pb[2] + upz * s * 0.5 - gz
      fy += f
      // r x (0, f, 0)
      tx += -pz * f; tz += px * f
      ty += 0
    }
    lastForce = fy
    // Project the world torque on the body roll (local X) and pitch (local Z) axes.
    const rollTorque = R[0] * tx + R[3] * ty + R[6] * tz
    const pitchTorque = R[2] * tx + R[5] * ty + R[8] * tz
    const ay = (fy - mass * 9.81) / inertia.heave
    // Quadratic bilge-keel roll drag: strictly dissipative (-rollDrag * I * w * |vroll| * vroll).
    const bilgeSubmersion = rollDragNorm > 0 ? wetBilge / rollDragNorm : (totalArea > 0 ? wetArea / totalArea : 0)
    const ar = (rollTorque - rollDamping * 2 * Math.sqrt(inertia.roll * mass * 9.81) * state.vroll) / inertia.roll
    const ap = pitchTorque / inertia.pitch
    // Dynamic positioning holds the heading with a 24 s critically damped law.
    const wn = 2 * Math.PI / 24
    let e = state.yaw - state.target
    e = Math.atan2(Math.sin(e), Math.cos(e))
    const aw = -wn * wn * e - 2 * wn * state.vyaw
    // Semi-implicit Euler: velocities first, then positions.
    state.vy += ay * dt; state.vroll += ar * dt; state.vpitch += ap * dt; state.vyaw += aw * dt
    // Integrate pure quadratic resistance exactly after the impulse.
    // Even a large rate must never reverse its sign through drag alone.
    state.vroll /= 1 + rollDrag * bilgeSubmersion * Math.abs(state.vroll) * dt
    state.y += state.vy * dt; state.roll += state.vroll * dt; state.pitch += state.vpitch * dt; state.yaw += state.vyaw * dt
    time = endTime
    rotation()
  }

  function reset(t = 0) {
    Object.assign(state, initial)
    time = t
    lastForce = 0
    rotation()
  }
  function checkpoint(){
    const saved={...state},at=time,force=lastForce
    return ()=>{
      Object.assign(state,saved)
      time=at;lastForce=force
      rotation()
    }
  }
  // Column-major 4x4 matrix for Three.js (body to world).
  function matrix(out = new Float64Array(16)) {
    rotation()
    const o = point(0, 0, 0, pb)
    out[0] = R[0]; out[1] = R[3]; out[2] = R[6]; out[3] = 0
    out[4] = R[1]; out[5] = R[4]; out[6] = R[7]; out[7] = 0
    out[8] = R[2]; out[9] = R[5]; out[10] = R[8]; out[11] = 0
    out[12] = o[0]; out[13] = o[1]; out[14] = o[2]; out[15] = 1
    return out
  }
  /** Run `draw` with the pose carried on by `dt` at the current rates, e.g.
   * for a frame between two ticks. The simulated state is left untouched. */
  function between(dt, draw) {
    const {y,roll,pitch,yaw}=state
    state.y=y+state.vy*dt;state.roll=roll+state.vroll*dt
    state.pitch=pitch+state.vpitch*dt;state.yaw=yaw+state.vyaw*dt
    rotation()
    try { return draw() }
    finally { state.y=y;state.roll=roll;state.pitch=pitch;state.yaw=yaw;rotation() }
  }
  rotation()
  return {
    state, columns: cols, mass, volume, draft, centre, inertia, plan,
    get time() { return time },
    get buoyancy() { return lastForce },
    set target(v) { if (!Number.isFinite(v)) throw new RangeError('Invalid heading'); state.target = v },
    step, reset, checkpoint, between, point, velocity, matrix, rotation: (out = new Float64Array(9)) => rotation(out)
  }
}

/**
 * Waterline contact of a moving hull with the undisturbed sea. Per point the
 * relative immersion velocity (water minus hull, vertical), the relative
 * normal inflow and an impact speed are evaluated. `flux` integrates
 * |immersion velocity| along the waterline in m^2/s: the rate at which the
 * waterline sweeps the hull surface.
 */
export function createHullContact({ sea, hull, ring = hull.plan.ring(48), flare = x => 0.2 }) {
  const n = ring.length
  const out = {
    count: n, ring,
    x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n),
    nx: new Float64Array(n), nz: new Float64Array(n),
    level: new Float64Array(n), immersion: new Float64Array(n), rise: new Float64Array(n),
    inflow: new Float64Array(n), surge: new Float64Array(n), impact: new Float64Array(n),
    flux: 0, impactFlux: 0, peak: 0
  }
  const p = v3(), v = v3(), w = {}
  const R = new Float64Array(9)
  const fx = sea.flow[0], fz = sea.flow[1]
  const surfaceOptions = { iterations: 3, channels:'motion' }
  function evaluate(t) {
    const rotation=hull.rotation(R)
    if(rotation!==R)R.set(rotation)
    let flux = 0, impactFlux = 0, peak = 0
    for (let i = 0; i < n; i++) {
      const r = ring[i]
      hull.point(r.x, 0, r.z, p)
      hull.velocity(r.x, 0, r.z, v)
      sea.sample(p[0], p[2], t, w, surfaceOptions)
      // Outward normal in world (rotated plan normal, kept horizontal).
      const wx = R[0] * r.nx + R[2] * r.nz, wz = R[6] * r.nx + R[8] * r.nz
      const l = Math.hypot(wx, wz) || 1
      const nx = wx / l, nz = wz / l
      // Relative vertical speed of the water at the waterline (immersion rate).
      const rise = w.vy - v[1]
      // Total relative inflow (steady passage + waves) and its unsteady part.
      const inflow = -((w.vx - v[0]) * nx + (w.vz - v[2]) * nz)
      const surge = -((w.vx - fx - v[0]) * nx + (w.vz - fz - v[2]) * nz)
      const f = flare(r.x)
      // Impact speed on the flared side: rising water plus wave inflow on the flare.
      const impact = Math.max(0, rise) * (0.55 + f) + Math.max(0, surge) * (0.35 + 0.65 * f) +
        0.12 * Math.max(0, inflow - surge) * r.bow
      out.x[i] = p[0]; out.y[i] = p[1]; out.z[i] = p[2]
      out.nx[i] = nx; out.nz[i] = nz
      out.level[i] = w.y
      out.immersion[i] = w.y - p[1]
      out.rise[i] = rise
      out.inflow[i] = inflow
      out.surge[i] = surge
      out.impact[i] = impact
      flux += Math.abs(rise) * r.ds
      impactFlux += impact * r.ds
      peak = Math.max(peak, impact)
    }
    out.flux = flux; out.impactFlux = impactFlux; out.peak = peak
    return out
  }
  return { evaluate, data: out }
}
