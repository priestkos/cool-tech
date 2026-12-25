// Lagoon optics in metres. Radiance is linear; the sun's direct normal
// irradiance is a render unit `sun.irradiance`, reported physically as
// `sun.watts` W/m². The same formulas run in the shaders (GLSL and WGSL).
export const ior = 1.333

// Clear, shallow, sand-floored sea water. Absorption follows pure water
// reduced to linear RGB (red ~600 nm), scattering is weak and strongly
// forward peaked. Kd is the diffuse attenuation of downwelling light.
export const lagoonWater = Object.freeze({
  absorption: Object.freeze([.368, .098, .049]),
  scattering: .107,
  anisotropy: .842,
  diffuse: Object.freeze([.24, .12, .085])
})

export const lagoonSky = Object.freeze({
  sun: Object.freeze([1, .956, .875]),
  irradiance: 2.84,
  watts: 1000,
  ambient: Object.freeze([.251, .495, .682]),
  bounce: .32,
  zenith: Object.freeze([.14, .29, .54]),
  horizon: Object.freeze([.56, .64, .72]),
  haze: 395
})

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2])
  if (!(l > 1e-12)) throw new RangeError('Expected a non-zero vector')
  return [v[0] / l, v[1] / l, v[2] / l]
}

// GLSL semantics: incident i, normal n facing i, eta = n1/n2. Null on TIR.
export function refract(i, n, eta) {
  const c = dot(n, i), k = 1 - eta * eta * (1 - c * c)
  if (k < 0) return null
  const f = eta * c + Math.sqrt(k)
  return [eta * i[0] - f * n[0], eta * i[1] - f * n[1], eta * i[2] - f * n[2]]
}

// Unpolarised dielectric reflectance; ci is the cosine on the incident side.
export function fresnel(ci, eta) {
  const st = eta * eta * (1 - ci * ci)
  if (st >= 1) return 1
  const ct = Math.sqrt(1 - st)
  const rs = (eta * ci - ct) / (eta * ci + ct), rp = (ci - eta * ct) / (ci + eta * ct)
  return .5 * (rs * rs + rp * rp)
}

export const criticalAngle = Math.asin(1 / ior)

// The sun below a level surface: direction towards the sun in water, the
// Fresnel transmittance and the ratio that converts the direct normal
// irradiance in air to the normal irradiance of the refracted beam.
export function sunBelow(sun) {
  const s = normalize(sun)
  if (s[1] <= .05) throw new RangeError('The lagoon study needs the sun above the horizon')
  const r = refract([-s[0], -s[1], -s[2]], [0, 1, 0], 1 / ior)
  const water = [-r[0], -r[1], -r[2]]
  const transmittance = 1 - fresnel(s[1], 1 / ior)
  return { air: s, water, cosAir: s[1], cosWater: water[1], transmittance, beam: transmittance * s[1] / water[1] }
}

// Horizontal offset per metre of depth of a refracted sun ray through a
// surface with slopes (gx, gz), relative to the level surface.
export function displacement(sun, gx, gz, out = [0, 0]) {
  const s = sun.air, l = Math.hypot(gx, 1, gz)
  const r = refract([-s[0], -s[1], -s[2]], [-gx / l, 1 / l, -gz / l], 1 / ior)
  out[0] = r[0] / -r[1] + sun.water[0] / sun.water[1]
  out[1] = r[2] / -r[1] + sun.water[2] / sun.water[1]
  return out
}

// d(offset)/d(slope), the linear response used for the swell in the shader.
export function swellMatrix(sun, e = 1e-4) {
  const a = displacement(sun, e, 0), b = displacement(sun, -e, 0), c = displacement(sun, 0, e), d = displacement(sun, 0, -e)
  return [(a[0] - b[0]) / (2 * e), (c[0] - d[0]) / (2 * e), (a[1] - b[1]) / (2 * e), (c[1] - d[1]) / (2 * e)]
}

// ∫0^L exp(-x s) ds, guarded as in the shader.
export const segment = (x, length) => { const s = Math.max(x, 1e-3); return (1 - Math.exp(-s * length)) / s }

// Radiance gathered along a sight line through water from a start at depth
// z (metres below the level), direction d (unit, Y up) and length L, per
// channel: single scattering of the attenuated sun beam with a
// Henyey-Greenstein/isotropic phase, plus a multiple-scattering term of the
// diffuse light field with reduced scattering b′ = b(1-g) for both the
// source and the extinction a + b′ along the same
// optical path. Mirrors lgWater in the shaders.
export function inscatter(z, d, length, sun, water = lagoonWater, sky = lagoonSky) {
  const g = water.anisotropy, cs = dot(d, sun.water), mu = sun.cosWater
  const hg = (1 - g * g) / (4 * Math.PI * Math.max(1 + g * g - 2 * g * cs, 1e-4) ** 1.5)
  const phase = (1 / (4 * Math.PI)) * .45 + hg * .55
  const out = [0, 0, 0], transmittance = [0, 0, 0]
  for (let c = 0; c < 3; c++) {
    const a = water.absorption[c], b = water.scattering, k = water.diffuse[c], ext = a + b
    const kb = k / mu
    const beam = sky.sun[c] * sky.irradiance * sun.beam * Math.exp(-kb * z)
    const diffuse = sky.ambient[c] * .92 * Math.exp(-k * z)
    const single = beam * phase * segment(ext - kb * d[1], length)
    const multi = (diffuse + beam * mu) * (.5 / Math.PI) * segment(a + b * (1 - g) - k * d[1], length)
    out[c] = b * single + b * (1 - g) * multi
    transmittance[c] = Math.exp(-ext * length)
  }
  return { radiance: out, transmittance }
}

// Luminance-weighted transmittance of the direct beam down to depth z.
export function beamAttenuation(z, sun, water = lagoonWater) {
  const w = [.2126, .7152, .0722]
  let s = 0
  for (let c = 0; c < 3; c++) s += w[c] * Math.exp(-water.diffuse[c] * z / sun.cosWater)
  return s
}
