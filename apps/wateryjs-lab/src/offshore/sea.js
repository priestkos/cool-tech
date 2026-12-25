// Open-sea state: a seeded, directional JONSWAP sea of trochoidal components.
// Metres, seconds, Y up. Waves travel in the XZ plane. The frame may move
// with a ship: `flow` is the water velocity seen in that frame, so every
// component is Doppler shifted (encounter frequency) while orbital motion and
// breaking memory keep the intrinsic frequency of the water.
//
// The same table feeds the CPU sampler (buoyancy, contact, camera) and the
// generated shader, so geometry and physics read one surface.
import { mulberry32 } from './random.js'
import { oceanWavenumber, oceanPressure } from './spectrum.js'

export const gravity = 9.81
const TAU = Math.PI * 2

export const seaDefaults = Object.freeze({
  // Long swell from the port quarter, short wind sea from the port bow.
  swell: Object.freeze({ height: 1.75, period: 9.6, heading: [-0.35, -1], spread: 16, gamma: 5, count: 12, range: [0.74, 1.95], chop: 0.55 }),
  wind: Object.freeze({ height: 1.45, period: 5.0, heading: [0.6, -1], spread: 4, gamma: 3.3, count: 22, range: [0.72, 3.0], chop: 0.9 }),
  // Short crossing chop continues the wind-sea tail in two lobes.
  chop: Object.freeze({ count: 16, range: [3.0, 5.6], lobe: 0.62, spread: 3, chop: 0.8 }),
  // Normal-only detail. These never displace geometry or move the ship.
  detail: Object.freeze({ count: 26, range: [5.6, 17], spread: 2 }),
  flow: Object.freeze([0, 0])
})

function jonswap(w, wp, gamma) {
  const s = w <= wp ? 0.07 : 0.09
  const r = Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp))
  return w ** -5 * Math.exp(-1.25 * (wp / w) ** 4) * gamma ** r
}

// Normalise S(w) so that the integral equals Hs^2 / 16.
function spectrum(height, period, gamma) {
  const wp = TAU / period
  let sum = 0
  const lo = 0.35 * wp, hi = 24 * wp, n = 4000
  const dw = (hi - lo) / n
  for (let i = 0; i < n; i++) sum += jonswap(lo + (i + 0.5) * dw, wp, gamma) * dw
  const alpha = height * height / 16 / sum
  return { wp, S: w => alpha * jonswap(w, wp, gamma) }
}

// Sample a direction from cos^(2s)(theta/2) around `mean` (radians).
function direction(random, mean, s) {
  for (let i = 0; i < 64; i++) {
    const d = (random() * 2 - 1) * Math.PI
    if (random() <= Math.cos(d / 2) ** (2 * s)) return mean + d
  }
  return mean
}

const angle = v => Math.atan2(v[1], v[0])

/**
 * Create a deterministic sea state.
 * @param {object} options seed, flow [x,z] m/s, swell, wind, chop, detail, scale
 */
export function createSea(options = {}) {
  const seed = (options.seed ?? 1) >>> 0
  const depth=options.depth??Infinity
  if(!(typeof depth==='number'&&depth>0))throw new RangeError('Invalid ocean depth')
  const swell = { ...seaDefaults.swell, ...options.swell }
  const wind = { ...seaDefaults.wind, ...options.wind }
  const chop = { ...seaDefaults.chop, ...options.chop }
  const detail = { ...seaDefaults.detail, ...options.detail }
  const flow = Float64Array.from(options.flow ?? seaDefaults.flow)
  for (const v of [swell.height, swell.period, wind.height, wind.period, flow[0], flow[1]])
    if (!Number.isFinite(v)) throw new RangeError('Invalid sea state')
  if (swell.height < 0 || wind.height < 0 || swell.period <= 0 || wind.period <= 0) throw new RangeError('Invalid sea state')
  const random = mulberry32(seed ^ 0x5EA5EA)
  const list = []
  const swellS = spectrum(swell.height, swell.period, swell.gamma)
  const windS = spectrum(wind.height, wind.period, wind.gamma)

  // Stratified log-frequency bins: every component owns its bin's variance.
  function band(group, S, wp, range, count, heading, spreadAt, q) {
    const lo = Math.log(range[0] * wp), hi = Math.log(range[1] * wp)
    for (let i = 0; i < count; i++) {
      const a = Math.exp(lo + (hi - lo) * i / count), b = Math.exp(lo + (hi - lo) * (i + 1) / count)
      const w = a + (b - a) * (0.2 + 0.6 * random())
      const amp = Math.sqrt(2 * S(w) * (b - a))
      const theta = spreadAt(w, heading)
      list.push({ group, w, amp, theta, q, phase: TAU * random() })
    }
  }
  // Directional spreading narrows at the peak and widens in the tail.
  const mitsuyasu = (sp, wp) => w => Math.max(1, sp * (w > wp ? (w / wp) ** -2.5 : (w / wp) ** 5))
  const swellSpread = mitsuyasu(swell.spread, swellS.wp), windSpread = mitsuyasu(wind.spread, windS.wp)
  band(0, swellS.S, swellS.wp, swell.range, swell.count, angle(swell.heading), (w, h) => direction(random, h, swellSpread(w)), swell.chop)
  band(1, windS.S, windS.wp, wind.range, wind.count, angle(wind.heading), (w, h) => direction(random, h, windSpread(w)), wind.chop)
  // Two lobes either side of the wind: a short sea that crosses the swell.
  let side = 1
  band(2, windS.S, windS.wp, chop.range, chop.count, angle(wind.heading),
    (w, h) => direction(random, h + (side = -side) * chop.lobe, chop.spread), chop.chop)
  band(3, windS.S, windS.wp, detail.range, detail.count, angle(wind.heading), (w, h) => direction(random, h, detail.spread), 0)

  const n = list.length
  const geometric = list.filter(c => c.group < 3).length
  // Typed tables, geometric components first.
  list.sort((a, b) => (a.group === 3) - (b.group === 3))
  const table = {
    count: n, geometric,
    kx: new Float64Array(n), kz: new Float64Array(n), k: new Float64Array(n),
    w: new Float64Array(n), W: new Float64Array(n), phase: new Float64Array(n),
    a: new Float64Array(n), q: new Float64Array(n), group: new Uint8Array(n)
  }
  list.forEach((c, i) => {
    const k = oceanWavenumber(c.w,depth)
    table.k[i] = k
    table.kx[i] = k * Math.cos(c.theta)
    table.kz[i] = k * Math.sin(c.theta)
    table.w[i] = c.w
    table.W[i] = c.w + table.kx[i] * flow[0] + table.kz[i] * flow[1]
    table.phase[i] = c.phase
    table.a[i] = c.amp
    table.q[i] = c.q
    table.group[i] = c.group
  })
  // Limit horizontal compression so that a 3-sigma crest never folds over.
  let slope = 0
  for (let i = 0; i < geometric; i++) slope += 0.5 * (table.q[i] * table.a[i] * table.k[i]) ** 2
  const fold = 3.1 * Math.sqrt(slope)
  const chopScale = fold > 0.94 ? 0.94 / fold : 1
  for (let i = 0; i < geometric; i++) table.q[i] *= chopScale

  let scale = Number.isFinite(options.scale) ? options.scale : 1
  const scratch = { dx: 0, y: 0, dz: 0 }

  // Displacement of the surface point with grid label (x0, z0).
  function displace(x0, z0, t, out = scratch, weights = null) {
    let dx = 0, y = 0, dz = 0
    const { kx, kz, k, W, phase, a, q } = table
    for (let i = 0; i < geometric; i++) {
      const th = kx[i] * x0 + kz[i] * z0 - W[i] * t + phase[i]
      const amp = weights ? a[i] * weights[i] : a[i]
      const s = Math.sin(th), h = -q[i] * amp * s / k[i]
      dx += h * kx[i]
      dz += h * kz[i]
      y += amp * Math.cos(th)
    }
    out.dx = dx * scale; out.y = y * scale; out.dz = dz * scale
    return out
  }

  // Eulerian sample at world (x, z): invert the horizontal displacement, then
  // return height, the label, water particle velocity (orbital + flow) and the
  // surface normal. `weights` applies a depth attenuation (Smith effect).
  function sample(x, z, t, out = {}, { weights = null, iterations = 3 } = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(t)) throw new RangeError('Invalid sea sample')
    const { kx, kz, k, w, W, phase, a, q } = table
    // Newton iteration on x0 + D(x0) = x with the analytic 2x2 Jacobian.
    let x0 = x, z0 = z
    for (let j = 0; j < iterations; j++) {
      let dx = 0, dz = 0, axx = 1, azz = 1, axz = 0
      for (let i = 0; i < geometric; i++) {
        const th = kx[i] * x0 + kz[i] * z0 - W[i] * t + phase[i]
        const amp = (weights ? a[i] * weights[i] : a[i]) * scale * q[i]
        const s = Math.sin(th), c = Math.cos(th), ux = kx[i] / k[i], uz = kz[i] / k[i]
        dx -= amp * ux * s; dz -= amp * uz * s
        const f = -amp * k[i] * c
        axx += f * ux * ux; azz += f * uz * uz; axz += f * ux * uz
      }
      const rx = x0 + dx - x, rz = z0 + dz - z
      const det = axx * azz - axz * axz
      if (!(det > 1e-6)) { x0 -= rx; z0 -= rz; continue }
      x0 -= (azz * rx - axz * rz) / det
      z0 -= (axx * rz - axz * rx) / det
    }
    let y = 0, vx = 0, vy = 0, vz = 0, hx = 0, hz = 0, jxx = 0, jzz = 0, jxz = 0, dx = 0, dz = 0
    for (let i = 0; i < geometric; i++) {
      const th = kx[i] * x0 + kz[i] * z0 - W[i] * t + phase[i]
      const amp = (weights ? a[i] * weights[i] : a[i]) * scale
      const s = Math.sin(th), c = Math.cos(th)
      const ux = kx[i] / k[i], uz = kz[i] / k[i]
      y += amp * c
      dx -= q[i] * amp * ux * s
      dz -= q[i] * amp * uz * s
      // Physical orbital velocity uses the intrinsic frequency.
      vx += amp * w[i] * ux * c
      vz += amp * w[i] * uz * c
      vy += amp * w[i] * s
      hx -= amp * kx[i] * s
      hz -= amp * kz[i] * s
      const f = -q[i] * amp * k[i] * c
      jxx += f * ux * ux; jzz += f * uz * uz; jxz += f * ux * uz
    }
    // Normal from the Lagrangian tangents (1+jxx, hx, jxz) and (jxz, hz, 1+jzz).
    const ax = 1 + jxx, az = 1 + jzz
    let nx = hz * jxz - az * hx, ny = az * ax - jxz * jxz, nz = jxz * hx - hz * ax
    const len = Math.hypot(nx, ny, nz) || 1
    out.y = y; out.x0 = x0; out.z0 = z0
    out.x = x0 + dx; out.z = z0 + dz
    out.vx = vx + flow[0]; out.vy = vy; out.vz = vz + flow[1]
    out.nx = nx / len; out.ny = ny / len; out.nz = nz / len
    out.jacobian = ax * az - jxz * jxz
    return out
  }

  function heightAt(x, z, t) { return sample(x, z, t, sampleScratch).y }
  const sampleScratch = {}

  function attenuation(d) {
    const out = new Float64Array(n)
    for (let i = 0; i < n; i++) out[i] = oceanPressure(table.k[i],d,depth)
    return out
  }

  function stats() {
    let m0 = 0, slope2 = 0, peak = 0, best = 0
    for (let i = 0; i < n; i++) {
      const e = 0.5 * (table.a[i] * scale) ** 2
      m0 += e
      slope2 += e * table.k[i] ** 2
      if (e > best) { best = e; peak = TAU / table.w[i] }
    }
    return { components: n, geometric, significantHeight: 4 * Math.sqrt(m0), slope: Math.sqrt(slope2), peakPeriod: peak, chopScale }
  }

  return {
    table, flow, seed, chopScale, depth,
    get scale() { return scale },
    set scale(v) { if (!(v >= 0 && v <= 2)) throw new RangeError('Invalid sea scale'); scale = v },
    displace, sample, heightAt, attenuation, stats
  }
}
