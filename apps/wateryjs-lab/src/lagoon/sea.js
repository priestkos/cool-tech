import { prepareSpectra, waves, ripples } from '../spectrum.js'
import { createFFT } from './fft.js'

// One periodic wave field for a calm lagoon, in metres and seconds, Y up.
// The amplitudes, directions and dispersion come from the WateryJS
// spectrum (both bands of the shared seed). Every mode advances by an
// integer number of cycles per `period`, so the field is exactly periodic
// and a given time always reproduces the same surface. The swell band is
// low-passed to the long undulation; the ripple band carries the curvature
// that focuses sunlight. A WebGPU transform and a CPU reference use the
// same coefficients. Reading any band resolves its current CPU grid lazily.
const tau = 2 * Math.PI
const frequency = (i, n) => (i < n / 2 ? i : i - n)

export const seaDefaults = Object.freeze({
  period: 48,
  swell: Object.freeze({ scale: .5, shortest: 2.4, size: 128 }),
  ripple: Object.freeze({ scale: 1.15, shortest: .2, longest: 4.5, size: 256 })
})

function band(spectrum, spec, options, period) {
  const { scale, shortest, longest = Infinity, size } = options
  const n = spec.n, length = spec.length
  if (!Number.isInteger(size) || size < n || (size & (size - 1))) throw new RangeError('Wave grid must be a power of two, at least the spectrum width')
  if (!Number.isFinite(scale) || !(scale >= 0) || !(shortest > 0) || !(longest > shortest)) throw new RangeError('Invalid wave band filter')
  const index = [], cosine = [], sine = [], omega = []
  const rows = new Uint8Array(size)
  const high = tau / shortest, low = tau / longest
  let variance = 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = 4 * (x + y * n), a = spectrum[i], b = spectrum[i + 1]
    if (!a && !b) continue
    const fx = frequency(x, n), fz = frequency(y, n), k = tau * Math.hypot(fx, fz) / length
    // Smooth band edges: no ringing in the synthesised height.
    let w = scale / (1 + (k / high) ** 8)
    if (Number.isFinite(longest)) w *= 1 - 1 / (1 + (k / low) ** 8)
    if (w < 1e-4) continue
    const gx = (fx + size) % size, gz = (fz + size) % size
    index.push(gx + gz * size)
    cosine.push(a * w); sine.push(b * w)
    omega.push(tau * spectrum[i + 2] / period)
    rows[gz] = 1
    variance += .5 * (a * a + b * b) * w * w
  }
  const modes = Int32Array.from(index), A = Float64Array.from(cosine), B = Float64Array.from(sine), W = Float64Array.from(omega)
  const cells = size * size, spacing = length / size, mask = size - 1
  let bound = 0, pending, fft, re, im, height, slopeX, slopeZ
  function encode() {
    const coefficients = new Float32Array(4 * cells)
    for (let m = 0; m < modes.length; m++) {
      const k = 4 * modes[m]
      coefficients[k] = A[m]; coefficients[k + 1] = B[m]; coefficients[k + 2] = W[m]
    }
    return { size, spacing, coefficients }
  }
  function ensure() {
    if (!height) {
      height = new Float32Array(cells); slopeX = new Float32Array(cells); slopeZ = new Float32Array(cells)
    }
    if (pending === undefined) return
    const seconds = pending
    if (!fft) {
      fft = createFFT(size); re = new Float64Array(cells); im = new Float64Array(cells)
    } else { re.fill(0); im.fill(0) }
    const t = seconds - Math.floor(seconds / period) * period
    for (let m = 0; m < modes.length; m++) {
      const phase = W[m] * t, c = Math.cos(phase), s = Math.sin(phase), k = modes[m]
      re[k] += A[m] * c + B[m] * s
      im[k] += B[m] * c - A[m] * s
    }
    fft.grid(re, im, rows)
    const half = .5 / spacing
    bound = 0
    for (let z = 0; z < size; z++) {
      const row = z * size, up = ((z + 1) & mask) * size, down = ((z - 1) & mask) * size
      for (let x = 0; x < size; x++) {
        const i = row + x, h = re[i]
        height[i] = h
        if (Math.abs(h) > bound) bound = Math.abs(h)
        slopeX[i] = (re[row + ((x + 1) & mask)] - re[row + ((x - 1) & mask)]) * half
        slopeZ[i] = (re[up + x] - re[down + x]) * half
      }
    }
    pending = undefined
  }
  return {
    length, size, spacing, modes: modes.length, rms: Math.sqrt(variance), encode,
    evaluate(seconds, defer = false) { pending = seconds; if (!defer) ensure() },
    get ready() { return pending === undefined },
    get height() { ensure(); return height },
    get slopeX() { ensure(); return slopeX },
    get slopeZ() { ensure(); return slopeZ },
    get bound() { ensure(); return bound }
  }
}

// Bilinear, periodic, in grid units where an integer is a grid sample. The
// GPU reads the same grids with linear filtering at uv = x/L + 0.5/size.
export function sampleGrid(data, size, u, v) {
  const x0 = Math.floor(u), z0 = Math.floor(v), a = u - x0, b = v - z0, m = size - 1
  const x1 = (x0 + 1) & m, z1 = ((z0 + 1) & m) * size, xa = x0 & m, za = (z0 & m) * size
  return (1 - b) * ((1 - a) * data[xa + za] + a * data[x1 + za]) + b * ((1 - a) * data[xa + z1] + a * data[x1 + z1])
}

export function createSea({ seed = 0, period = seaDefaults.period, swell = {}, ripple = {} } = {}) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Expected an unsigned 32-bit seed')
  if (!(period >= 8 && period <= 600)) throw new RangeError('Wave period must be 8–600 s')
  const swellSpec = { ...waves, period, length: swell.length ?? waves.length }
  const rippleSpec = { ...ripples, period, length: ripple.length ?? ripples.length }
  const [long, short] = prepareSpectra([swellSpec, rippleSpec], { seed })
  const bands = {
    swell: band(long, swellSpec, { ...seaDefaults.swell, ...swell }, period),
    ripple: band(short, rippleSpec, { ...seaDefaults.ripple, ...ripple }, period)
  }
  let time = NaN
  function update(seconds, defer = false) {
    if (!Number.isFinite(seconds)) throw new RangeError('Expected finite seconds')
    if (seconds === time && (defer || bands.swell.ready && bands.ripple.ready)) return false
    bands.swell.evaluate(seconds, defer)
    bands.ripple.evaluate(seconds, defer)
    time = seconds
    return true
  }
  // Height above the mean level and slopes of the shared surface.
  function sample(x, z, out = {}) {
    const s = bands.swell, r = bands.ripple
    const su = x / s.spacing, sv = z / s.spacing, ru = x / r.spacing, rv = z / r.spacing
    out.height = sampleGrid(s.height, s.size, su, sv) + sampleGrid(r.height, r.size, ru, rv)
    out.slopeX = sampleGrid(s.slopeX, s.size, su, sv) + sampleGrid(r.slopeX, r.size, ru, rv)
    out.slopeZ = sampleGrid(s.slopeZ, s.size, su, sv) + sampleGrid(r.slopeZ, r.size, ru, rv)
    return out
  }
  return {
    ...bands, period, seed, update, sample,
    get time() { return time },
    // Upper bound of the surface excursion at the current time, metres.
    get bound() { return bands.swell.bound + bands.ripple.bound }
  }
}
