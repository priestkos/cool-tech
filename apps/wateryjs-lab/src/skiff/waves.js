// The same deterministic components drive hull buoyancy and the rendered
// surface. All lengths are in metres, time in seconds and Y points up.
import { angularFrequency } from '../wind-spectrum.js'

const tau = 2 * Math.PI

export function mulberry(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const fract = x => x - Math.floor(x)
export const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Same hash and value noise as the shader (precision differs slightly).
export function hash12(x, y) {
  let a = fract(x * 0.1031), b = fract(y * 0.1031), c = fract(x * 0.1031)
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33)
  a += d; b += d; c += d
  return fract((a + b) * c)
}
export function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const a = hash12(ix, iy), b = hash12(ix + 1, iy), c = hash12(ix, iy + 1), d = hash12(ix + 1, iy + 1)
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy
}

/**
 * @param {object} o
 * @param {number} o.seed
 * @param {number[]} o.wind unit vector (x,z) the waves travel along
 * @param {number} [o.count] components (≤ 28)
 * @param {number} [o.slope] RMS slope of the open water
 * @param {object} [o.shelter] {origin:[x,z], axis:[x,z], from, to, calm}: amplitude
 *   rises from `calm` to 1 between the distances `from` and `to` along `axis`.
 * @param {number} [o.gust] relative amplitude of the slow drifting gust field
 * @param {number} [o.bend] metres of smooth phase-coordinate displacement
 */
export function createWaves({ seed = 1, wind = [0, 1], count = 22, slope = 0.12, shelter = null, gust = 0.45, bend = 1.6 } = {}) {
  if (!Number.isInteger(count) || count < 4 || count > 28) throw new RangeError('Use 4–28 wave components')
  const random = mulberry(seed ^ 0x51f15e)
  const heading = Math.atan2(wind[0], wind[1])
  // Stratify the visible wavelengths logarithmically and distribute their
  // directions across the wind. Short waves spread into a wider fan. No
  // rejection loop, so the cost and random numbers per component are fixed.
  const raw = []
  const turn = random()
  for (let j = 0; j < count; j++) {
    const octave = (j + .15 + .7 * random()) / count
    const lambda = 9 * Math.exp(-4.75 * octave)
    const k = tau / lambda
    const across = 2 * fract(turn + j * .61803398875 + .14 * (random() - .5)) - 1
    const angle = heading + Math.asin(across) * (.72 + .62 * octave)
    const steep = (1 - .41 * octave) * (.88 + .24 * random())
    raw.push({lambda, k, angle, steep, phase:random()*tau})
  }
  const rms = Math.sqrt(raw.reduce((s, c) => s + c.steep * c.steep / 2, 0))
  const components = raw.map(c => {
    const s = c.steep * slope / rms
    return Object.freeze({ dx: Math.sin(c.angle), dz: Math.cos(c.angle), k: c.k, lambda: c.lambda,
      amplitude: s / c.k, steep: s, omega: angularFrequency(c.k), phase: c.phase })
  })
  const sh = shelter ? { ox: shelter.origin[0], oz: shelter.origin[1], ax: shelter.axis[0], az: shelter.axis[1],
    from: shelter.from, to: shelter.to, calm: shelter.calm } : null
  const gx = -wind[0] * 0.6 / 38, gz = -wind[1] * 0.6 / 38

  /** Amplitude factor: shelter of the channel and slow drifting gusts. */
  function gain(x, z, t) {
    const open = sh ? sh.calm + (1 - sh.calm) * smoothstep(sh.from, sh.to, (x - sh.ox) * sh.ax + (z - sh.oz) * sh.az) : 1
    const n = valueNoise(x / 38 + gx * t, z / 38 + gz * t)
    return open * (1 - gust * 0.5 + gust * n)
  }
  // A static, smooth displacement of the phase coordinates (±0.8 m over
  // ~9 m) bends every crest a little differently, so a finite set of
  // components never reads as parallel stripes. Shared with the shader.
  const warpX = (x, z) => x + bend * (valueNoise(x * 0.11 + 1.7, z * 0.11 + 1.7) - 0.5)
  const warpZ = (x, z) => z + bend * (valueNoise(x * 0.11 + 7.3, z * 0.11 + 7.3) - 0.5)
  function heightAt(x, z, t) {
    const px = warpX(x, z), pz = warpZ(x, z)
    let h = 0
    for (const c of components) h += c.amplitude * Math.cos(c.k * (c.dx * px + c.dz * pz) - c.omega * t + c.phase)
    return h * gain(x, z, t)
  }
  function slopeAt(x, z, t, out = { x: 0, z: 0 }) {
    const px = warpX(x, z), pz = warpZ(x, z)
    let sx = 0, sz = 0
    for (const c of components) {
      const s = -c.amplitude * c.k * Math.sin(c.k * (c.dx * px + c.dz * pz) - c.omega * t + c.phase)
      sx += s * c.dx; sz += s * c.dz
    }
    const g = gain(x, z, t)
    out.x = sx * g; out.z = sz * g
    return out
  }
  const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(+v.toPrecision(7))).replace(/^(-?)\./, '$10.')
  /** Dialect code: waveGain(p,t) and waveField(p,t,footprint,gain) -> (dh/dx, dh/dz, laplacian, unresolved slope variance). */
  function shader() {
    const lines = ['vec4 waveField(vec2 p, float t, float fp, float g) {',
      '  vec2 q = p + (vec2(valueNoise(p * 0.11 + 1.7), valueNoise(p * 0.11 + 7.3)) - 0.5) * ' + f(bend) + ';',
      '  vec4 acc = vec4(0.0, 0.0, 0.0, 0.0);', '  float ph = 0.0;', '  float sn = 0.0;', '  float cs = 0.0;', '  float w = 0.0;']
    for (const c of components) {
      const kx = c.k * c.dx, kz = c.k * c.dz, a = c.amplitude
      lines.push('  w = 1.0 - smoothstep(0.16, 0.42, fp * ' + f(1 / c.lambda) + ');',
        '  ph = q.x * ' + f(kx) + ' + q.y * ' + f(kz) + ' - t * ' + f(c.omega) + ' + ' + f(c.phase) + ';',
        '  sn = sin(ph) * w;', '  cs = cos(ph) * w;',
        '  acc = acc + vec4(sn * ' + f(-a * kx) + ', sn * ' + f(-a * kz) + ', cs * ' + f(-a * c.k * c.k) + ', (1.0 - w * w) * ' + f(c.steep * c.steep * 0.5) + ');')
    }
    lines.push('  return acc * vec4(g, g, g, g * g);', '}')
    const gainCode = ['float waveGain(vec2 p, float t) {',
      sh ? '  float opn = ' + f(sh.calm) + ' + ' + f(1 - sh.calm) + ' * smoothstep(' + f(sh.from) + ', ' + f(sh.to) + ', (p.x - ' + f(sh.ox) + ') * ' + f(sh.ax) + ' + (p.y - ' + f(sh.oz) + ') * ' + f(sh.az) + ');'
        : '  float opn = 1.0;',
      '  float n = valueNoise(vec2(p.x / 38.0 + ' + f(gx) + ' * t, p.y / 38.0 + ' + f(gz) + ' * t));',
      '  return opn * (' + f(1 - gust * 0.5) + ' + ' + f(gust) + ' * n);', '}']
    return gainCode.join('\n') + '\n' + lines.join('\n') + '\n'
  }
  // Integrate the same displacements on a spatially adaptive vertex grid.
  // Shorter waves remain in the fragment slope spectrum.
  function geometryShader() {
    const lines = ['float swellAt(vec2 p, float t, float pitch) {',
      '  vec2 q = p + (vec2(valueNoise(p * 0.11 + 1.7), valueNoise(p * 0.11 + 7.3)) - 0.5) * ' + f(bend) + ';',
      '  float y = 0.0;']
    for (const { lambda,k,dx,dz,omega,phase,amplitude } of components) {
      if (lambda < .24) continue
      lines.push('  y = y + ' + f(amplitude) + ' * (1.-smoothstep(.19,.42,pitch*' + f(1/lambda) +
        '))*cos(dot(q,vec2(' + f(k*dx) + ',' + f(k*dz) + '))-t*' + f(omega) + '+' + f(phase) + ');')
    }
    return shader().split('vec4 waveField')[0] + lines.join('\n') + '\n  return y * waveGain(p,t);\n}\n'
  }
  return Object.freeze({ components, wind: [...wind], gain, heightAt, slopeAt, shader, geometryShader,
    rmsSlope: Math.sqrt(components.reduce((s, c) => s + c.steep * c.steep / 2, 0)) })
}

/** Shared dialect noise used by waveGain (matches hash12/valueNoise above). */
export const noiseCode = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.x, p.y, p.x) * 0.1031);
  float d = dot(p3, vec3(p3.y, p3.z, p3.x) + 33.33);
  vec3 q3 = p3 + d;
  return fract((q3.x + q3.y) * q3.z);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`
