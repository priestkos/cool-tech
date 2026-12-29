// Light from all around: a few colours and soft panels, baked to a blurred cube map for reflections and to nine numbers for diffuse light.
import { color, v3 } from './math.js';
import { COMMON } from './wgsl/common.js';

/**
 * Presets. Colours are sRGB; intensities multiply them. `sun` is the key light and casts the shadow.
 * `fill` (default 0.38) is how much the surroundings light matter evenly; reflections always see them in full, so low values give contrast.
 * Each has a warm and a cool side, so that form reads and shade stays coloured.
 * `background` is what the camera sees: { inner, outer } light behind the subject and the dark round it, { floor, reach } tone of the ground,
 * { haze, hazeAmount } air at the horizon, { orb: { dir, size, color, soft } } a low sun or moon, { clouds, dust } life in the air, { pool } light on the floor.
 */
export const ENVIRONMENTS = {
  studio: {
    label: 'Studio', sky: ['#b9ccff', 0.55], horizon: ['#a9aee0', 0.5], ground: ['#5c4a80', 0.45], sun: { dir: [0.76, 0.62, 0.24], color: '#ffecd2', intensity: 4.6, size: 0.075 }, fill: 0.28, background: { inner: '#8d9bd6', outer: '#272a5e', floor: '#3b3c74', reach: 0.46, haze: '#ffb59c', hazeAmount: 0.5, clouds: 0.45, dust: 0.3, pool: 0.45 },
    panels: [{ dir: [-0.9, 0.35, 0.35], size: [0.5, 1.1], color: '#a9ccff', intensity: 4.2 }, { dir: [0.75, 0.6, 0.6], size: [0.45, 0.5], color: '#fff2dd', intensity: 8 }, { dir: [0.35, 0.15, -1], size: [0.22, 1.2], color: '#ffd9b0', intensity: 7 }, { dir: [0, 1, 0.1], size: [0.9, 0.4], color: '#ffffff', intensity: 3.2 }],
  },
  dusk: {
    label: 'Dusk', sky: ['#5a5bb8', 0.75], horizon: ['#ff9a62', 1.05], ground: ['#5a2f4c', 0.45], sun: { dir: [-0.78, 0.48, 0.36], color: '#ffc08a', intensity: 4.4, size: 0.08 }, fill: 0.32, background: { inner: '#ff7d4d', outer: '#3a1c5c', floor: '#5a2458', reach: 0.5, haze: '#ffb45e', hazeAmount: 0.75, orb: { dir: [-0.42, 0.07, -1], size: 0.09, color: '#ffe0a0', intensity: 3, soft: 0.05 }, clouds: 0.9, dust: 0.5, pool: 0.35 },
    panels: [{ dir: [0.9, 0.25, 0.25], size: [0.5, 1.0], color: '#6f8bff', intensity: 3.6 }, { dir: [-0.7, 0.3, 0.7], size: [0.5, 0.4], color: '#ffb27a', intensity: 8 }, { dir: [0.1, 0.25, -1], size: [1.1, 0.18], color: '#ff6f91', intensity: 6 }],
  },
  dawn: {
    label: 'Dawn', sky: ['#9fc6ff', 0.95], horizon: ['#ffd0c2', 1.05], ground: ['#8a6a78', 0.5], sun: { dir: [0.76, 0.5, 0.34], color: '#ffdcb8', intensity: 3.8, size: 0.1 }, fill: 0.32, background: { inner: '#ffb3b0', outer: '#5f7fd0', floor: '#8c86c4', reach: 0.52, haze: '#ffe0b8', hazeAmount: 0.8, orb: { dir: [0.45, 0.10, -1], size: 0.07, color: '#fff2d2', intensity: 2.4, soft: 0.35 }, clouds: 0.9, dust: 0.35, pool: 0.3 },
    panels: [{ dir: [-0.9, 0.3, 0.2], size: [0.5, 1.0], color: '#9ad7ff', intensity: 3.6 }, { dir: [0.8, 0.35, 0.5], size: [0.5, 0.5], color: '#ffc9a0', intensity: 7 }, { dir: [-0.1, 0.3, -1], size: [0.8, 0.25], color: '#ffffff', intensity: 4.5 }],
  },
  noon: {
    label: 'Noon', sky: ['#3f8dff', 1.15], horizon: ['#cfe9ff', 1.1], ground: ['#b79a6c', 0.6], sun: { dir: [0.35, 0.9, 0.35], color: '#fff6e4', intensity: 4.8, size: 0.035 }, fill: 0.32, background: { inner: '#4aa3ff', outer: '#1450c8', floor: '#e0924e', reach: 0.6, haze: '#d6ecff', hazeAmount: 0.8, clouds: 1.2, dust: 0.1, pool: 0.25 },
    panels: [{ dir: [0.4, 0.9, 0.3], size: [0.3, 0.3], color: '#fff6e4', intensity: 9 }, { dir: [-0.9, 0.2, 0.2], size: [0.6, 0.5], color: '#ffffff', intensity: 2.2 }],
  },
  night: {
    label: 'Night', sky: ['#132a5e', 0.55], horizon: ['#1f5a72', 0.6], ground: ['#0c1626', 0.4], sun: { dir: [-0.45, 0.75, 0.35], color: '#c4e0ff', intensity: 3.3, size: 0.07 }, background: { inner: '#1c4f78', outer: '#050a20', floor: '#0a1836', reach: 0.5, haze: '#2fa89c', hazeAmount: 0.45, orb: { dir: [0.46, 0.34, -1], size: 0.055, color: '#dff0ff', intensity: 2.2, soft: 0.25 }, clouds: 0.9, dust: 0.9, pool: 0.6 },
    panels: [{ dir: [0.95, 0.15, 0.1], size: [0.22, 1.1], color: '#ff8a4a', intensity: 6 }, { dir: [-0.7, 0.5, 0.5], size: [0.5, 0.6], color: '#8fd0ff', intensity: 4 }, { dir: [0.1, 0.2, -1], size: [0.9, 0.12], color: '#36e0c8', intensity: 4 }],
  },
  ember: {
    label: 'Ember', sky: ['#4a1420', 0.7], horizon: ['#ff5a2a', 0.8], ground: ['#2a0b10', 0.5], sun: { dir: [0.5, 0.65, 0.6], color: '#ffd8aa', intensity: 4.2, size: 0.08 }, background: { inner: '#a3231a', outer: '#1c0614', floor: '#2c0a14', reach: 0.46, haze: '#ff6a2a', hazeAmount: 0.7, clouds: 1.1, dust: 1, pool: 0.6 },
    panels: [{ dir: [-0.95, 0.2, 0.2], size: [0.3, 1.1], color: '#ff4a3a', intensity: 6 }, { dir: [0.7, 0.5, 0.6], size: [0.4, 0.5], color: '#ffe0b0', intensity: 8 }, { dir: [0.2, 0.3, -1], size: [0.3, 1.0], color: '#45c8ff', intensity: 5 }],
  },
  lagoon: {
    label: 'Lagoon', sky: ['#5fe0e6', 0.9], horizon: ['#e6fff0', 0.95], ground: ['#0f6a78', 0.6], sun: { dir: [0.4, 0.85, 0.4], color: '#fff2cc', intensity: 4.2, size: 0.07 }, background: { inner: '#35d6c8', outer: '#064a78', floor: '#0a6a8c', reach: 0.52, haze: '#a8fff0', hazeAmount: 0.65, clouds: 0.9, dust: 0.6, pool: 0.5 },
    panels: [{ dir: [-0.9, 0.3, 0.3], size: [0.45, 1.0], color: '#7fe9ff', intensity: 4 }, { dir: [0.8, 0.5, 0.5], size: [0.45, 0.45], color: '#fff1c9', intensity: 7.5 }, { dir: [0.3, 0.2, -1], size: [0.25, 1.1], color: '#ff9ec0', intensity: 5 }],
  },
  orchard: {
    label: 'Orchard', sky: ['#ffe9b0', 0.9], horizon: ['#ffd0a6', 0.95], ground: ['#54703a', 0.55], sun: { dir: [-0.5, 0.75, 0.55], color: '#ffeac4', intensity: 4.2, size: 0.08 }, background: { inner: '#d9b43a', outer: '#1f4a34', floor: '#2f6a3c', reach: 0.52, haze: '#ffe69a', hazeAmount: 0.6, orb: { dir: [-0.5, 0.30, -1], size: 0.05, color: '#fff6cc', intensity: 2.4, soft: 0.9 }, clouds: 0.7, dust: 0.8, pool: 0.4 },
    panels: [{ dir: [0.9, 0.3, 0.3], size: [0.45, 1.0], color: '#b9e07a', intensity: 3.2 }, { dir: [-0.7, 0.5, 0.6], size: [0.45, 0.5], color: '#fff0c8', intensity: 8 }, { dir: [-0.2, 0.2, -1], size: [0.3, 1.1], color: '#ff9d6b', intensity: 5.5 }],
  },
};

const pair = (c, k = 1) => {
  if (Array.isArray(c) && typeof c[0] === 'string') return v3.mul(color(c[0]), c[1] ?? 1);
  return v3.mul(color(c), k);
};

/** A preset name or a description to numbers. Anything left out comes from 'studio'. */
export function readEnvironment(spec) {
  const named = typeof spec === 'string' ? spec : spec?.preset;
  if (named && !ENVIRONMENTS[named]) throw new Error(`living-materials: unknown environment "${named}". One of ${Object.keys(ENVIRONMENTS).join(', ')}.`);
  const base = ENVIRONMENTS[named || 'studio'], e = typeof spec === 'object' && spec ? { ...base, ...spec, sun: { ...base.sun, ...(spec.sun || {}) } } : base;
  if (typeof spec === 'object' && spec && (spec.sky || spec.horizon || spec.ground) && spec.background === undefined && !named) e.background = 'sky';
  let background = e.background, kind = 0, a = [0, 0, 0], b = [0, 0, 0], place = null;
  if (background === 'transparent') kind = 3;
  else if (background && typeof background === 'object' && !Array.isArray(background)) {
    kind = 1;
    a = color(background.inner ?? background.top ?? '#ffffff');
    b = color(background.outer ?? background.bottom ?? '#888888');
    const g = background, orb = g.orb;
    place = {
      floor: g.floor ? color(g.floor) : v3.mul(v3.mix(b, a, 0.42), 0.8), reach: g.reach ?? 0.42, haze: g.haze ? color(g.haze) : v3.mix(b, a, 0.75), hazeAmount: g.hazeAmount ?? 0.35,
      orb: orb ? { dir: v3.norm(orb.dir || [0, 0.1, -1]), size: orb.size ?? 0.2, color: v3.mul(color(orb.color ?? '#ffffff'), orb.intensity ?? 1), soft: orb.soft ?? 0.05 } : null,
      clouds: g.clouds ?? 0.3, dust: g.dust ?? 0.25, pool: g.pool ?? 0.3,
    };
  } else if (background && background !== 'sky' && background !== 'env') {
    kind = 2;
    a = b = color(background);
  }
  return {
    sky: pair(e.sky), horizon: pair(e.horizon), ground: pair(e.ground), intensity: e.intensity ?? 1, fill: e.fill ?? 0.38, kind, top: a, bottom: b, place,
    sun: { dir: v3.norm(e.sun.dir), color: v3.mul(color(e.sun.color), (e.sun.intensity ?? 3) * 0.68), size: e.sun.size ?? 0.09, shadow: e.sun.shadow ?? 1 },
    panels: (e.panels || []).slice(0, 8).map((p) => ({ dir: v3.norm(p.dir), size: Array.isArray(p.size) ? p.size : [p.size ?? 0.4, p.size ?? 0.4], color: v3.mul(color(p.color ?? '#ffffff'), p.intensity ?? 4), soft: p.soft ?? 0.12 })),
  };
}

const CUBE = /* wgsl */`
fn cubeDir(face: u32, uv: vec2f) -> vec3f {
  let q = uv * 2.0 - 1.0;
  switch face { case 0u: { return normalize(vec3f(1.0, -q.y, -q.x)); } case 1u: { return normalize(vec3f(-1.0, -q.y, q.x)); } case 2u: { return normalize(vec3f(q.x, 1.0, q.y)); }
    case 3u: { return normalize(vec3f(q.x, -1.0, -q.y)); } case 4u: { return normalize(vec3f(q.x, -q.y, 1.0)); } default: { return normalize(vec3f(-q.x, -q.y, -1.0)); } }
}`;

const SKY = COMMON + CUBE + /* wgsl */`
struct Env { sky: vec4f, horizon: vec4f, ground: vec4f, sunDir: vec4f, sunColor: vec4f, dir: array<vec4f, 8>, size: array<vec4f, 8>, color: array<vec4f, 8> }
@group(0) @binding(0) var<uniform> E: Env;
@group(0) @binding(1) var out: texture_storage_2d_array<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec2f(textureDimensions(out)); let d = cubeDir(id.z, (vec2f(id.xy) + 0.5) / n);
  var c = mix(E.horizon.rgb, E.sky.rgb, lm_smooth5(-0.05, 0.75, d.y)); c = mix(c, E.ground.rgb, lm_smooth5(0.06, -0.30, d.y));
  // a warm patch round the key light; the light itself is computed exactly in the shading
  let k = max(dot(d, E.sunDir.xyz), 0.0); c += E.sunColor.rgb * (0.10 * pow(k, 4.0) + 0.35 * pow(k, 32.0));
  for (var i = 0; i < 8; i++) {
    let z = E.dir[i].xyz; if (E.size[i].x <= 0.0) { continue; } let x = normalize(cross(vec3f(0.0, 1.0, 0.0013), z)); let y = cross(z, x); let f = dot(d, z); if (f < 0.02) { continue; }
    let q = abs(vec2f(dot(d, x), dot(d, y)) / f) - E.size[i].xy; let s = E.size[i].z; let e = smoothstep(vec2f(s), vec2f(-s), q); c += E.color[i].rgb * e.x * e.y * (0.75 + 0.25 * lm_sat(-q.y / E.size[i].y));
  }
  textureStore(out, id.xy, id.z, vec4f(c, 1.0));
}`;

const MIP = /* wgsl */`
@group(0) @binding(0) var src: texture_2d_array<f32>;
@group(0) @binding(1) var out: texture_storage_2d_array<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy) * 2; let f = i32(id.z);
  let c = textureLoad(src, p, f, 0) + textureLoad(src, p + vec2i(1, 0), f, 0) + textureLoad(src, p + vec2i(0, 1), f, 0) + textureLoad(src, p + vec2i(1, 1), f, 0);
  textureStore(out, id.xy, id.z, c * 0.25);
}`;

const BLUR = COMMON + CUBE + /* wgsl */`
@group(0) @binding(0) var src: texture_cube<f32>;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var out: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(3) var<uniform> R: vec4f; // roughness, samples, source size
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec2f(textureDimensions(out)); let N = cubeDir(id.z, (vec2f(id.xy) + 0.5) / n); let a = R.x * R.x;
  let T = normalize(cross(select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.y) > 0.9), N)); let B = cross(N, T); var sum = vec3f(0.0); var w = 0.0;
  for (var i = 0u; i < u32(R.y); i++) {
    let u = (f32(i) + 0.5) / R.y; let ph = f32(i) * 2.39996323; let c = sqrt((1.0 - u) / (1.0 + (a * a - 1.0) * u)); let s = sqrt(max(1.0 - c * c, 0.0));
    let H = T * cos(ph) * s + B * sin(ph) * s + N * c; let L = 2.0 * dot(N, H) * H - N; let nl = dot(N, L); if (nl <= 0.0) { continue; }
    let d = c * c * (a * a - 1.0) + 1.0; let pdf = a * a / (PI * d * d) * 0.25; let lod = 0.5 * log2(6.0 * R.z * R.z / (4.0 * PI * R.y * pdf + 1e-6)) + 1.0;
    sum += textureSampleLevel(src, smp, L, select(0.0, clamp(lod, 0.0, 7.0), R.x > 0.0)).rgb * nl; w += nl;
  }
  textureStore(out, id.xy, id.z, vec4f(sum / max(w, 1e-4), 1.0));
}`;

const HARMONICS = COMMON + CUBE + /* wgsl */`
@group(0) @binding(0) var src: texture_2d_array<f32>;
@group(0) @binding(1) var<storage, read_write> out: array<vec4f, 9>;
@compute @workgroup_size(1) fn main() {
  let n = i32(textureDimensions(src).x); var c: array<vec3f, 9>; var total = 0.0;
  for (var f = 0; f < 6; f++) { for (var y = 0; y < n; y++) { for (var x = 0; x < n; x++) {
    let uv = (vec2f(f32(x), f32(y)) + 0.5) / f32(n); let q = uv * 2.0 - 1.0; let w = pow(1.0 + dot(q, q), -1.5); let d = cubeDir(u32(f), uv); let e = textureLoad(src, vec2i(x, y), f, 0).rgb * w; total += w;
    c[0] += e; c[1] += e * d.y; c[2] += e * d.z; c[3] += e * d.x; c[4] += e * d.x * d.y; c[5] += e * d.y * d.z; c[6] += e * (3.0 * d.z * d.z - 1.0); c[7] += e * d.x * d.z; c[8] += e * (d.x * d.x - d.y * d.y);
  } } }
  // projection constants, cosine lobe and division by pi folded together
  let k = 1.0 / total; let g = array<f32, 9>(1.0, 2.0, 2.0, 2.0, 3.75, 3.75, 0.3125, 3.75, 0.9375);
  for (var i = 0; i < 9; i++) { out[i] = vec4f(c[i] * k * g[i], 0.0); }
}`;

const NOISE = COMMON + /* wgsl */`
@group(0) @binding(0) var out: texture_storage_3d<rgba8unorm, write>;
fn wrap(p: vec3i, m: i32) -> vec3i { return ((p % m) + m) % m; }
fn per(p: vec3f, m: i32) -> f32 { let q = p * f32(m); let i = vec3i(floor(q)); let f = fract(q); let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); var r = 0.0;
  for (var k = 0; k < 8; k++) { let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1); let w = mix(1.0 - u, u, vec3f(o)); r += w.x * w.y * w.z * lm_grad(wrap(i + o, m) + m * 37, f - vec3f(o)); } return r * 1.2; }
fn cells(p: vec3f, m: i32) -> f32 { let q = p * f32(m); let i = vec3i(floor(q)); let f = fract(q); var d = 9.0;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { for (var z = -1; z <= 1; z++) { let o = vec3i(x, y, z); let h = lm_cell(wrap(i + o, m) + m * 53); let r = vec3f(o) + vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) / 1023.0 - f; d = min(d, dot(r, r)); } } } return sqrt(d); }
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + 0.5) / vec3f(textureDimensions(out));
  let a = per(p, 4) * 0.55 + per(p, 8) * 0.28 + per(p, 16) * 0.14; let c = per(p, 9) * 0.55 + per(p, 18) * 0.30 + per(p, 32) * 0.18;
  textureStore(out, id, vec4f(0.5 + 0.62 * a, lm_sat(cells(p, 7)), 0.5 + 0.62 * c, lm_rand(id.x + id.y * 97u + id.z * 9973u, 3u)));
}`;

const SIZE = 256, MIPS = 7;

export class Environment {
  constructor(gpu) {
    this.gpu = gpu;
    this.mips = MIPS;
    this.sky = gpu.texture('rgba16float', [SIZE, SIZE, 6], { usage: 'bind store', mips: 8, label: 'sky' });
    this.map = gpu.texture('rgba16float', [SIZE, SIZE, 6], { usage: 'bind store', mips: MIPS, label: 'environment' });
    this.sh = gpu.buffer(144, 'storage uniform', 'irradiance');
    this.noise = gpu.texture('rgba8unorm', [64, 64, 64], { usage: 'bind store', dimension: '3d', label: 'noise' });
    this.view = this.map.createView({ dimension: 'cube' });
  }

  async init() {
    const g = this.gpu;
    [this.pSky, this.pMip, this.pBlur, this.pSH, this.pNoise] = await Promise.all([g.compute(SKY, 'sky'), g.compute(MIP, 'sky mips'), g.compute(BLUR, 'sky blur'), g.compute(HARMONICS, 'irradiance'), g.compute(NOISE, 'noise')]);
    const e = g.device.createCommandEncoder(), p = e.beginComputePass();
    p.setPipeline(this.pNoise);
    p.setBindGroup(0, g.bind(this.pNoise, [this.noise.createView()]));
    p.dispatchWorkgroups(16, 16, 16);
    p.end();
    g.queue.submit([e.finish()]);
  }

  /** Bake a description (from readEnvironment). Takes a few milliseconds, so it may be called while things move. */
  bake(env) {
    const g = this.gpu, data = new Float32Array(4 * (5 + 24));
    data.set([...env.sky, 0], 0);
    data.set([...env.horizon, 0], 4);
    data.set([...env.ground, 0], 8);
    data.set([...env.sun.dir, 0], 12);
    data.set([...env.sun.color, 0], 16);
    env.panels.forEach((p, i) => {
      data.set(p.dir, 20 + i * 4);
      data.set([...p.size, p.soft], 52 + i * 4);
      data.set(p.color, 84 + i * 4);
    });
    const u = g.buffer(data, 'uniform'), face = (t, m) => t.createView({ dimension: '2d-array', baseMipLevel: m, mipLevelCount: 1 }), temp = [u];
    const e = g.device.createCommandEncoder(), p = e.beginComputePass(), run = (pipe, list, n) => {
      p.setPipeline(pipe);
      p.setBindGroup(0, g.bind(pipe, list));
      p.dispatchWorkgroups(Math.ceil(n / 8), Math.ceil(n / 8), 6);
    };
    run(this.pSky, [u, face(this.sky, 0)], SIZE);
    for (let m = 1; m < 8; m++) run(this.pMip, [face(this.sky, m - 1), face(this.sky, m)], SIZE >> m);
    for (let m = 0; m < MIPS; m++) {
      const r = g.buffer(new Float32Array([m / (MIPS - 1), m ? 96 : 1, SIZE, 0]), 'uniform');
      temp.push(r);
      run(this.pBlur, [this.sky.createView({ dimension: 'cube' }), g.linear, face(this.map, m), r], SIZE >> m);
    }
    p.setPipeline(this.pSH);
    p.setBindGroup(0, g.bind(this.pSH, [face(this.sky, 3), this.sh]));
    p.dispatchWorkgroups(1);
    p.end();
    g.queue.submit([e.finish()]);
    g.queue.onSubmittedWorkDone().then(() => g.free(temp), () => {});
  }

  dispose() {
    this.gpu.free(this.sky, this.map, this.sh, this.noise);
  }
}
