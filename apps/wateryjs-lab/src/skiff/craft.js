// Outboard skiff dynamics in metres, seconds, kilograms and newtons.
// Planar manoeuvring (surge, sway, yaw) with a steerable thrust at the
// transom, plus heave, pitch and roll from multi-point buoyancy over the
// hull lanes. The water the lanes see is the ambient sea, the older wake
// and the hull's own steady wave profile (bow crest, midship trough,
// stern hollow); riding that profile is what trims the boat at hump
// speed. Fixed sub-steps make every run reproducible.
import { smoothstep } from './waves.js'

const g = 9.81, rho = 1000

/** Amplitude of the hull-attached wave system (m) at speed U (m/s). */
export function selfWaveAmplitude(U) {
  return 0.12 * smoothstep(0.7, 3.0, U) * (1 - 0.5 * smoothstep(3.6, 7.5, U))
}
/**
 * Steady wave height relative to the hull at boat coordinates (s along,
 * xo metres outside the skin). Crests flare aft as they leave the hull.
 */
export function selfWave(hull, s, xo, U) {
  const A = selfWaveAmplitude(U)
  if (A <= 0) return 0
  const L = hull.length, o = Math.max(0, xo), sf = s + 0.55 * o
  const bow = 0.95 * Math.exp(-(((sf - 0.33 * L) / 0.42) ** 2))
  const mid = -0.75 * Math.exp(-(((sf + 0.06 * L) / 0.85) ** 2))
  const stern = -0.55 * Math.exp(-(((sf + 0.5 * L + 0.25) / 0.55) ** 2))
  return A * (bow + mid + stern) * Math.exp(-o / 0.75)
}
export function selfWaveShader(hull) {
  const L = hull.length
  const f = v => String(+v.toPrecision(7)).replace(/^(-?)\./, '$10.')
  return `
float selfWave(float s, float xo, float amp) {
  float o = max(xo, 0.0);
  float sf = s + 0.55 * o;
  float a = (sf - ${f(0.33 * L)}) / 0.42;
  float b = (sf + ${f(0.06 * L)}) / 0.85;
  float c = (sf + ${f(0.5 * L + 0.25)}) / 0.55;
  return amp * (0.95 * exp(-a * a) - 0.75 * exp(-b * b) - 0.55 * exp(-c * c)) * exp(-o / 0.75);
}
`
}

export function createCraft({ hull, water, ground = null, thrust = 1500, maxSteer = 0.52, mass = null } = {}) {
  if (!hull?.points || typeof water !== 'function') throw new TypeError('Expected a hull form and a water height function')
  const m = mass ?? rho * hull.volume
  const L = hull.length, B = hull.beam
  const Ix = m * (B * B + hull.depth * hull.depth) / 12 * 1.6
  const Iy = m * L * L / 12 * 1.25
  const Iz = m * (L * L + B * B) / 12 * 1.3
  const mx = m * 1.06, my = m * 1.7
  const lever = hull.half + 0.2 - hull.centre // CG to propeller
  const damping = 2 * 0.42 * Math.sqrt(rho * g * hull.plane * m) / hull.plane
  const pts = hull.points.map(p => ({ ...p, s: p.s - hull.centre }))
  const s = {}
  function reset(x = 0, z = 0, heading = 0) {
    Object.assign(s, { x, z, y: 0, heading, pitch: 0, roll: 0, u: 0, v: 0, r: 0, w: 0, q: 0, p: 0,
      thrust: 0, motor: 0, accel: 0, wetted: 0, lift: 0, time: 0 })
    return s
  }
  reset()
  /** Drag in N against surge speed u (hump near hull speed). */
  function drag(u) {
    const a = Math.abs(u)
    return Math.sign(u) * (42 * a + 21 * a * a + 360 * Math.exp(-(((a - 3.3) / 1.25) ** 2)) * smoothstep(0, 1.5, a))
  }
  const point = { x: 0, z: 0 }
  function where(pt, out = point) {
    const f0 = -Math.sin(s.heading), f1 = -Math.cos(s.heading)
    const r0 = Math.cos(s.heading), r1 = -Math.sin(s.heading)
    out.x = s.x + f0 * pt.s + r0 * pt.x
    out.z = s.z + f1 * pt.s + r1 * pt.x
    return out
  }
  /** Advance by h seconds with control {throttle −1…1, steer −1…1 (left +)}. */
  function step(h, t, control) {
    const throttle = Math.max(-1, Math.min(1, control.throttle)), steer = Math.max(-1, Math.min(1, control.steer))
    const U = Math.hypot(s.u, s.v)
    // Engine and steering lag.
    const target = throttle >= 0 ? thrust * throttle * (1 - 0.32 * Math.min(1, Math.max(0, s.u) / 9)) : thrust * 0.5 * throttle
    s.thrust += (target - s.thrust) * (1 - Math.exp(-h / 0.32))
    const aim = steer * maxSteer, rate = 1.5 * h
    s.motor += Math.max(-rate, Math.min(rate, aim - s.motor))
    // Planar forces in the body frame (x forward, y starboard, yaw left +).
    const T = s.thrust, side = T * Math.sin(s.motor)
    const X = T * Math.cos(s.motor) - drag(s.u)
    // Chine and skeg bite the harder the hull slides or spins. Without these
    // squares a full rudder ends in a pirouette on the spot.
    const Y = side - (95 + 120 * Math.abs(s.u) + 2000 * Math.abs(s.v)) * s.v
    const N = lever * side - (240 + 230 * Math.abs(s.u)) * s.r * (1 + 0.6 * Math.abs(s.r)) - 2600 * s.r * Math.abs(s.r) + 18 * s.u * s.v
    // m(u' + v r) = X ; m(v' − u r) = Y  (yaw positive to port)
    const accU = (X - mx * s.v * s.r) / mx, accV = (Y + my * s.u * s.r) / my
    s.u += accU * h
    s.v += accV * h
    s.r += N / Iz * h
    s.accel = accU
    // Shallow ground: lift the keel off and brake (soft beaching).
    if (ground) {
      const bow = where({ s: hull.half * 0.6 - hull.centre, x: 0 }, { x: 0, z: 0 })
      const depth = -ground(bow.x, bow.z)
      if (depth < 0.45) {
        const k = smoothstep(0.45, 0.05, depth)
        s.u -= s.u * Math.min(1, 6 * k * h)
        s.v -= s.v * Math.min(1, 6 * k * h)
        s.r -= s.r * Math.min(1, 4 * k * h)
      }
    }
    const f0 = -Math.sin(s.heading), f1 = -Math.cos(s.heading)
    const r0 = Math.cos(s.heading), r1 = -Math.sin(s.heading)
    s.x += (f0 * s.u + r0 * s.v) * h
    s.z += (f1 * s.u + r1 * s.v) * h
    s.heading += s.r * h
    // Vertical: buoyancy lanes, damping and planing lift.
    const amp = selfWaveAmplitude(U)
    const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), cr = Math.cos(s.roll), sr = Math.sin(s.roll)
    const q = 0.5 * rho * U * U
    const centre = 0.5 - 0.85 * smoothstep(2.6, 7.2, U)
    let F = -m * g, Mp = 0, Mr = 0, wetted = 0, lift = 0
    for (const pt of pts) {
      const wx = s.x + f0 * pt.s + r0 * pt.x, wz = s.z + f1 * pt.s + r1 * pt.x
      const hy = s.y + pt.y * cp * cr + pt.s * sp - pt.x * sr
      const surface = water(wx, wz, t) + (amp > 0 ? selfWave(hull, pt.s + hull.centre, 0, U) : 0)
      const imm = surface - hy
      if (imm <= 0) continue
      const vy = s.w + pt.s * s.q * cp - pt.x * s.p * cr
      let fz = rho * g * pt.area * Math.min(imm, pt.top) - damping * pt.area * vy
      const lf = q * 0.032 * pt.area * Math.exp(-(((pt.s - centre) / 0.95) ** 2)) * smoothstep(0, 0.04, imm)
      fz += lf
      lift += lf
      wetted += pt.area
      F += fz
      Mp += fz * pt.s
      Mr -= fz * pt.x
    }
    // At take-off the aft pressure centre creates a short nose-up moment.
    // It relaxes as the hull rides over its own bow wave.
    Mp += (T * .47 + m * Math.max(0,accU) * .405 * smoothstep(.5,1.65,U) * (1-smoothstep(2.6,5,U))) * cp
    // The chine holds a hard turn: the heel levels off with the motor still in the water.
    Mr -= 620 * Math.tanh(420 * s.u * s.r / 620)
    s.w += F / m * h
    s.q += Mp / Iy * h - s.q * Math.min(1, 1.2 * h)
    s.p += Mr / Ix * h - s.p * Math.min(1, 1.8 * h)
    s.y += s.w * h
    s.pitch += s.q * h
    s.roll += s.p * h
    s.wetted = wetted
    s.lift = lift
    s.time = t
  }
  return { state: s, mass: m, reset, step, drag, where,
    get speed() { return Math.hypot(s.u, s.v) },
    /** Body axes in world space: forward and starboard unit vectors (x,z). */
    axes(out = {}) { out.fx = -Math.sin(s.heading); out.fz = -Math.cos(s.heading); out.rx = Math.cos(s.heading); out.rz = -Math.sin(s.heading); return out } }
}

/**
 * Deterministic helmsman for a path: pure pursuit with yaw damping.
 * path: {length, loopStart, at(d,out), nearest(x,z,hint)}.
 */
export function pursue(state, path, progress, lookahead, out = {}) {
  const d = path.nearest(state.x, state.z, progress)
  const target = path.at(d + lookahead, {})
  const want = Math.atan2(-(target.x - state.x), -(target.z - state.z))
  let e = want - state.heading
  e = Math.atan2(Math.sin(e), Math.cos(e))
  out.progress = d
  out.error = e
  out.steer = Math.max(-1, Math.min(1, 1.9 * e - 0.9 * state.r))
  return out
}
