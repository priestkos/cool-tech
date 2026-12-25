import { ior } from './optics.js'

// Photon mesh caustics. Each sample of the periodic ripple grid is a small
// patch of sunlight. It is refracted through the local surface normal and
// carried down to a receiver depth; the patch keeps its energy, so the
// irradiance at its new position is the inverse area ratio |det J|^-1. The
// displaced grid is drawn additively into a periodic map (one channel per
// depth layer). Overlapping folds add up into the bright filaments; the
// knots appear where folds cross. Energy is limited by a soft cap per
// vertex and then renormalised so every layer integrates to exactly the
// tile's flat-water energy. Maps are indexed by the mean-surface entry point
// of the sun ray, which keeps them world stable on any relief.
export const causticDefaults = Object.freeze({ depths: Object.freeze([.62, 1.35, 2.5]), cap: 7, margin: 12, texels: 1024 })

export function createCaustics(sea, sun, options = {}) {
  const { depths, cap, margin, texels } = { ...causticDefaults, ...options }
  if (!Array.isArray(depths) || depths.length !== 3 || !depths.every((d, i) => d > 0 && (!i || d > depths[i - 1])))
    throw new RangeError('Expected three increasing layer depths')
  if (!(cap > 1) || !Number.isInteger(margin) || margin < 2 || !Number.isInteger(texels) || texels < 64) throw new RangeError('Invalid caustic settings')
  const grid = sea.ripple, n = grid.size, length = grid.length, h = length / n, mask = n - 1
  const side = n + 2 * margin + 1, count = side * side
  const shiftX = new Float32Array(n * n), shiftZ = new Float32Array(n * n)
  const jxx = new Float32Array(n * n), jxz = new Float32Array(n * n), jzx = new Float32Array(n * n), jzz = new Float32Array(n * n)
  const layers = depths.map(depth => ({ depth, position: new Float32Array(count * 3), intensity: new Float32Array(count), scale: 1, reach: 0, peak: 0 }))
  const source = new Int32Array(count)
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) source[i + j * side] = ((i - margin) & mask) + ((j - margin) & mask) * n
  for (const layer of layers) for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const v = 3 * (i + j * side)
    layer.position[v] = (i - margin) * h
    layer.position[v + 1] = (j - margin) * h
  }
  const index = new Uint32Array((side - 1) * (side - 1) * 6)
  for (let j = 0, k = 0; j < side - 1; j++) for (let i = 0; i < side - 1; i++) {
    const a = i + j * side, b = a + 1, c = a + side + 1, d = a + side
    index[k++] = a; index[k++] = b; index[k++] = c
    index[k++] = a; index[k++] = c; index[k++] = d
  }
  const air = sun.air, wx = sun.water[0] / sun.water[1], wz = sun.water[2] / sun.water[1]
  const ix = -air[0], iy = -air[1], iz = -air[2], eta = 1 / ior
  let version = 0
  function refractAll() {
    const gx = grid.slopeX, gz = grid.slopeZ
    for (let p = 0; p < n * n; p++) {
      // Refract the incident beam through the normal (-gx, 1, -gz)/l.
      const l = 1 / Math.sqrt(gx[p] * gx[p] + 1 + gz[p] * gz[p])
      const nx = -gx[p] * l, ny = l, nz = -gz[p] * l
      const c = nx * ix + ny * iy + nz * iz, k = 1 - eta * eta * (1 - c * c)
      const f = eta * c + Math.sqrt(Math.max(k, 0))
      const rx = eta * ix - f * nx, ry = eta * iy - f * ny, rz = eta * iz - f * nz
      shiftX[p] = rx / -ry + wx
      shiftZ[p] = rz / -ry + wz
    }
    const inv = .5 / h
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const p = x + z * n, e = ((x + 1) & mask) + z * n, w = ((x - 1) & mask) + z * n
      const u = x + ((z + 1) & mask) * n, d = x + ((z - 1) & mask) * n
      jxx[p] = (shiftX[e] - shiftX[w]) * inv; jxz[p] = (shiftX[u] - shiftX[d]) * inv
      jzx[p] = (shiftZ[e] - shiftZ[w]) * inv; jzz[p] = (shiftZ[u] - shiftZ[d]) * inv
    }
  }
  function build(layer) {
    const D = layer.depth, pos = layer.position, I = layer.intensity
    let reach = 0
    for (let v = 0; v < count; v++) {
      const p = source[v], dx = D * shiftX[p], dz = D * shiftZ[p]
      const i = v % side, j = (v - i) / side
      pos[3 * v] = (i - margin) * h + dx
      pos[3 * v + 1] = (j - margin) * h + dz
      const r = Math.abs(dx) > Math.abs(dz) ? Math.abs(dx) : Math.abs(dz)
      if (r > reach) reach = r
      const det = (1 + D * jxx[p]) * (1 + D * jzz[p]) - D * D * jxz[p] * jzx[p]
      const e = 1 / Math.max(Math.abs(det), 1e-4)
      I[v] = e / (1 + e / cap)
    }
    // Rendered energy of the tile: each main-tile cell once, both triangles.
    let energy = 0
    for (let j = margin; j < margin + n; j++) for (let i = margin; i < margin + n; i++) {
      const a = i + j * side, b = a + 1, c = a + side + 1, d = a + side
      energy += triangle(pos, I, a, b, c) + triangle(pos, I, a, c, d)
    }
    const scale = length * length / energy
    let peak = 0
    for (let v = 0; v < count; v++) { I[v] *= scale; if (I[v] > peak) peak = I[v] }
    layer.scale = scale; layer.reach = reach; layer.peak = peak
  }
  function update() {
    refractAll()
    for (const layer of layers) build(layer)
    version++
  }
  // Exact irradiance of the drawn mesh at map point (u, v) metres: the sum
  // over all covering triangles, barycentric like the rasteriser.
  function irradiance(k, u, v) {
    const layer = layers[k], pos = layer.position, I = layer.intensity
    u -= Math.floor(u / length) * length
    v -= Math.floor(v / length) * length
    const r = layer.reach + 1.5 * h
    const i0 = Math.max(0, Math.floor((u - r) / h) + margin), i1 = Math.min(side - 2, Math.floor((u + r) / h) + margin)
    const j0 = Math.max(0, Math.floor((v - r) / h) + margin), j1 = Math.min(side - 2, Math.floor((v + r) / h) + margin)
    let sum = 0
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const a = i + j * side, b = a + 1, c = a + side + 1, d = a + side
      sum += inside(pos, I, a, b, c, u, v) + inside(pos, I, a, c, d, u, v)
    }
    return sum
  }
  // What the GPU reads: bilinear between texel centres of the map, mip 0.
  function sample(k, x, z) {
    const s = (x / length) * texels - .5, t = (z / length) * texels - .5
    const i = Math.floor(s), j = Math.floor(t), a = s - i, b = t - j
    const at = (p, q) => irradiance(k, (p + .5) * length / texels, (q + .5) * length / texels)
    return (1 - b) * ((1 - a) * at(i, j) + a * at(i + 1, j)) + b * ((1 - a) * at(i, j + 1) + a * at(i + 1, j + 1))
  }
  // Mean of the drawn irradiance over the tile from a regular point set.
  function mean(k, samples = 96) {
    let s = 0
    for (let j = 0; j < samples; j++) for (let i = 0; i < samples; i++) s += irradiance(k, (i + .5) * length / samples, (j + .5) * length / samples)
    return s / (samples * samples)
  }
  return {
    layers, index, side, count, length, texels, margin, update, irradiance, sample, mean,
    get version() { return version },
    get stats() { return layers.map(l => ({ depth: l.depth, scale: l.scale, peak: l.peak, reach: l.reach })) }
  }
}

function triangle(p, I, a, b, c) {
  const ax = p[3 * a], ay = p[3 * a + 1], bx = p[3 * b], by = p[3 * b + 1], cx = p[3 * c], cy = p[3 * c + 1]
  const area = .5 * Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay))
  return area * (I[a] + I[b] + I[c]) / 3
}

function inside(p, I, a, b, c, u, v) {
  const x0 = p[3 * a], y0 = p[3 * a + 1], x1 = p[3 * b], y1 = p[3 * b + 1], x2 = p[3 * c], y2 = p[3 * c + 1]
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
  if (d === 0) return 0
  const l0 = ((y1 - y2) * (u - x2) + (x2 - x1) * (v - y2)) / d
  const l1 = ((y2 - y0) * (u - x2) + (x0 - x2) * (v - y2)) / d
  const l2 = 1 - l0 - l1
  return l0 >= 0 && l1 >= 0 && l2 >= 0 ? l0 * I[a] + l1 * I[b] + l2 * I[c] : 0
}
