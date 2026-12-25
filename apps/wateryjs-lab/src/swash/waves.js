import { lattice, noise } from './beach.js'

// Incoming broken waves (bores) at the seaward edge of a swash domain.
// Every wave has its own arrival, height, obliquity and crest modulation,
// all derived from (seed, index) without accumulated state, so any time can
// be evaluated directly. Elevation in metres above still water, time in s.

const g = 9.81
const rise = .17, decay = 2.0
// Normalised bore shape: steep front, exponential tail, peak 1.
const raw = s => .5 * (1 + Math.tanh(s / rise)) * Math.exp(-Math.max(0, s) / decay)
let peak = 0, area = 0
for (let s = -1; s < 2; s += .001) peak = Math.max(peak, raw(s))
for (let s = -1.2; s < 9; s += .001) area += raw(s) / peak * .001
export const boreShape = s => s < -1.2 || s > 9 ? 0 : raw(s) / peak
// A trough of equal area follows, so the signal carries no net volume and
// the Flather edge cannot pump a mean setup into the cove.
const troughAt = 4.1, troughWidth = 1.55, troughDepth = area / (troughWidth * Math.sqrt(Math.PI))
export const waveShape = s => s < -1.2 || s > 9 ? 0 : raw(s) / peak - troughDepth * Math.exp(-(((s - troughAt) / troughWidth) ** 2))

const invPeak = 1 / peak
// Reject clocks that cannot distinguish the two neighbouring arrivals.
function indexAt(t,anchor,period) {
  const k = Math.floor((t - anchor) / period)
  if (!Number.isFinite(t) || !Number.isSafeInteger(k) || Math.abs(k) >= Number.MAX_SAFE_INTEGER)
    throw new RangeError('Outside wave train clock')
  return k
}
// Built-in trains, keyed by their elevation function, so a wrapper that
// overrides `elevation` is never mistaken for one.
const builtin = new WeakMap()

export function createWaveTrain({ seed = 0, anchor = 8, period = 7.1, jitter = 1.1, low = .12, high = .19,
  depth = .25, angle = .07, spread = .16 } = {}) {
  if (![seed, anchor, period, jitter, low, high, depth, angle, spread].every(Number.isFinite) ||
      jitter < 0 || period <= 2 * jitter || low <= 0 || high < low || depth <= 0) throw new RangeError('Invalid wave train')
  seed >>>= 0
  const celerity = Math.sqrt(g * depth)
  const cache = new Map()
  function wave(k) {
    let w = cache.get(k)
    if (w) return w
    const r = i => lattice(seed ^ 0x68e31da4, k, i)
    // Groups of larger waves; wave 0 keeps its nominal arrival.
    const group = .86 + .28 * Math.sin(k * 1.19 + seed * .0007)
    const theta = angle + spread * (r(2) - .5) * 2
    w = {
      index: k,
      time: anchor + period * k + (k ? jitter * (2 * r(1) - 1) : 0),
      height: Math.min(high, (low + (high - low) * r(3)) * group),
      slant: Math.sin(theta) / celerity,
      angle: theta,
      ripple: .1 + .2 * r(4),
      length: 4.5 + 7 * r(5),
      phase: r(6) * Math.PI * 2,
      tail: .85 + .35 * r(7)
    }
    if (cache.size > 64) cache.clear()
    cache.set(k, w)
    return w
  }
  // Elevation of the incoming signal at the boundary, metres.
  function elevation(x, t) {
    const k0 = indexAt(t, anchor, period)
    let eta = 0
    for (let j = -1; j <= 1; j++) {
      const k = k0 + j
      const w = wave(k)
      const s = (t - w.time - x * w.slant) / w.tail
      if (s < -1.2 || s > 9) continue
      eta += w.height * (1 + w.ripple * Math.sin(x * 2 * Math.PI / w.length + w.phase)) * waveShape(s)
    }
    return eta
  }
  // Broken-water foam carried in by a bore, 0..1.1: the roller at the
  // front, little in the trough behind it.
  function foam(x, t) { return froth(x,t,elevation(x,t),elevation(x,t-.25)) }
  function froth(x,t,e,before) {
    if (e <= .03) return 0
    const rise = Math.min(1, Math.max(0, (e - before) / .012))
    // The roller breaks in patches along the crest.
    const patch = .3 + .95 * noise(seed + 5, x * 1.7, t * .45)
    return Math.min(1.1, 1.1 * Math.min(1, Math.max(0, (e - .03) / .06)) * (.45 + .55 * rise) * patch)
  }
  builtin.set(elevation, { wave, anchor, period, foam, froth })
  return { seed, anchor, period, celerity, depth, wave, elevation, foam }
}

/**
 * Batched evaluator of a built-in train along fixed columns `xs` (uniform
 * spacing). Returns add(t, weight, acc): acc[i] += weight * elevation(xs[i], t),
 * or null for custom trains.
 *
 * Per wave the ripple factor depends only on x, so it is cached per column.
 * Along a row s is linear in x, so the three exponentials of the bore shape
 * (tanh as 1/(1+e^-2s/rise), the tail, the trough Gaussian) follow geometric
 * recurrences: a few exp() per wave and row instead of several per cell.
 * Recurrences only run inside the shape window, so no overflow is possible.
 */
function createColumnSampler(train, xs) {
  const core = builtin.get(train?.elevation)
  const n = xs.length
  if (!core || n < 2) return null
  const { wave, anchor, period } = core
  const dx = (xs[n - 1] - xs[0]) / (n - 1)
  const ring = Array.from({length:16}, () => ({ w:null, coef:new Float64Array(n) }))
  function entry(k) {
    const e = ring[k & 15]
    if (e.w?.index === k) return e
    const w = e.w = wave(k)
    for (let i = 0; i < n; i++) e.coef[i] = w.height * (1 + w.ripple * Math.sin(xs[i] * 2 * Math.PI / w.length + w.phase))
    return e
  }
  return function add(t, weight, acc) {
    const k0 = indexAt(t, anchor, period)
    for (let j = -1; j <= 1; j++) {
      const k = k0 + j
      const { w, coef } = entry(k)
      const base = t - w.time, ds = -dx * w.slant / w.tail
      const q1 = Math.exp(-2 * ds / rise), qd = Math.exp(-ds / decay)
      const du = ds / troughWidth, qg2 = Math.exp(-2 * du * du)
      let started = false, e1 = 0, d = 0, gs = 0, gr = 0
      for (let i = 0; i < n; i++) {
        const s = (base - xs[i] * w.slant) / w.tail
        if (s < -1.2 || s > 9) {
          if (started) break // window is contiguous in x
          continue
        }
        if (!started) {
          started = true
          const u = (s - troughAt) / troughWidth
          e1 = Math.exp(-2 * s / rise)
          d = Math.exp(-s / decay)
          gs = Math.exp(-u * u)
          gr = Math.exp(-(2 * u * du + du * du))
        }
        const shape = (s > 0 ? d : 1) * invPeak / (1 + e1) - troughDepth * gs
        acc[i] += weight * coef[i] * shape
        e1 *= q1; d *= qd; gs *= gr; gr *= qg2
      }
    }
  }
}

/**
 * Offshore image of the same train. Rows are distances seaward of the
 * domain edge; a crest seen there reaches the edge after the shoaling
 * travel time. Green's law scales the unbroken height.
 */
export function createOffshore({ train, profile, edge, minX = -40, maxX = 40, distance = 90, columns = 48, rows = 96 }) {
  if (typeof train?.elevation !== 'function' || typeof profile !== 'function' ||
    ![edge,minX,maxX,distance].every(Number.isFinite) || !(minX<maxX && distance>0) ||
    ![columns,rows].every(n=>Number.isInteger(n) && n>=2 && n<=4096))
    throw new RangeError('Invalid offshore grid')
  const delay = new Float64Array(rows), gain = new Float64Array(rows)
  const d0 = Math.max(.05, -profile(edge))
  let tau = 0, last = 0
  for (let j = 0; j < rows; j++) {
    const s = distance * j / (rows - 1)
    const d = Math.max(.05, -profile(edge - s))
    if (j) tau += (s - last) * .5 * (1 / Math.sqrt(g * d) + 1 / Math.sqrt(g * Math.max(.05, -profile(edge - last))))
    last = s
    delay[j] = tau
    gain[j] = (d0 / d) ** .25 * (j ? .8 : 1)
  }
  const data = new Float32Array(columns * rows * 4)
  for (let k = 3; k < data.length; k += 4) data[k] = 1 // constant alpha; G and B stay 0
  const xs = new Float64Array(columns)
  for (let i = 0; i < columns; i++) xs[i] = minX + (maxX - minX) * i / (columns - 1)
  const sampler = createColumnSampler(train, xs), acc = new Float64Array(columns)
  // The signal seen offshore reaches the edge `delay` later. Unbroken
  // swell has no bore front yet: widen the front with distance.
  function update(t) {
    if (!Number.isFinite(t)) throw new RangeError('Expected finite offshore time')
    for (let j = 0; j < rows; j++) {
      const spread = .45 * Math.min(1, j / 20), at = t + delay[j], row = 4 * j * columns
      if (sampler) {
        // Three-tap kernel .25/.5/.25; the taps coincide when spread is 0.
        acc.fill(0)
        if (spread > 0) {
          sampler(at - spread, .25 * gain[j], acc)
          sampler(at, .5 * gain[j], acc)
          sampler(at + spread, .25 * gain[j], acc)
        } else sampler(at, gain[j], acc)
        for (let i = 0; i < columns; i++) data[row + 4 * i] = acc[i]
      } else {
        for (let i = 0; i < columns; i++) {
          const x = xs[i]
          data[row + 4 * i] = (train.elevation(x, at - spread) + 2 * train.elevation(x, at) + train.elevation(x, at + spread)) * .25 * gain[j]
        }
      }
    }
    return data
  }
  // Same field at a point, for floating bodies. Metres above still water.
  function heightAt(x, z, t) {
    const s = Math.max(0, Math.min(distance, edge - z)), f = s / distance * (rows - 1)
    const j = Math.min(rows - 2, Math.floor(f)), a = f - j
    return train.elevation(x, t + delay[j] * (1 - a) + delay[j + 1] * a) * (gain[j] * (1 - a) + gain[j + 1] * a)
  }
  return { data, columns, rows, minX, maxX, distance, edge, delay, gain, update, heightAt }
}

// Adjacent columns share the incoming bore. Reuse its elevation to derive
// foam, and keep the original sampling contract for custom boundaries.
export function swashBoundary(waves, xs) {
  const n = xs.length, core = builtin.get(waves.elevation)
  const regular = n>1 && xs.every((x,i)=>Math.abs(x-xs[0]-i*(xs[1]-xs[0]))<1e-10)
  const sampler = regular && core?.foam === waves.foam ? createColumnSampler(waves,xs) : null
  const eta = new Float64Array(n), prev = new Float64Array(n)
  return function write(t, output, start=0) {
    if (sampler && builtin.get(waves.elevation)===core && waves.foam===core.foam) {
      eta.fill(0); prev.fill(0)
      sampler(t,1,eta); sampler(t-.25,1,prev)
      for (let i=0;i<n;i++) {
        output[start+2*i]=eta[i]
        output[start+2*i+1]=core.froth(xs[i],t,eta[i],prev[i])
      }
    } else for (let i=0;i<n;i++) {
      output[start+2*i]=waves.elevation(xs[i],t)
      output[start+2*i+1]=waves.foam(xs[i],t)
    }
  }
}
