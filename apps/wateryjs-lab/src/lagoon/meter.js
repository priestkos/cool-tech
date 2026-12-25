import { sampleGrid } from './sea.js'
import { beamAttenuation, lagoonSky, swellMatrix } from './optics.js'

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Layer blend of the caustic maps, identical to lgLayerMix in the shaders.
export function layerMix(c, d, depths) {
  const [a, b, e] = depths
  if (d < a) return 1 + (c[0] - 1) * smooth(0, a, d)
  if (d < b) return c[0] + (c[1] - c[0]) * (d - a) / (b - a)
  if (d < e) return c[1] + (c[2] - c[1]) * (d - b) / (e - b)
  return c[2] + (1 - c[2]) * smooth(e, e * 2.6, d)
}

// Soft sphere shadow, identical to lgSphereShadow.
export function sphereShadow(p, l, s) {
  if (s[3] <= 0) return 1
  const ox = p[0] - s[0], oy = p[1] - s[1], oz = p[2] - s[2], o2 = ox * ox + oy * oy + oz * oz
  const b = ox * l[0] + oy * l[1] + oz * l[2], c = o2 - s[3] * s[3], h = b * b - c
  const d = Math.sqrt(Math.max(0, s[3] * s[3] - h)) - s[3], t = -b - Math.sqrt(Math.max(h, 0))
  if (b >= 0) return 1
  const x = Math.min(1, Math.max(0, 4 * d / Math.max(t, 1e-4)))
  return x * x * (3 - 2 * x)
}

/**
 * Direct sun irradiance on a receiver in W/m² from the same photon map,
 * swell focusing, attenuation and stone shadows that the frame is drawn
 * with. The map is read like the GPU reads it: bilinear between texel
 * centres. `spheres` are [x, y, z, radius] shadow casters.
 */
export function createMeter({ sea, caustics, sun, level = 0, spheres = [], sky = lagoonSky }) {
  const depths = caustics.layers.map(l => l.depth)
  const m = swellMatrix(sun)
  return function measure(x, y, z, normal = [0, 1, 0]) {
    if (![x, y, z, ...normal].every(Number.isFinite)) throw new RangeError('Expected a finite receiver')
    const depth = level - y, p = [x, y, z]
    if (depth <= 0) {
      let shade = 1
      for (const s of spheres) shade *= sphereShadow(p, sun.air, s)
      const cosine = Math.max(0, normal[0] * sun.air[0] + normal[1] * sun.air[1] + normal[2] * sun.air[2])
      return { irradiance: sky.watts * cosine * shade, flat: sky.watts * cosine * shade, focus: 1, swell: 1, shade, depth, medium: 'air' }
    }
    const w = sun.water, ex = x + w[0] / w[1] * depth, ez = z + w[2] / w[1] * depth
    const g = sea.swell, fu = ex / g.spacing, fv = ez / g.spacing
    const at = (data, a, b) => sampleGrid(data, g.size, a, b)
    const s0x = at(g.slopeX, fu, fv), s0z = at(g.slopeZ, fu, fv)
    const exx = (at(g.slopeX, fu + 1, fv) - s0x) / g.spacing, exz = (at(g.slopeZ, fu + 1, fv) - s0z) / g.spacing
    const ezx = (at(g.slopeX, fu, fv + 1) - s0x) / g.spacing, ezz = (at(g.slopeZ, fu, fv + 1) - s0z) / g.spacing
    const shiftX = m[0] * s0x + m[1] * s0z, shiftZ = m[2] * s0x + m[3] * s0z
    const a = 1 + depth * (m[0] * exx + m[1] * exz), b = depth * (m[0] * ezx + m[1] * ezz)
    const c = depth * (m[2] * exx + m[3] * exz), d = 1 + depth * (m[2] * ezx + m[3] * ezz)
    const swell = Math.min(1.8, Math.max(.55, 1 / Math.max(a * d - b * c, .3)))
    const mx = ex - depth * shiftX, mz = ez - depth * shiftZ
    const layers = [0, 1, 2].map(k => caustics.sample(k, mx, mz))
    const focus = layerMix(layers, depth, depths) * swell
    let shade = 1
    for (const s of spheres) shade *= sphereShadow(p, w, s)
    const cosine = Math.max(0, normal[0] * w[0] + normal[1] * w[1] + normal[2] * w[2])
    const flat = sky.watts * sun.beam * beamAttenuation(depth, sun) * cosine * shade
    return { irradiance: flat * focus, flat, focus, swell, layers, shade, depth, medium: 'water', map: [mx, mz] }
  }
}
