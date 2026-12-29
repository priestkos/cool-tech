// Screen-space passes: gather, ambient occlusion, resolve, temporal filter, depth of field, bloom, final grade, accumulation.
import { COMMON, FULLSCREEN } from './common.js';
import { FRAME_STRUCT } from './frame.js';

const HEAD = 'diagnostic(off, derivative_uniformity);\n' + COMMON + FULLSCREEN + FRAME_STRUCT + '@group(0) @binding(0) var<uniform> F: Frame;\n';

/** Depth into another texture, sample by sample. A plain copy of a depth texture without multisampling loses blocks of 8x8 pixels for "equal" tests on some GPUs (seen on Radeon). */
export const KEEP_DEPTH = (samples) => HEAD + /* wgsl */`
@group(0) @binding(0) var depthT: ${samples > 1 ? 'texture_depth_multisampled_2d' : 'texture_depth_2d'};
@fragment fn fs(i: Screen${samples > 1 ? ', @builtin(sample_index) k: u32' : ''}) -> @builtin(frag_depth) f32 { return textureLoad(depthT, vec2i(i.pos.xy), ${samples > 1 ? 'k' : '0'}); }
`;

/** The nearest of the samples in a pixel decides its depth, normal and motion. */
export const GATHER = (samples) => HEAD + /* wgsl */`
@group(0) @binding(1) var depthT: ${samples > 1 ? 'texture_depth_multisampled_2d' : 'texture_depth_2d'};
@group(0) @binding(2) var normalT: ${samples > 1 ? 'texture_multisampled_2d<f32>' : 'texture_2d<f32>'};
@group(0) @binding(3) var motionT: ${samples > 1 ? 'texture_multisampled_2d<f32>' : 'texture_2d<f32>'};
struct Out { @location(0) z: vec4f, @location(1) normal: vec4f, @location(2) motion: vec4f }
@fragment fn fs(i: Screen) -> Out {
  let p = vec2i(i.pos.xy); var best = 0; var d = textureLoad(depthT, p, 0);
  for (var s = 1; s < ${samples}; s++) { let e = textureLoad(depthT, p, s); if (e > d) { d = e; best = s; } }
  var o: Out; o.z = vec4f(select(1e6, F.fwd.w / d, d > 0.0), 0.0, 0.0, 0.0); o.normal = textureLoad(normalT, p, best); o.motion = textureLoad(motionT, p, best);
  if (d <= 0.0) { // nothing there: motion of the far background
    let q = F.viewProjPrev * vec4f(lm_far(i.uv), 0.0); o.motion = vec4f(i.uv - (vec2f(q.x, -q.y) / q.w * 0.5 + 0.5), 0.0, 0.0); o.normal = vec4f(0.0);
  }
  return o;
}
fn lm_far(uv: vec2f) -> vec3f { let q = uv * 2.0 - 1.0; return F.fwd.xyz + F.right.xyz * F.right.w * q.x - F.up.xyz * F.up.w * q.y; }
`;

/** The farthest depth in tiles of 2, 4, 8 ... pixels: what lies behind a whole tile cannot be seen. Sizes are rounded up, so tiles stay aligned. */
export const FARTHEST = (samples) => /* wgsl */`
@group(0) @binding(0) var src: ${samples > 1 ? 'texture_depth_multisampled_2d' : 'texture_depth_2d'};
@group(0) @binding(1) var out: texture_storage_2d<r32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= textureDimensions(out))) { return; } let top = vec2i(textureDimensions(src)) - 1; var z = 1.0;
  for (var k = 0; k < 4; k++) { let p = min(vec2i(id.xy) * 2 + vec2i(k & 1, k >> 1), top); for (var s = 0; s < ${samples}; s++) { z = min(z, textureLoad(src, p, s)); } }
  textureStore(out, id.xy, vec4f(z));
}
`;
export const FARTHER = /* wgsl */`
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var out: texture_storage_2d<r32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= textureDimensions(out))) { return; } let top = vec2i(textureDimensions(src)) - 1; var z = 1.0;
  for (var k = 0; k < 4; k++) { z = min(z, textureLoad(src, min(vec2i(id.xy) * 2 + vec2i(k & 1, k >> 1), top), 0).r); }
  textureStore(out, id.xy, vec4f(z));
}
`;

/** Ambient occlusion from horizons (after Jimenez et al.), with steps that crowd near the pixel: gaps between tiny units count as much as big folds. */
export const AO = HEAD + /* wgsl */`
@group(0) @binding(1) var zT: texture_2d<f32>;
@group(0) @binding(2) var normalT: texture_2d<f32>;
@group(0) @binding(3) var<uniform> A: vec4f; // radius in world units, slices, steps, pixels of the depth buffer per pixel here
fn view(p: vec2f, z: f32) -> vec3f { let q = p * F.size.zw * 2.0 - 1.0; return vec3f(q.x * F.right.w, q.y * F.up.w, 1.0) * z; }
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let px = floor(i.pos.xy) * A.w + 0.5 * A.w; let z = textureLoad(zT, vec2i(px), 0).r; if (z > 1e5) { return vec4f(1.0); }
  let nw = textureLoad(normalT, vec2i(px), 0).xyz; let N = normalize(vec3f(dot(nw, F.right.xyz), -dot(nw, F.up.xyz), dot(nw, F.fwd.xyz)) + vec3f(0.0, 0.0, -1e-5));
  let P = view(px, z * 0.9995); let V = normalize(-P); let reach = min(A.x / (z * 2.0 * F.up.w) * F.size.y, F.size.y * 0.25); if (reach < 1.5) { return vec4f(1.0); }
  let turn = lm_ign(i.pos.xy, F.jitter.z); let push = fract(turn * 7.13 + lm_ign(i.pos.yx + 17.0, F.jitter.z)); let slices = i32(A.y); let steps = i32(A.z); var open = 0.0;
  for (var s = 0; s < slices; s++) {
    let phi = (f32(s) + turn) * PI / f32(slices); let w = vec2f(cos(phi), sin(phi)); let D = vec3f(w, 0.0); let O = D - V * dot(D, V); let axis = normalize(cross(O, V));
    let Np = N - axis * dot(N, axis); let len = length(Np); let cn = lm_sat(dot(Np, V) / max(len, 1e-4)); let n = sign(dot(O, Np)) * acos(cn); let low0 = cos(n + PI * 0.5); let low1 = cos(n - PI * 0.5); var h0 = low0; var h1 = low1;
    for (var k = 0; k < steps; k++) {
      let t = (f32(k) + push) / f32(steps); let o = w * max(t * t * reach, f32(k) + 1.0) ;
      for (var side = 0; side < 2; side++) {
        let q = px + select(-o, o, side == 0); let c = clamp(q, vec2f(0.5), F.size.xy - 0.5); let S = view(c, textureLoad(zT, vec2i(c), 0).r) - P; let l = length(S);
        let fade = lm_sat(1.35 - 1.35 * l / A.x); let h = dot(S / max(l, 1e-5), V);
        if (side == 0) { h0 = max(h0, mix(low0, h, fade)); } else { h1 = max(h1, mix(low1, h, fade)); }
      }
    }
    let b0 = -acos(clamp(h1, -1.0, 1.0)); let b1 = acos(clamp(h0, -1.0, 1.0));
    open += len * ((cn + 2.0 * b0 * sin(n) - cos(2.0 * b0 - n)) + (cn + 2.0 * b1 * sin(n) - cos(2.0 * b1 - n))) * 0.25;
  }
  return vec4f(lm_sat(open / f32(slices)));
}
`;

export const AO_BLUR = HEAD + /* wgsl */`
@group(0) @binding(1) var zT: texture_2d<f32>;
@group(0) @binding(2) var aoT: texture_2d<f32>;
@group(0) @binding(3) var<uniform> A: vec4f;
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let p = vec2i(i.pos.xy); let top = vec2i(textureDimensions(aoT)) - 1; let z = textureLoad(zT, vec2i((vec2f(p) + 0.5) * A.w), 0).r; var sum = 0.0; var w = 0.0;
  for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) {
    let q = clamp(p + vec2i(x, y), vec2i(0), top); let e = textureLoad(zT, vec2i((vec2f(q) + 0.5) * A.w), 0).r; let g = exp(-f32(x * x + y * y) * 0.22) * exp(-abs(e - z) / (z * 0.006 + 1e-4)); sum += textureLoad(aoT, q, 0).r * g; w += g;
  } }
  return vec4f(sum / max(w, 1e-4));
}
`;

/** Samples of a pixel to one colour. Weighing them by brightness keeps the edges of highlights smooth. */
export const RESOLVE = (samples) => HEAD + /* wgsl */`
@group(0) @binding(1) var src: ${samples > 1 ? 'texture_multisampled_2d<f32>' : 'texture_2d<f32>'};
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let p = vec2i(i.pos.xy); var sum = vec3f(0.0); var w = 0.0; var a = 0.0;
  for (var s = 0; s < ${samples}; s++) { let c = textureLoad(src, p, s); let k = 1.0 / (1.0 + max(c.r, max(c.g, c.b))); sum += c.rgb * k; w += k; a += c.a; }
  return vec4f(sum / w, a / ${samples}.0);
}
`;

/** Halve a picture; used for the blurred copies that refraction reads. */
export const HALVE = FULLSCREEN + /* wgsl */`
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let p = 1.0 / vec2f(textureDimensions(src)); var c = textureSampleLevel(src, smp, i.uv, 0.0) * 0.4;
  for (var k = 0; k < 4; k++) { c += textureSampleLevel(src, smp, i.uv + (vec2f(f32(k & 1), f32(k >> 1)) * 2.0 - 1.0) * p * 1.5, 0.0) * 0.15; } return c;
}
`;

/** Temporal filter: last frame is moved along and kept where it still agrees with its surroundings. */
export const TEMPORAL = HEAD + /* wgsl */`
@group(0) @binding(1) var now: texture_2d<f32>;
@group(0) @binding(2) var old: texture_2d<f32>;
@group(0) @binding(3) var motionT: texture_2d<f32>;
@group(0) @binding(4) var zT: texture_2d<f32>;
@group(0) @binding(5) var smp: sampler;
@group(0) @binding(6) var<uniform> A: vec4f; // 1 when history is valid
fn enc(c: vec3f) -> vec3f { let t = c / (1.0 + max(c.r, max(c.g, c.b))); return vec3f(dot(t, vec3f(0.25, 0.5, 0.25)), dot(t, vec3f(0.5, 0.0, -0.5)), dot(t, vec3f(-0.25, 0.5, -0.25))); }
fn dec(c: vec3f) -> vec3f { let t = clamp(vec3f(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z), vec3f(0.0), vec3f(0.9995)); return t / (1.0 - max(t.r, max(t.g, t.b))); }
fn history(uv: vec2f) -> vec4f { // Catmull-Rom in five reads, which keeps the picture sharp
  let p = uv * F.size.xy; let c = floor(p - 0.5) + 0.5; let f = p - c; let w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); let w1 = 1.0 + f * f * (-2.5 + 1.5 * f); let w2 = f * (0.5 + f * (2.0 - 1.5 * f)); let w3 = f * f * (-0.5 + 0.5 * f); let w12 = w1 + w2;
  let a = (c - 1.0) * F.size.zw; let b = (c + w2 / w12) * F.size.zw; let d = (c + 2.0) * F.size.zw;
  let s = textureSampleLevel(old, smp, vec2f(b.x, a.y), 0.0) * w12.x * w0.y + textureSampleLevel(old, smp, vec2f(a.x, b.y), 0.0) * w0.x * w12.y + textureSampleLevel(old, smp, b, 0.0) * w12.x * w12.y + textureSampleLevel(old, smp, vec2f(d.x, b.y), 0.0) * w3.x * w12.y + textureSampleLevel(old, smp, vec2f(b.x, d.y), 0.0) * w12.x * w3.y;
  return max(s / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), vec4f(0.0));
}
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let p = vec2i(i.pos.xy); let top = vec2i(F.size.xy) - 1; let c = textureLoad(now, p, 0); if (A.x < 0.5) { return c; }
  var m1 = vec3f(0.0); var m2 = vec3f(0.0); var near = 1e9; var at = p; let e0 = enc(c.rgb); var lo = e0; var hi = e0; var cover = vec2f(c.a); var slow = vec2f(1e9); var fast = vec2f(-1e9);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let q = clamp(p + vec2i(x, y), vec2i(0), top); let n = textureLoad(now, q, 0); let e = enc(n.rgb); cover = vec2f(min(cover.x, n.a), max(cover.y, n.a)); m1 += e; m2 += e * e; lo = min(lo, e); hi = max(hi, e); let z = textureLoad(zT, q, 0).r; let m = textureLoad(motionT, q, 0).xy; slow = min(slow, m); fast = max(fast, m); if (z < near) { near = z; at = q; } } }
  let v = textureLoad(motionT, at, 0).xy; let uv = i.uv - v; if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return c; }
  let h = history(uv); let mean = m1 / 9.0; let dev = sqrt(max(m2 / 9.0 - mean * mean, vec3f(0.0))) * 1.25 + 1e-4; let b0 = max(mean - dev, lo); let b1 = min(mean + dev, hi); var e = enc(h.rgb);
  // pull history towards the neighbourhood along the straight line to its mean
  let r = (e - mean) / max(select(mean - b0, b1 - mean, e > mean), vec3f(1e-4)); let k = max(abs(r.x), max(abs(r.y), abs(r.z))); if (k > 1.0) { e = mean + (e - mean) / k; }
  let speed = length(v * F.size.xy); let apart = length((fast - slow) * F.size.xy);
  // where neighbours move different ways, as in a swarm, the last picture shows somebody else: trust it less, the samples inside the pixel smooth the edge. Far outside its surroundings (k) it is a ghost of something that has left
  let keep = mix(0.93, 0.80, lm_sat(speed * 0.04)) * mix(1.0, 0.55, lm_sat(apart * 0.3 - 0.15)) * mix(1.0, 0.35, lm_sat((k - 1.6) * 0.7)); return vec4f(dec(mix(e0, e, keep)), mix(c.a, clamp(h.a, cover.x, cover.y), keep)); // cover is limited too, or a clear background keeps trails
}
`;

/** Depth of field for the live picture: a disc of samples, each counted only if its own blur reaches here. */
export const DOF = HEAD + /* wgsl */`
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var zT: texture_2d<f32>;
@group(0) @binding(3) var smp: sampler;
@group(0) @binding(4) var<uniform> A: vec4f; // focus distance, lens radius in world units, largest blur in pixels
fn blur(z: f32) -> f32 { return clamp(A.y * abs(1.0 / A.x - 1.0 / z) / (2.0 * F.up.w) * F.size.y, 0.0, A.z); }
/** Gathers over the largest blur that is near. The pattern stands still: this comes after the filter over time, which could not calm it. */
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let p = vec2i(i.pos.xy); let z = textureLoad(zT, p, 0).r; let r0 = blur(z); var sum = textureLoad(src, p, 0); var w = 1.0; let turn = lm_ign(i.pos.xy, 0.0) * TAU; var most = r0;
  for (var k = 0; k < 12; k++) { let a = f32(k) * 2.39996323 + 0.4; let q = vec2f(cos(a), sin(a)) * A.z * sqrt((f32(k) + 0.6) / 12.0); most = max(most, blur(textureLoad(zT, clamp(p + vec2i(q), vec2i(0), vec2i(F.size.xy) - 1), 0).r)); }
  if (most < 0.6) { return sum; } let reach = min(most + 1.0, A.z);
  for (var k = 0; k < 48; k++) {
    let f = (f32(k) + 0.5) / 48.0; let a = f32(k) * 2.39996323 + turn; let r = sqrt(f) * reach; let q = vec2f(cos(a), sin(a)) * r; let s = clamp(vec2f(p) + 0.5 + q, vec2f(0.5), F.size.xy - 0.5); let zs = textureLoad(zT, vec2i(s), 0).r; var rs = blur(zs);
    if (zs > z) { rs = min(rs, r0 * 1.2); } let c = textureSampleLevel(src, smp, s * F.size.zw, 0.0); let g = smoothstep(r - 1.0, r + 1.0, rs) / max(rs * rs, 1.0) * max(r0 * r0, 1.0) ; sum += c * min(g, 4.0); w += min(g, 4.0);
  }
  return sum / w;
}
/** Averages the grain of the gather away, only where things are blurred. */
@fragment fn calm(i: Screen) -> @location(0) vec4f {
  let p = vec2i(i.pos.xy); let top = vec2i(F.size.xy) - 1; let mid = textureLoad(src, p, 0); let r0 = blur(textureLoad(zT, p, 0).r); var sum = mid; var w = 1.0; if (r0 < 0.7) { return mid; }
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { if (x == 0 && y == 0) { continue; } let q = clamp(p + vec2i(x, y), vec2i(0), top); let k = smoothstep(0.7, 2.5, min(blur(textureLoad(zT, q, 0).r), r0)); sum += textureLoad(src, q, 0) * k; w += k; } } return sum / w;
}
`;

export const BLOOM = HEAD + /* wgsl */`
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var smp: sampler;
@group(0) @binding(3) var<uniform> A: vec4f; // threshold
@fragment fn first(i: Screen) -> @location(0) vec4f { // only what is brighter than paper glows
  let p = 1.0 / vec2f(textureDimensions(src)); var sum = vec4f(0.0);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    var c = min(textureSampleLevel(src, smp, i.uv + vec2f(f32(x), f32(y)) * p * 1.4, 0.0).rgb, vec3f(60.0)); let m = 0.5 * (max(c.r, max(c.g, c.b)) + lm_luma(c)); c *= lm_pow2(max(m - A.x, 0.0)) / (lm_pow2(max(m - A.x, 0.0)) + 1.0) ; sum += vec4f(c, 1.0) / (1.0 + max(c.r, max(c.g, c.b)));
  } } return vec4f(sum.rgb / sum.a, 1.0);
}
@fragment fn down(i: Screen) -> @location(0) vec4f {
  let p = 1.0 / vec2f(textureDimensions(src)); var c = textureSampleLevel(src, smp, i.uv, 0.0) * 0.25;
  for (var k = 0; k < 4; k++) { let o = (vec2f(f32(k & 1), f32(k >> 1)) * 2.0 - 1.0) * p; c += textureSampleLevel(src, smp, i.uv + o, 0.0) * 0.125; c += textureSampleLevel(src, smp, i.uv + vec2f(o.x + o.y, o.y - o.x) , 0.0) * 0.0625; } return c;
}
@fragment fn up(i: Screen) -> @location(0) vec4f {
  let p = 1.0 / vec2f(textureDimensions(src)); var c = textureSampleLevel(src, smp, i.uv, 0.0) * 4.0;
  for (var k = 0; k < 4; k++) { let o = (vec2f(f32(k & 1), f32(k >> 1)) * 2.0 - 1.0) * p; c += textureSampleLevel(src, smp, i.uv + o, 0.0) + textureSampleLevel(src, smp, i.uv + vec2f(o.x + o.y, o.y - o.x) * 0.5, 0.0) * 2.0; } return c / 16.0;
}
`;

export const FINAL = HEAD + /* wgsl */`
struct Grade { exposure: f32, bloom: f32, vignette: f32, grain: f32, saturation: f32, contrast: f32, sharpen: f32, clear: f32 }
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var glow: texture_2d<f32>;
@group(0) @binding(3) var smp: sampler;
@group(0) @binding(4) var<uniform> G: Grade;
/** Film curve with a gentle toe: dark stays dark, middle grey stays put, bright rolls off. */
fn film(x: vec3f) -> vec3f { let v = x * 0.84; return (v * (2.43 * v + 0.10)) / (v * (2.32 * v + 0.66) + 0.13); }
fn tone(c0: vec3f) -> vec3f {
  let c = max(c0, vec3f(0.0)); let m = max(c.r, max(c.g, c.b)) + 1e-6;
  // one curve per channel washes bright colour out, one curve for all keeps it neon: the mix keeps hue and still lets light turn white
  let each = film(c); let peak = film(vec3f(m)).x; let ratio = c / m; let whole = mix(ratio, vec3f(1.0), lm_smooth5(1.2, 14.0, m) * 0.85) * peak; return mix(each, whole, 0.8);
}
@fragment fn fs(i: Screen) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(src)); let raw = textureSampleLevel(src, smp, i.uv, 0.0); var c = raw.rgb;
  if (G.sharpen > 0.0) { // restores what the temporal filter softened, without halos
    let p = 1.0 / size; let a = textureSampleLevel(src, smp, i.uv + vec2f(p.x, 0.0), 0.0).rgb; let b = textureSampleLevel(src, smp, i.uv - vec2f(p.x, 0.0), 0.0).rgb; let d = textureSampleLevel(src, smp, i.uv + vec2f(0.0, p.y), 0.0).rgb; let e = textureSampleLevel(src, smp, i.uv - vec2f(0.0, p.y), 0.0).rgb;
    let lo = min(c, min(min(a, b), min(d, e))); let hi = max(c, max(max(a, b), max(d, e))); c = clamp(c + (c - (a + b + d + e) * 0.25) * G.sharpen, lo, hi);
  }
  if (G.clear > 0.5) { c /= max(raw.a, 1e-3); } // without a background the picture holds colour times cover: the film curve needs the colour alone, or edges turn dark
  c += textureSampleLevel(glow, smp, i.uv, 0.0).rgb * G.bloom; let q = (i.uv - 0.5) * vec2f(size.x / size.y, 1.0) / max(1.0, size.x / size.y * 0.75); c *= mix(1.0, 1.0 / lm_pow2(1.0 + dot(q, q) * 1.6), G.vignette);
  c = tone(c * G.exposure); let l = lm_luma(c); c = max(mix(vec3f(l), c, G.saturation), vec3f(0.0)); c = mix(c, c * c * (3.0 - 2.0 * c), clamp(G.contrast - 1.0, 0.0, 1.0)); if (G.contrast < 1.0) { c = mix(vec3f(0.18), c, G.contrast); }
  c = clamp(c, vec3f(0.0), vec3f(1.0)); var s = select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308));
  let g = lm_ign(i.pos.xy, F.jitter.z) - 0.5; s += g * G.grain * 0.08 * (1.0 - l) + (lm_rand(u32(i.pos.x) + u32(i.pos.y) * 8192u, 1u) + lm_rand(u32(i.pos.x) + u32(i.pos.y) * 8192u, 2u) - 1.0) / 255.0; let a = select(1.0, raw.a, G.clear > 0.5); return vec4f(s * a, a);
}
`;

export const ACCUMULATE = FULLSCREEN + /* wgsl */`
@group(0) @binding(0) var now: texture_2d<f32>;
@group(0) @binding(1) var sum: texture_2d<f32>;
@group(0) @binding(2) var<uniform> A: vec4f; // weight, 1 to add to what is there
@fragment fn fs(i: Screen) -> @location(0) vec4f { let p = vec2i(i.pos.xy); let c = min(textureLoad(now, p, 0), vec4f(200.0)); return c * A.x + textureLoad(sum, p, 0) * A.y; }
`;
