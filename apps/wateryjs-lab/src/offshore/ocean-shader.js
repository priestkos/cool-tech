// Shader sources for the offshore water pass, generated from the sea table.
// One source in the shared dialect yields WGSL (wgslFn, WebGPURenderer) and
// GLSL ES 3.0 (ShaderMaterial, WebGLRenderer).
//
// Optics, per pixel and in linear radiance:
//  - trochoidal surface from the analytic Lagrangian tangents of every
//    component; components below about three pixels are removed and their
//    slope variance widens the sun lobe instead (no shimmer),
//  - Fresnel reflection of the sky, the sun and the hull's own box,
//  - water-leaving light from absorption a and backscatter bb: bb/(a+bb),
//    where entrained air raises bb (turquoise aerated water),
//  - forward light through thin crests, attenuated by exp(-a * path),
//  - whitecaps from the slope envelope of the wind sea; foam trails behind
//    the crest with the time since its passage and fibres by noise,
//  - exponential-squared aerial perspective toward the horizon sky.
import { lit, shaderPair } from './dialect.js'

const TAU = Math.PI * 2

export const oceanFragmentInputs = [
  ['world', 'vec3f'], ['grid', 'vec2f'],
  ['clock', 'vec4f'], ['eye', 'vec4f'], ['view', 'vec4f'], ['sun', 'vec4f'], ['light', 'vec4f'],
  ['horizon', 'vec4f'], ['zenith', 'vec4f'], ['absorb', 'vec4f'], ['scatter', 'vec4f'],
  ['foamA', 'vec4f'], ['wind', 'vec4f'], ['rect', 'vec4f'], ['finfo', 'vec4f'],
  ['hull', 'mat4x4f'], ['plan', 'vec4f'], ['plan2', 'vec4f'], ['wake', 'vec4f'], ['wake2', 'vec4f'],
  ['fieldTex', 'tex'], ['foamTex', 'tex']
]
export const oceanVertexInputs = [['p', 'vec3f'], ['clock', 'vec4f'], ['rect', 'vec4f'], ['finfo', 'vec4f'],
  ['hull', 'mat4x4f'], ['plan', 'vec4f'], ['plan2', 'vec4f'], ['wake2', 'vec4f'], ['fieldTex', 'tex']]
export const skyInputs = [['dir', 'vec3f'], ['sun', 'vec4f'], ['light', 'vec4f'], ['horizon', 'vec4f'], ['zenith', 'vec4f']]
export const sprayVertexInputs = [['corner', 'vec3f'], ['ia', 'vec4f'], ['ib', 'vec4f'], ['right', 'vec4f'], ['up', 'vec4f']]
export const sprayFragmentInputs = [['uv', 'vec2f'], ['ib', 'vec4f'], ['world', 'vec3f'], ['eye', 'vec4f'], ['view', 'vec4f'],
  ['sun', 'vec4f'], ['light', 'vec4f'], ['horizon', 'vec4f'], ['zenith', 'vec4f'],
  ['hull','mat4x4f'],['plan','vec4f'],['plan2','vec4f'],['foamTex','tex']]

const header = (name, inputs) => `fn ${name}(${inputs.map(([n, t]) => t === 'tex' || t === 'array' ? `TEX(${n})` : `${n}: ${t}`).join(', ')}) -> vec4f {`

export function paired(entry,helpers){
  const pair=shaderPair(entry,helpers)
  pair.wgsl=pair.wgsl.replaceAll('tiles: texture_2d<f32>','tiles: texture_2d_array<f32>')
    .replaceAll('FIELD','textureSampleLevel(tiles,tiles_s,st,layer,lod)')
  pair.glsl=pair.glsl.replaceAll('sampler2D tiles','sampler2DArray tiles')
    .replaceAll('FIELD','textureLod(tiles,vec3(st,float(layer)),lod)')
  return pair
}
export const footprint=`
fn seaTile(st:vec2f,layer:i32,lod:f32,TEX(tiles))->vec4f{
  return FIELD;
}
fn seaCoord(p:vec2f,step:f32,offset:vec2f,n:f32)->vec2f{
  return p*step+offset+vec2f(.5/n);
}
fn seaLod(pitch:f32,frequency:f32,n:f32)->f32{
  return max(.0,log2(max(.001,pitch*frequency*n)));
}
`

// Sky radiance. Mirrored exactly by skyRadiance() below for host fog.
export const skyHelpers = /* wgsl */`
fn seaSky(d: vec3f, sun: vec4f, light: vec4f, horizon: vec4f, zenith: vec4f) -> vec3f {
  let y: f32 = clamp(d.y, -1.0, 1.0);
  let up: f32 = max(y, 0.0);
  let haze: f32 = exp(-up * horizon.w);
  var c: vec3f = mix(zenith.rgb, horizon.rgb, haze);
  c = mix(c, horizon.rgb * 0.9, 1.0 - smoothstep(-0.3, 0.0, y));
  let mu: f32 = max(dot(d, sun.xyz), 0.0);
  let glow: f32 = zenith.w * (0.55 * pow(mu, 5.0) + 0.75 * pow(mu, 42.0)) * (0.45 + 0.55 * haze);
  c = c + light.rgb * glow;
  return c;
}
`

export function skyRadiance(d, o) {
  const y = Math.max(-1, Math.min(1, d[1])), up = Math.max(y, 0)
  const haze = Math.exp(-up * o.horizon[3])
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  const below = 1 - ss(-0.3, 0, y)
  const mu = Math.max(0, d[0] * o.sun[0] + d[1] * o.sun[1] + d[2] * o.sun[2])
  const glow = o.zenith[3] * (0.55 * mu ** 5 + 0.75 * mu ** 42) * (0.45 + 0.55 * haze)
  return [0, 1, 2].map(i => {
    let c = o.zenith[i] + (o.horizon[i] - o.zenith[i]) * haze
    c = c + (o.horizon[i] * 0.9 - c) * below
    return c + o.light[i] * glow
  })
}

const fieldHelpers = /* wgsl */`
fn seaFieldEdge(uv: vec2f) -> f32 {
  let e: vec2f = min(uv, vec2f(1.0) - uv);
  return smoothstep(0.0, 0.07, min(e.x, e.y));
}
fn seaFieldH(c: vec4f, range: f32) -> f32 {
  return ((c.x * 65280.0 + c.y * 255.0) / 65535.0 * 2.0 - 1.0) * range;
}
fn seaFieldHeight(x0: vec2f, rect: vec4f, finfo: vec4f, TEX(fieldTex)) -> f32 {
  let uv: vec2f = (x0 - rect.xy) * rect.zw;
  let c: vec4f = SAMPLE(fieldTex, uv, 0.0);
  return seaFieldH(c, finfo.x) * seaFieldEdge(uv);
}
fn seaHalfBreadth(x: f32, plan: vec4f, plan2: vec4f) -> f32 {
  let u: f32 = clamp((x - plan.z) / (plan.x - plan.z), 0.0, 1.0);
  var b: f32 = plan.y * sqrt(max(0.0, 1.0 - pow(u, plan.w)));
  let v: f32 = clamp((x + plan.x) / max(0.000001, plan2.x), 0.0, 1.0);
  b = b * (0.86 + 0.14 * sqrt(v));
  return b;
}
// Steady wave system of the passage (frame of the ship, speed U): stagnation
// bulge at the stem (head U^2/2g), the first crest and trough along the
// entrance at the transverse wavelength 2 pi U^2/g, the stern hollow.
fn seaBowWave(lp: vec3f, plan: vec4f, plan2: vec4f, speed: f32) -> f32 {
  let hb: f32 = seaHalfBreadth(clamp(lp.x, -plan.x, plan.x), plan, plan2);
  let side: f32 = max(abs(lp.z) - hb, 0.0);
  let ahead: f32 = max(lp.x - plan.x, 0.0);
  let behind: f32 = max(-plan.x - lp.x, 0.0);
  let d: f32 = sqrt(side * side + ahead * ahead * 1.6);
  let s: f32 = max(plan.x - lp.x, 0.0);
  let k0: f32 = 9.81 / max(speed * speed, 0.25);
  let head: f32 = speed * speed / 19.62;
  let bow: f32 = head * (1.05 * exp(-s / 4.5) + 0.42 * cos(k0 * s * 0.93 + 0.35) * exp(-s / 15.0)) * exp(-d / 2.3);
  let stern: f32 = -head * 0.55 * exp(-(lp.x + plan.x) * (lp.x + plan.x) / 18.0) * exp(-sqrt(side * side + behind * behind * 0.4) / 3.2);
  return (bow + stern) * smoothstep(0.0, 0.5, speed);
}
`

const fragmentHelpers = /* wgsl */`
fn seaFieldShade(x0: vec2f, rect: vec4f, finfo: vec4f, TEX(fieldTex)) -> vec4f {
  let uv: vec2f = (x0 - rect.xy) * rect.zw;
  let e: f32 = seaFieldEdge(uv);
  let c: vec4f = SAMPLE(fieldTex, uv, 0.0);
  let hxp: f32 = seaFieldH(SAMPLE(fieldTex, uv + vec2f(finfo.y, 0.0), 0.0), finfo.x);
  let hxm: f32 = seaFieldH(SAMPLE(fieldTex, uv - vec2f(finfo.y, 0.0), 0.0), finfo.x);
  let hzp: f32 = seaFieldH(SAMPLE(fieldTex, uv + vec2f(0.0, finfo.z), 0.0), finfo.x);
  let hzm: f32 = seaFieldH(SAMPLE(fieldTex, uv - vec2f(0.0, finfo.z), 0.0), finfo.x);
  let g: f32 = e / (2.0 * finfo.w);
  return vec4f((hxp - hxm) * g, (hzp - hzm) * g, c.z * 1.6 * e, c.w * 1.6 * e);
}
// Gradient of the steady bow wave in world XZ by central differences.
fn seaBowSlope(x0: vec2f, hull: mat4x4f, plan: vec4f, plan2: vec4f, speed: f32) -> vec2f {
  let e: f32 = 0.2;
  let px: f32 = seaBowWave((hull * vec4f(x0.x + e, 0.0, x0.y, 1.0)).xyz, plan, plan2, speed);
  let mx: f32 = seaBowWave((hull * vec4f(x0.x - e, 0.0, x0.y, 1.0)).xyz, plan, plan2, speed);
  let pz: f32 = seaBowWave((hull * vec4f(x0.x, 0.0, x0.y + e, 1.0)).xyz, plan, plan2, speed);
  let mz: f32 = seaBowWave((hull * vec4f(x0.x, 0.0, x0.y - e, 1.0)).xyz, plan, plan2, speed);
  return vec2f(px - mx, pz - mz) / (2.0 * e);
}
fn seaInside(lp: vec3f, plan: vec4f, plan2: vec4f) -> f32 {
  let inX: f32 = step(-plan.x + plan2.y, lp.x) * step(lp.x, plan.x - plan2.y);
  let hb: f32 = seaHalfBreadth(lp.x, plan, plan2) - plan2.y;
  // Below the design waterline the sides taper into the keel.
  // Let the true depth buffer cover this region. A rectangular discard
  // all the way down would punch a window to the sky under the stern.
  return inX * step(abs(lp.z), hb) * step(lp.y, plan2.z) * step(max(0.0,plan2.w),lp.y);
}
fn seaBox(o: vec3f, d: vec3f, lo: vec3f, hi: vec3f) -> f32 {
  let sg: vec3f = step(vec3f(0.0), d) * 2.0 - vec3f(1.0);
  let inv: vec3f = vec3f(1.0) / (d + sg * 0.00001);
  let t0: vec3f = (lo - o) * inv;
  let t1: vec3f = (hi - o) * inv;
  let tn: vec3f = min(t0, t1);
  let tf: vec3f = max(t0, t1);
  let a: f32 = max(max(tn.x, tn.y), tn.z);
  let b: f32 = min(min(tf.x, tf.y), tf.z);
  // Rays that only clip a corner fade, so no edge of the box shows.
  return smoothstep(0.0, 3.0, b - max(a, 0.0));
}
fn seaWedgeArm(r: vec2f, u: vec2f, pr: vec2f, side: f32, k: f32, amp: f32, foot: f32) -> vec4f {
  let d: vec2f = u * 0.9428 + pr * (side * 0.3333);
  let n: vec2f = vec2f(-d.y, d.x);
  let a: f32 = dot(r, d);
  let c: f32 = dot(r, n);
  let w: f32 = 0.9 + 0.11 * max(a, 0.0);
  let env: f32 = exp(-(c * c) / (w * w)) * smoothstep(-1.0, 4.0, a) * exp(-max(a, 0.0) / 52.0) / sqrt(1.0 + 0.12 * max(a, 0.0));
  let e: vec2f = u * 0.5774 + pr * (side * 0.8165);
  let kd: f32 = k * 3.0;
  let ph: f32 = kd * dot(r, e);
  let fl: f32 = 1.0 - smoothstep(0.5, 1.4, kd * foot);
  let s: f32 = sin(ph);
  let A: f32 = amp * env;
  let crest: f32 = smoothstep(0.2, 0.95, cos(ph) * 0.5 + 0.5);
  return vec4f(-A * kd * e.x * s * fl, -A * kd * e.y * s * fl, env * crest * exp(-max(a, 0.0) / 30.0), env);
}
fn seaWedge(p: vec2f, wake: vec4f, wake2: vec4f, foot: f32) -> vec4f {
  let u: vec2f = wake.zw;
  let pr: vec2f = vec2f(-u.y, u.x);
  let r: vec2f = p - wake.xy;
  let k0: f32 = 9.81 / max(wake2.x * wake2.x, 0.25);
  // Diverging arms start at the bow shoulders, wake2.w either side of the stem.
  let a1: vec4f = seaWedgeArm(r - pr * wake2.w, u, pr, 1.0, k0, wake2.y, foot);
  let a2: vec4f = seaWedgeArm(r + pr * wake2.w, u, pr, -1.0, k0, wake2.y, foot);
  // Transverse waves inside the wedge.
  let al: f32 = dot(r, u);
  let lat: f32 = abs(dot(r, pr));
  let inW: f32 = smoothstep(0.0, 6.0, al) * (1.0 - smoothstep(0.3, 0.36, lat / max(al, 0.001))) * exp(-max(al, 0.0) / 40.0);
  let flT: f32 = 1.0 - smoothstep(0.5, 1.4, k0 * foot);
  let At: f32 = wake2.y * 0.6 * inW / sqrt(1.0 + 0.1 * max(al, 0.0)) * flT;
  let st: f32 = sin(k0 * al);
  let foam: f32 = (a1.z + a2.z) * wake2.z;
  return vec4f(a1.x + a2.x - At * k0 * u.x * st, a1.y + a2.y - At * k0 * u.y * st, foam, (a1.w + a2.w) * 0.35 * wake2.z);
}
`

function waveLines(sea, mode, { lag = 4.2 } = {}) {
  const T = sea.table, out = []
  const n = mode === 'vertex' ? T.geometric : T.count
  for (let i = 0; i < n; i++) {
    const k = T.k[i], a = T.a[i], kx = T.kx[i], kz = T.kz[i], q = T.q[i], g = T.group[i]
    const ux = kx / k, uz = kz / k, lambda = TAU / k
    out.push(`th = ${lit(kx)} * x0.x + ${lit(kz)} * x0.y - ${lit(T.W[i])} * t + ${lit(T.phase[i] % TAU)};`)
    if (mode === 'vertex') {
      // Displace only where the grid resolves at least ~5.5 vertices per wavelength.
      out.push(`fl = 1.0 - smoothstep(${lit(lambda / 9)}, ${lit(lambda / 5.5)}, sp);`)
      out.push(`d = d + vec3f(${lit(-q * a * ux)} * sin(th), ${lit(a)} * cos(th), ${lit(-q * a * uz)} * sin(th)) * fl;`)
      continue
    }
    out.push(`s = sin(th); c = cos(th); fl = 1.0 - smoothstep(${lit(0.55 / k)}, ${lit(1.3 / k)}, foot);`)
    out.push(`hx = hx + ${lit(-a * kx)} * s * fl; hz = hz + ${lit(-a * kz)} * s * fl;`)
    if (g < 3) {
      const f = -q * a * k
      out.push(`jxx = jxx + ${lit(f * ux * ux)} * c * fl; jzz = jzz + ${lit(f * uz * uz)} * c * fl; jxz = jxz + ${lit(f * ux * uz)} * c * fl; ht = ht + ${lit(a)} * c;`)
    }
    out.push(`lost = lost + ${lit(0.5 * (a * k) ** 2)} * (1.0 - fl * fl);`)
    if (g === 1 || g === 2) out.push(`zr = zr + ${lit(a * k)} * c; zi = zi + ${lit(a * k)} * s;`)
    if (g === 1) {
      out.push(`th = th + ${lit((T.w[i] * lag) % TAU)}; er = er + ${lit(a * k)} * cos(th); ei = ei + ${lit(a * k)} * sin(th);`)
    }
  }
  return out.join('\n  ')
}

// RMS slope of the breaking band (wind sea + chop), for foam thresholds.
export function breakingSlope(sea) {
  if(sea.spectrum)return Math.sqrt(sea.spectrum.stats.slope2)
  const T = sea.table
  let v = 0
  for (let i = 0; i < T.count; i++) if (T.group[i] === 1 || T.group[i] === 2) v += 0.5 * (T.a[i] * T.k[i]) ** 2
  return Math.sqrt(v)
}

export function oceanShaders(sea, options = {}) {
  const spectral = Boolean(sea && sea.spectrum)
  const vertexInputs = spectral
    ? [...oceanVertexInputs, ['spectrumGrid', 'vec4f'], ['tiles', 'array']]
    : [...oceanVertexInputs]
  const fragmentInputs = spectral
    ? [...oceanFragmentInputs, ['spectrumGrid', 'vec4f'], ['tiles', 'array']]
    : [...oceanFragmentInputs]

  const vertexWave = spectral ? `
  // Fixed ship-frame FFT cascades; texture already carries amplitude gains.
  let pitch: f32 = 0.55 * sp;
  let a: vec2f = seaCoord(x0, spectrumGrid.x, vec2f(0.0), spectrumGrid.w);
  let b: vec2f = seaCoord(x0, spectrumGrid.y, vec2f(0.0), spectrumGrid.w);
  let c: vec2f = seaCoord(x0, spectrumGrid.z, vec2f(0.0), spectrumGrid.w);
  let d: vec3f = seaTile(a, 0, seaLod(pitch, spectrumGrid.x, spectrumGrid.w), TEXARG(tiles)).xyz
    + seaTile(b, 1, seaLod(pitch, spectrumGrid.y, spectrumGrid.w), TEXARG(tiles)).xyz
    + seaTile(c, 2, seaLod(pitch, spectrumGrid.z, spectrumGrid.w), TEXARG(tiles)).xyz;` : `
  let t: f32 = clock.x;
  var d: vec3f = vec3f(0.0);
  var th: f32 = 0.0;
  var fl: f32 = 0.0;
  ${waveLines(sea, 'vertex')}
  d = d * clock.y;`

  const vertexEntry = `${header('seaVertex', vertexInputs)}
  let x0: vec2f = p.xz;
  let sp: f32 = max(p.y, 0.02);${vertexWave}
  let axis: vec2f = x0 + d.xz;
  let fh: f32 = seaFieldHeight(axis, rect, finfo, TEXARG(fieldTex));
  let bw: f32 = seaBowWave((hull * vec4f(axis.x, 0.0, axis.y, 1.0)).xyz, plan, plan2, wake2.x);
  return vec4f(x0.x + d.x, d.y + fh + bw, x0.y + d.z, 1.0);
}`

  const fragmentWave = spectral ? `
  // 9-layer packed FFT cascades: 0-2 disp+jxz, 3-5 filtered grad+jxx/jzz, 6-8 foam+variance.
  let a: vec2f = seaCoord(x0, spectrumGrid.x, vec2f(0.0), spectrumGrid.w);
  let b: vec2f = seaCoord(x0, spectrumGrid.y, vec2f(0.0), spectrumGrid.w);
  let c: vec2f = seaCoord(x0, spectrumGrid.z, vec2f(0.0), spectrumGrid.w);
  let k0: f32 = seaLod(foot, spectrumGrid.x, spectrumGrid.w);
  let k1: f32 = seaLod(foot, spectrumGrid.y, spectrumGrid.w);
  let k2: f32 = seaLod(foot, spectrumGrid.z, spectrumGrid.w);
  let h0: vec4f = seaTile(a, 0, k0, TEXARG(tiles));
  let h1: vec4f = seaTile(b, 1, k1, TEXARG(tiles));
  let h2: vec4f = seaTile(c, 2, k2, TEXARG(tiles));
  let grad0: vec4f = seaTile(a, 3, k0, TEXARG(tiles));
  let grad1: vec4f = seaTile(b, 4, k1, TEXARG(tiles));
  let grad2: vec4f = seaTile(c, 5, k2, TEXARG(tiles));
  let m0: vec4f = seaTile(a, 6, k0, TEXARG(tiles));
  let m1: vec4f = seaTile(b, 7, k1, TEXARG(tiles));
  let m2: vec4f = seaTile(c, 8, k2, TEXARG(tiles));
  let jac: vec4f = grad0 + grad1 + grad2;
  var hx: f32 = jac.x;
  var hz: f32 = jac.y;
  let jxx: f32 = jac.z;
  let jzz: f32 = jac.w;
  let jxz: f32 = h0.w + h1.w + h2.w;
  let ht: f32 = h0.y + h1.y + h2.y;
  let lost: f32 = max(0.0, m0.z + m1.z + m2.z - dot(grad0.xy, grad0.xy) - dot(grad1.xy, grad1.xy) - dot(grad2.xy, grad2.xy));` : `
  var th: f32 = 0.0;
  var s: f32 = 0.0;
  var c: f32 = 0.0;
  var fl: f32 = 0.0;
  var hx: f32 = 0.0;
  var hz: f32 = 0.0;
  var jxx: f32 = 0.0;
  var jzz: f32 = 0.0;
  var jxz: f32 = 0.0;
  var ht: f32 = 0.0;
  var lost: f32 = 0.0;
  var zr: f32 = 0.0;
  var zi: f32 = 0.0;
  var er: f32 = 0.0;
  var ei: f32 = 0.0;
  ${waveLines(sea, 'fragment', options)}
  hx = hx * S; hz = hz * S; jxx = jxx * S; jzz = jzz * S; jxz = jxz * S; ht = ht * S; lost = lost * S * S;`

  const foamEnvelope = spectral ? `
  // Drive crest and residual foam from cascade coverage, age and Jacobian compression.
  let det: f32 = (1.0 + jxx) * (1.0 + jzz) - jxz * jxz;
  let pinch: f32 = 1.0 - smoothstep(0.51, 0.908, det);
  let coverage: f32 = clamp(m0.x + 0.56 * m1.x + 0.24 * m2.x, 0.0, 1.0);
  let age: f32 = (m0.y + 0.56 * m1.y + 0.24 * m2.y) / max(0.006, coverage);
  let fresh: f32 = 1.0 - smoothstep(0.15, 2.2, age);
  let peak: f32 = smoothstep(0.24, 0.65, 1.0 - det) * smoothstep(-0.12, 0.48, ht);
  let crest: f32 = clamp(max(peak * 0.92, coverage * fresh * (0.62 + 0.48 * pinch)), 0.0, 1.0);
  let resid: f32 = clamp(coverage * (1.0 - 0.55 * fresh) * foamA.w, 0.0, 1.0);` : `
  // Start breaking at the compressed part of a steep group. Ramp in
  // smoothly over the last part of the preceding phase, also at wrap.
  let env: f32 = length(vec2f(zr, zi)) * S;
  let psi: f32 = atan2(zi, zr + 0.000001);
  let since: f32 = fract(-psi * 0.15915494);
  let brk: f32 = smoothstep(foamA.x, foamA.y, env);
  let shape: f32 = mix(exp(-since * foamA.z),1.0,smoothstep(0.77,1.0,since));
  let det: f32 = (1.0 + jxx) * (1.0 + jzz) - jxz * jxz;
  let pinch: f32 = 1.0-smoothstep(0.51,0.908,det);
  let crest: f32 = brk*shape*(0.54+0.56*pinch);
  let envL: f32 = length(vec2f(er, ei)) * S;
  let resid: f32 = smoothstep(foamA.x * 0.72, foamA.y, envL)*foamA.w;`

  const fragmentEntry = `${header('seaShade', fragmentInputs)}
  let x0: vec2f = grid;
  let t: f32 = clock.x;
  let S: f32 = clock.y;
  let fw: vec2f = fwidth(grid);
  // Calm water also filters what the ship passes within one shutter time (1/40 s).
  // A bright thread thinner than that stands in a pixel for one frame only.
  let foot: f32 = length(vec2f(max(max(fw.x, fw.y), 0.0005), 0.025 * clock.z * wake2.x));${fragmentWave}

  // Local hull disturbance (pile-up, reflection, wash) and the steady wedge.
  let fs: vec4f = seaFieldShade(world.xz, rect, finfo, TEXARG(fieldTex));
  let wk: vec4f = seaWedge(x0, wake, wake2, foot);
  let bs: vec2f = seaBowSlope(world.xz, hull, plan, plan2, wake2.x);
  // Advect surface films in the ship-relative current. The small slope
  // bands also propagate along the wind. Their mip footprints are in metres.
  // Seen from above, a steep front has no length for its pattern: foam would
  // smear into upright streaks. Outside the hull, length down the face counts
  // as length across the film, so the pattern wraps over the crest.
  let lh: vec3f = (hull * vec4f(world, 1.0)).xyz;
  let off: vec2f = normalize(vec2f(max(lh.x - plan.z, 0.0) / (plan.x - plan.z) * 0.8 + 0.001, lh.z / plan.y));
  let outward: vec2f = vec2f(hull[0].x * off.x + hull[0].z * off.y, hull[2].x * off.x + hull[2].z * off.y);
  let m: vec2f = x0 - wind.zw * t + fs.xy*0.42 - outward * (0.62 * seaFieldHeight(world.xz, rect, finfo, TEXARG(fieldTex)));
  let wd: vec2f = wind.xy;
  let along: f32 = dot(m, wd);
  let across: f32 = dot(m, vec2f(-wd.y, wd.x));
  let band: vec2f = vec2f(along,across);
  // Calm water reads its films from coarser levels: the fine veins go, the
  // broad foam they sit in stays.
  // Fresh foam at the hull keeps its torn edges.
  let calm: f32 = clock.z * (1.0 - 0.8 * smoothstep(0.12, 0.5, fs.z));
  let lodA: f32 = max(2.6 * calm, log2(foot * 256.0 / 8.5));
  let lodB: f32 = max(2.0 * calm, log2(foot * 256.0 / 13.0));
  let lodC: f32 = max(2.6 * calm, log2(foot * 256.0 / 3.2));
  let nB: vec4f = SAMPLE(foamTex, m/13.0+vec2f(0.37,0.71),lodB);
  let shear: vec2f = vec2f(0.58*m.x + 0.82*m.y,0.82*m.x-0.58*m.y);
  let longNoise: vec4f = SAMPLE(foamTex, shear/vec2f(58.0,24.0),max(0.0,log2(foot*10.67)));
  let warp: vec2f = (nB.xy-vec2f(0.5))*0.49 + vec2f(longNoise.x-0.5,longNoise.y-0.5)*0.68*(1.0-0.5*calm);
  let nA: vec4f = SAMPLE(foamTex, (band+warp)/vec2f(39.0,6.35),lodA);
  let crestNoise: vec4f = SAMPLE(foamTex,(shear+warp*0.59)/vec2f(37.0,4.24),max(0.0,lodA+0.63));
  let nC: vec4f = SAMPLE(foamTex, (m+warp*0.25)/3.2+vec2f(0.11,0.53),lodC);
  let rA: vec4f = SAMPLE(foamTex, (m-wd*t*0.67+warp*0.27)/7.6, max(1.6*calm,log2(foot*256.0/7.6)));
  let rB: vec4f = SAMPLE(foamTex, vec2f(0.72*m.x+0.69*m.y,0.72*m.y-0.69*m.x)/2.75+vec2f(0.064,0.113)*t,lodC);
  let shortH: vec2f = ((rA.xy-vec2f(0.5))*0.375+vec2f(0.72*rB.x-0.69*rB.y-0.015,0.69*rB.x+0.72*rB.y-0.705)*0.24)*S*(1.0-0.45*calm);

  hx = hx + fs.x + wk.x + bs.x + shortH.x;
  hz = hz + fs.y + wk.y + bs.y + shortH.y;
  let tx: vec3f = vec3f(1.0 + jxx, hx, jxz);
  let tz: vec3f = vec3f(jxz, hz, 1.0 + jzz);
  var n: vec3f = normalize(cross(tz, tx));
  let V: vec3f = normalize(eye.xyz - world);
  let nv0: f32 = dot(n, V);
  n = normalize(n + V * max(0.0, 0.03 - nv0));
  let nv: f32 = max(dot(n, V), 0.001);
${foamEnvelope}
  let streak: f32 = smoothstep(0.38,0.77,nA.z*0.78+nB.z*0.22);
  let fibres: f32 = 0.29*nC.z+0.14*nB.z+0.24*nA.z+0.28*crestNoise.z+0.05*nC.w;
  let loose: f32 = 0.27*(1.0-calm)*(1.0-smoothstep(0.0,0.07,foot))*(nC.w-0.43);
  let shred: f32 = smoothstep(0.32,0.77,crestNoise.z+0.27*(nB.z-0.5));
  let climb: f32 = smoothstep(0.055,0.38,1.0-det);
  let ribbon: f32 = clamp(crest*(0.22+0.36*shred+0.28*streak)+pinch*shred*0.25+resid*streak*0.46,0.0,1.0);
  let hullFilm: f32 = clamp(fs.z*(0.18+0.53*nB.z+0.31*shred)+wk.z*0.72,0.0,1.0);
  let bands: f32 = streak*smoothstep(0.06,0.57,pinch+resid)+shred*climb*longNoise.z;
  let cover: f32 = 1.0-(1.0-ribbon)*(1.0-hullFilm);
  let soft: f32 = 0.112+smoothstep(0.03,0.42,foot)*0.19+0.09*calm;
  let threshold: f32 = 0.49-(1.82+0.75*hullFilm)*(fibres-0.47)-loose;
  let striae: f32 = smoothstep(0.45,0.76,nA.z+(nC.z-0.5)*0.19)*smoothstep(0.30,0.80,longNoise.z);
  let foam: f32 = clamp(cover*(0.124+0.18*streak)+smoothstep(threshold-soft,threshold+soft,cover)*smoothstep(0.035,0.43,cover)*0.52+(0.22*bands+0.16*striae)*(1.0-0.7*calm),0.0,1.0);
  let air: f32 = clamp(fs.w+wk.w*0.69+crest*0.44+resid*streak*0.24,0.0,1.45);

  // Illumination.
  let L: vec3f = sun.xyz;
  let skyAmb: vec3f = (zenith.rgb * 0.62 + horizon.rgb * 0.38) * light.w;
  let sunRad: vec3f = light.rgb * sun.w;
  let Ed: vec3f = skyAmb + sunRad * max(L.y, 0.0) * 0.55;

  // Reflection: sky, horizon for downward rays, the hull for rays that meet it.
  let F: f32 = 0.02 + 0.98 * pow(clamp(1.0 - nv, 0.0, 1.0), 5.0);
  var R: vec3f = reflect(-V, n);
  var down: f32 = 0.0;
  if (R.y < 0.0) {
    down = clamp(-R.y * 4.0, 0.0, 1.0);
    R = normalize(vec3f(R.x, 0.002, R.z));
  }
  var refl: vec3f = seaSky(R, sun, light, horizon, zenith);
  refl = mix(refl, horizon.rgb * 0.55, down * 0.6);
  let lo: vec3f = (hull * vec4f(world, 1.0)).xyz;
  let ld: vec3f = (hull * vec4f(R, 0.0)).xyz;
  let hitH: f32 = seaBox(lo, ld, vec3f(-plan.x, -1.0, -plan.y - 0.3), vec3f(plan.x, plan2.z, plan.y + 0.3));
  let hitS: f32 = seaBox(lo, ld, vec3f(plan.x * 0.2, plan2.z, -plan.y * 0.8), vec3f(plan.x * 0.76, plan2.z + 7.5, plan.y * 0.8));
  // A soft broken hull reflection and a darker pool beneath the overhang.
  let clearance: f32 = length(vec2f(max(abs(lo.z)-seaHalfBreadth(lo.x,plan,plan2),0.0),max(0.0,abs(lo.x)-plan.x)));
  let contact: f32 = exp(-clearance*0.63);
  let hullLight: vec3f = skyAmb*mix(0.075,0.28,rA.z);
  refl = mix(refl, hullLight, hitH*(0.67+0.30*contact)*mix(1.0,exp(-clearance*0.05),calm));
  refl = mix(refl, skyAmb * 0.46, hitS * (1.0 - hitH)*0.82);

  // Sun lobe widened by the filtered slope variance and the overcast disc.
  let H: vec3f = normalize(L + V);
  let nh: f32 = max(dot(n, H), 0.0);
  let a2: f32 = clamp(0.0035 + 2.0 * lost, 0.0035, 0.6) + scatter.w;
  let dn: f32 = nh * nh * (a2 - 1.0) + 1.0;
  let D: f32 = a2 / (3.14159265 * dn * dn);
  let Fh: f32 = 0.02 + 0.98 * pow(clamp(1.0 - dot(H, V), 0.0, 1.0), 5.0);
  let spec: vec3f = sunRad * min(D * Fh * max(dot(n, L), 0.0) / (4.0 * nv * max(dot(n, L), 0.05) + 0.02), 40.0);

  // Water-leaving light: backscatter over absorption plus scattering; air adds white bb.
  let bb: vec3f = scatter.rgb + vec3f(0.016, 0.029, 0.035) * air;
  let ratio: vec3f = bb / (absorb.rgb + bb);
  let hn: f32 = clamp(ht / max(absorb.w, 0.1), -1.0, 1.5);
  let crestL: f32 = smoothstep(0.05, 1.1, hn);
  var up: vec3f = ratio * Ed * (0.27 + 0.32 * crestL);
  // Forward light through thin crests toward the viewer.
  let Lh: vec2f = normalize(L.xz + vec2f(0.00001, 0.0));
  let Vh: vec2f = normalize(-V.xz + vec2f(0.00001, 0.0));
  let back: f32 = pow(max(dot(Vh, Lh), 0.0), 2.0);
  let path: f32 = mix(4.5, 0.9, crestL);
  let trans: vec3f = exp(-(absorb.rgb + scatter.rgb * 8.0) * path);
  up = up + sunRad * trans * (scatter.rgb * 7.0 + vec3f(0.01, 0.014, 0.014) * air) * (crestL * back * 0.9 + 0.08 * crestL);

  up = up + vec3f(0.023,0.108,0.145)*crestL*(0.19+0.81*pinch);
  let wall: f32 = (1.0-0.43*contact)*(0.76+0.25*rA.z+0.23*longNoise.z);
  var col: vec3f = (refl * F + up * (1.0 - F) + spec)*wall;

  // Foam: rough diffuse layer lit by sky and sun.
  let fl2: f32 = max(dot(n, L), 0.0);
  let foamCol: vec3f = vec3f(0.82, 0.86, 0.88) * (skyAmb * (0.62 + 0.38 * n.y) + sunRad * fl2 * 0.5);
  let bubble: f32 = 0.66+0.4*nC.w+0.42*nC.z;
  col = mix(col,foamCol*bubble*(0.86+0.14*wall),foam*0.90);

  // Aerial perspective toward the horizon sky along the same azimuth.
  let dist: f32 = max(dot(world - eye.xyz, view.xyz), 0.0);
  let fd: f32 = eye.w * dist;
  let fogF: f32 = 1.0 - exp(-fd * fd);
  let fogC: vec3f = seaSky(normalize(vec3f(-V.x, 0.0, -V.z) + vec3f(0.0, 0.0001, 0.0)), sun, light, horizon, zenith);
  col = mix(col, fogC, fogF);

  if (seaInside(lo, plan, plan2) > 0.5) {
    discard;
  }
  return vec4f(col, 1.0);
}`

  const skyEntry = `${header('seaSkyShade', skyInputs)}
  return vec4f(seaSky(normalize(dir), sun, light, horizon, zenith), 1.0);
}`

  const sprayVertex = `${header('sprayVertex', sprayVertexInputs)}
  let s: f32 = ia.w * 2.45;
  let stretch: f32 = 1.0 + ib.z;
  return vec4f(ia.xyz + right.xyz * ((corner.x+corner.y*ib.w)*s) + up.xyz * (corner.y * s * stretch), 1.0);
}`
  const sprayFragment = `${header('sprayShade', sprayFragmentInputs)}
  let p: vec2f = uv * 2.0 - vec2f(1.0);
  let cloudUv: vec2f = p*vec2f(0.72,0.26)+ib.y*vec2f(7.23,2.77);
  let footprint: f32 = max(0.0,log2(max(length(fwidth(cloudUv))*172.0,1.0)));
  let cloud: vec4f = SAMPLE(foamTex,cloudUv,footprint);
  let r: f32 = length(p*vec2f(1.12-0.3*p.y,1.0)+(cloud.xy-vec2f(0.5))*0.46);
  let core: f32 = (1.0-smoothstep(0.0,0.94,r))*(1.0-smoothstep(0.80,1.0,length(p)));
  let grain: f32 = 0.19 + 1.08*smoothstep(0.22,0.81,cloud.z) + 0.26*cloud.w;
  // Fade a plume as it approaches the flared bow, before the hardware
  // depth test can slice straight diagonals out of the translucent sheet.
  let lp: vec3f = (hull * vec4f(world,1.0)).xyz;
  let bow: f32 = smoothstep(plan.z,plan.x,lp.x);
  let y: f32 = max(0.0,lp.y);
  let station: f32 = lp.x-y*(0.39*bow*bow);
  let breadth: f32 = seaHalfBreadth(station,plan,plan2);
  let gap: f32 = max(abs(station)-plan.x,(abs(lp.z)-breadth-y*(0.043+bow*0.19))*clamp(0.42*breadth,0.25,1.0));
  let visibility: f32 = smoothstep(0.02,0.64,gap);
  let alpha: f32 = clamp(ib.x * core * grain * 0.71 * visibility, 0.0, 1.0);
  let V: vec3f = normalize(eye.xyz - world);
  let fwd: f32 = pow(max(dot(-V, sun.xyz), 0.0), 4.0);
  let amb: vec3f = (zenith.rgb * 0.6 + horizon.rgb * 0.4) * light.w;
  var col: vec3f = amb * 0.92 + light.rgb * sun.w * (0.22 + 1.3 * fwd) * 0.32;
  let dist: f32 = max(dot(world - eye.xyz, view.xyz), 0.0);
  let fd: f32 = eye.w * dist;
  let fogF: f32 = 1.0 - exp(-fd * fd);
  col = mix(col, seaSky(normalize(vec3f(-V.x, 0.0, -V.z) + vec3f(0.0, 0.0001, 0.0)), sun, light, horizon, zenith), fogF);
  return vec4f(col, alpha);
}`

  const build = spectral ? paired : shaderPair
  const extra = spectral ? footprint : ''
  return {
    vertex: { ...build(vertexEntry, extra + fieldHelpers), inputs: vertexInputs },
    fragment: { ...build(fragmentEntry, extra + skyHelpers + fieldHelpers + fragmentHelpers), inputs: fragmentInputs },
    sky: shaderPair(skyEntry, skyHelpers),
    sprayVertex: shaderPair(sprayVertex),
    sprayFragment: shaderPair(sprayFragment, skyHelpers + fieldHelpers)
  }
}
