// WGSL of the liquid material. Three jobs: build the liquid's shape as one distance volume per frame (compute),
// find the surface (map), and light it with traced reflections and refraction (light).

/** Where the units that become drops sit in the unit list: companions, matter thrown off, drips. */
export const DROPS = { satellites: 48, spray: 320, drips: 300 };
export const NEAR = 40; // cells along each side of the grid that knows the nearest drops

const LAST_SPRAY = DROPS.satellites + DROPS.spray, LAST = LAST_SPRAY + DROPS.drips;

/** Everything the companion object tells the shaders, once per frame. */
export const INFO_FIELDS = ['info', 'floor', 'floorColor', 'floorAt', 'tip', 'root', 'spike', 'more', 'centre'];

const INFO = /* wgsl */`
struct LiquidInfo {
  info: vec4f,       // seconds, radius of the form (object units), drops to look at, reflection steps
  floor: vec4f,      // height, 1 when there is one, where it fades, roughness
  floorColor: vec4f, // rgb, how far it copies the backdrop
  floorAt: vec4f,    // its middle
  tip: vec4f,        // end of the thread a finger pulls (object units), radius
  root: vec4f,       // where it leaves the surface, 1 while there is one
  spike: vec4f,      // height, count, spacing, how much steep spikes shorten a safe step
  more: vec4f,       // typical thickness of the form as the radius of a ball, -, -, -
  centre: vec4f,     // world centre, world radius
}
@group(2) @binding(0) var<uniform> LQ: LiquidInfo;
`;

/** Per-unit motion of drops. State: (radius, stretch, wobble, -), (tail root, tail radius), (last place, -). */
export const UPDATE = /* wgsl */`
fn lq_put(q: ptr<function, Unit>, s: Sim, last: vec4f, place: vec3f, reset: bool) {
  (*q).vel = select((place - last.xyz) / max(s.dt, 1e-4), vec3f(0.0), reset || last.w < 0.5); (*q).pos = place; (*q).free = 1.0; (*q).ride = vec3f(0.0);
}
fn update(q: ptr<function, Unit>, s: Sim, reset: bool) {
  let i = s.id * LM_STATE; let id = s.id; let R = U.boundsA[0].w * lm_scale; let D = sqrt(R * max(U.boundsA[1].w * lm_scale, R * 0.02)); // drops are sized by the thickness of the form too: small beads on letters, large ones on a ball
  if (id >= ${LAST}u) { return; }
  var a = lm_extraOut[i]; var tail = vec4f(0.0); var last = lm_extraOut[i + 2u]; if (reset) { a = vec4f(0.0, 1.0, 0.0, 0.0); last = vec4f(0.0); }
  var r = 0.0; var place = (*q).pos; let shown = lm_sat((*q).phase);
  if (id < ${DROPS.satellites}u) {
    if (f32(id) < P.satellites) { // a companion: swells out of the surface, hangs on a thinning thread, floats, comes back
      let turn = s.time * (0.055 + 0.05 * s.rnd.x) + s.rnd.z; let out = 0.5 - 0.5 * cos(turn * TAU); let far = out * out * (3.0 - 2.0 * out);
      r = D * P.dropSize * mix(0.028, 0.092, s.rnd.y * s.rnd.y) * shown; let h = mix(-1.2 * r, mix(D, R, 0.3) * (0.10 + 0.36 * s.rnd.w), far);
      let side = lm_curl(s.home * 0.8 + vec3f(0.0, s.time * 0.05, s.seed * 5.0)); let dir = normalize(s.nor + side * 0.45 * far + 1e-4); place = s.base + dir * h;
      let gap = h - r; tail = vec4f(s.base - s.nor * r * 0.5, r * 0.42 * lm_sat(1.0 - gap / (D * 0.15)) * smoothstep(0.0, 0.35, sin(turn * TAU)) * step(0.0, gap)); lq_put(q, s, last, place, reset);
    }
  } else if (id < ${LAST_SPRAY}u) { // matter that was thrown off rounds into beads: few large, many small
    r = mix(D, R, 0.25) * P.dropSize * mix(0.022, 0.155, pow(s.rnd.y, 4.0)) * smoothstep(0.06, 0.55, max((*q).free, s.away)) * shown;
  } else if (P.drips > 0.0 && s.nor.y < -0.35 && s.rnd.x < P.drips * 0.6) { // hangs, stretches, lets go, falls
    let period = mix(3.6, 7.8, s.rnd.w) / max(P.flow, 0.2); let ph = fract(s.time / period + s.rnd.z); let hold = 0.62; let x = min(ph / hold, 1.0);
    r = D * P.dropSize * mix(0.030, 0.062, s.rnd.y) * smoothstep(0.0, 0.5, ph) * (1.0 - smoothstep(0.95, 1.0, ph)) * shown; let late = max(ph - hold, 0.0) * period;
    let drop = D * (0.03 * x + 0.24 * pow(x, 6.0)) + R * (0.42 * late + 1.3 * late * late); place = s.base - vec3f(0.0, drop, 0.0);
    tail = vec4f(s.base, r * 0.55 * smoothstep(0.1, 0.5, ph) * (1.0 - smoothstep(hold - 0.05, hold + 0.03, ph))); lq_put(q, s, last, place, reset);
  }
  // a drop that has just let go rings like a bell and calms down
  let speed = length((*q).vel); a.z += (lm_sat(abs(r - a.x) / max(r, 1e-5) * 0.25 / max(s.dt * 60.0, 0.1)) - a.z) * (1.0 - exp(-s.dt * 9.0)); a.w += (a.z - a.w) * (1.0 - exp(-s.dt * 1.6));
  let ring = 0.55 * a.w * sin(s.time * (9.0 + 14.0 * s.rnd.x) + s.rnd.z * TAU); a.y += (1.0 + min(speed / R * 0.13, 0.5) + ring - a.y) * (1.0 - exp(-s.dt * 24.0));
  a.x = r; (*q).scale = max(r, 0.0); last = vec4f((*q).pos, 1.0); lm_extraOut[i] = a; lm_extraOut[i + 1u] = tail; lm_extraOut[i + 2u] = last;
}`;

/** Shared by the volume, the free drops and the compute passes. */
export const COMMON = INFO + /* wgsl */`
@group(2) @binding(1) var lq_shapeMap: texture_3d<f32>; // the whole liquid without its drops: distance, heat, tint, phase
@group(2) @binding(2) var lq_nearMap: texture_3d<u32>;  // per cell: the seven nearest drops and how far the nearest is

var<private> lq_lone: bool = false; // looking at one free drop only
var<private> lq_me: vec4f;          // its place in object units and radius
var<private> lq_axis: vec4f;        // the way it is stretched, by how much
var<private> lq_p: vec3f;           // the shaded place in object units

fn lq_smin(a: f32, b: f32, k: f32) -> f32 { let h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * h * k / 6.0; }
fn lq_smax(a: f32, b: f32, k: f32) -> f32 { return -lq_smin(-a, -b, k); }
fn lq_capsule(p: vec3f, a: vec3f, b: vec3f) -> vec2f { let v = b - a; let h = lm_sat(dot(p - a, v) / max(dot(v, v), 1e-9)); return vec2f(length(p - a - v * h), h); }
fn lq_egg(p: vec3f, c: vec4f, axis: vec4f) -> f32 { // a sphere stretched along an axis, volume kept
  let v = p - c.xyz; let t = max(axis.w, 0.2); let al = dot(v, axis.xyz); let w = 1.0 / sqrt(t); let q = vec3f(al / t, length(v - axis.xyz * al) / w, 0.0); return (length(q) - c.w) * min(w, t);
}
fn lq_shape(p: vec3f) -> f32 {
  let uv = (p - O.volumeMin.xyz) / O.volumeSize.xyz; let c = clamp(uv, vec3f(0.0), vec3f(1.0)); let out = length((uv - c) * O.volumeSize.xyz);
  if (lm_fine) { return lm_cubic(lq_shapeMap, c) + out; } return textureSampleLevel(lq_shapeMap, lm_linear, c, 0.0).x + out;
}
struct Drop { c: vec4f, axis: vec4f, tail: vec4f } // place and radius, stretch, thread to the surface; object units
@group(2) @binding(3) var<storage, read> lq_drops: array<Drop>;
fn lq_dropDistance(p: vec3f, d: Drop) -> f32 {
  var e = lq_egg(p, d.c, d.axis); if (d.tail.w > 1e-5) { let c = lq_capsule(p, d.tail.xyz, d.c.xyz); let waist = 0.45 + 2.2 * lm_pow2(c.y - 0.55); e = lq_smin(e, c.x - d.tail.w * waist, d.c.w * 0.7); } return e;
}
/** Drops near a point, melted into what is already there. */
fn lq_withDrops(p: vec3f, body: f32) -> f32 {
  let cell = O.marchSize.xyz / ${NEAR}.0; let q = clamp(vec3i(floor((p - O.marchMin.xyz) / cell)), vec3i(0), vec3i(${NEAR - 1})); let v = textureLoad(lq_nearMap, q, 0);
  let half = length(cell) * 0.5; let bound = f32(v.w >> 16u) / 65535.0 * LQ.info.y * 4.0 - half; let R = LQ.info.y; if (bound > R * 0.105) { return min(body, bound); }
  var d = body; for (var k = 0u; k < 7u; k++) { let i = (v[k >> 1u] >> ((k & 1u) * 16u)) & 0xffffu; if (i == 0xffffu) { break; } d = lq_smin(d, lq_dropDistance(p, lq_drops[i]), min(lq_drops[i].c.w * 1.3, 0.10 * R)); } return d;
}
fn lq_thread(p: vec3f, body: f32) -> f32 { // the honey thread between a finger and the surface
  let c = lq_capsule(p, LQ.root.xyz, LQ.tip.xyz); let r = LQ.tip.w; let x = c.y; let w = r * (0.30 + 1.1 * pow(1.0 - x, 3.0) + 0.35 * x * x * x); let bead = length(p - LQ.tip.xyz) - r * 0.95;
  return lq_smin(body, lq_smin(c.x - w, bead, r * 0.8), 0.10 * LQ.info.y * LQ.root.w + 1e-4);
}
/** Normal from the cheap samples; for second bounces. */
fn lq_normal(p: vec3f) -> vec3f { let e = select(O.volumeMin.w * 1.1, lq_me.w * 0.05, lq_lone); var n = vec3f(0.0, 1e-7, 0.0); for (var i = 0u; i < 4u; i++) { let k = vec3f(f32(((i + 3u) >> 1u) & 1u), f32((i >> 1u) & 1u), f32(i & 1u)) * 2.0 - 1.0; n += k * map(p + k * e); } return normalize(n); }
`;

/** Distance to the liquid as it is now: body, drops and thread. */
export const MAP = /* wgsl */`
fn map(p: vec3f) -> f32 {
  if (lq_lone) { return lq_egg(p, lq_me, lq_axis); }
  var d = lq_shape(p); if (LQ.info.z > 0.5) { d = lq_withDrops(p, d); } if (LQ.root.w > 0.5) { d = lq_thread(p, d); } return d;
}
`;

/** Compute passes that need nothing of the engine. */
export const BLUR = /* wgsl */`
@group(0) @binding(0) var src: texture_3d<f32>;
@group(0) @binding(1) var out: texture_storage_3d<rgba16float, write>;
@group(0) @binding(2) var<uniform> B: vec4f; // axis, width in voxels, added at the end, the most that thin parts may lose (last axis only)
@group(0) @binding(3) var first: texture_3d<f32>;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec3i(textureDimensions(src)); let p = vec3i(id); if (any(p >= n)) { return; } let axis = vec3i(i32(B.x == 0.0), i32(B.x == 1.0), i32(B.x == 2.0)); let r = min(i32(ceil(B.y * 2.6)), 24); var s = 0.0; var w = 0.0;
  for (var k = -r; k <= r; k++) { let g = exp(-0.5 * f32(k * k) / max(B.y * B.y, 1e-6)); s += g * textureLoad(src, clamp(p + axis * k, vec3i(0), n - 1), 0).x; w += g; } var d = s / w;
  if (B.w > 0.0) { let b = textureLoad(first, p, 0).x + B.w * 2.0; let k = B.w; let h = max(k - abs(d - b), 0.0) / k; d = min(d, b) - h * h * h * k / 6.0; } // fingers and letter tips would melt away otherwise
  textureStore(out, p, vec4f(d - B.z, 0.0, 0.0, 0.0));
}`;
export const DEPTH = /* wgsl */`
@group(0) @binding(0) var src: texture_3d<f32>;
@group(0) @binding(1) var<storage, read_write> depth: array<atomic<u32>, 4>;
@group(0) @binding(2) var<uniform> B: vec4f; // x: which form
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) { if (any(id >= textureDimensions(src))) { return; } atomicMax(&depth[u32(B.x)], u32(max(-textureLoad(src, id, 0).x, 0.0) * 65536.0)); }`;

/** Appended to the material's full shader. Group 3 is what the passes read and write. */
export const COMPUTE = /* wgsl */`
@group(3) @binding(0) var lq_nearOut: texture_storage_3d<rgba32uint, write>;
@group(3) @binding(1) var lq_formA: texture_3d<f32>;
@group(3) @binding(2) var lq_formB: texture_3d<f32>;
@group(3) @binding(3) var lq_shapeOut: texture_storage_3d<rgba16float, write>;
@group(3) @binding(4) var<storage, read> lq_depth: array<u32, 4>;
@group(3) @binding(5) var lq_spikeMap: texture_3d<u32>;
@group(3) @binding(7) var<storage, read_write> lq_scale: array<atomic<u32>, 264>; // liquid in the first form, in the second, the level found, spare | how much lies at each level

struct Best { i: array<u32, 7>, d: array<f32, 7> }
fn lq_better(b: ptr<function, Best>, i: u32, d: f32) { if (d >= (*b).d[6]) { return; } var k = 6u; while (k > 0u && (*b).d[k - 1u] > d) { (*b).d[k] = (*b).d[k - 1u]; (*b).i[k] = (*b).i[k - 1u]; k--; } (*b).d[k] = d; (*b).i[k] = i; }
fn lq_none() -> Best { var b: Best; for (var k = 0u; k < 7u; k++) { b.i[k] = 0xffffu; b.d[k] = 1e9; } return b; }
fn lq_pack(b: Best) -> vec4u { return vec4u(b.i[0] | (b.i[1] << 16u), b.i[2] | (b.i[3] << 16u), b.i[4] | (b.i[5] << 16u), b.i[6] | (u32(lm_sat(b.d[0] / (LQ.info.y * 4.0)) * 65535.0) << 16u)); }

fn lq_dropNow(i: u32) -> Drop {
  let k = 1.0 / O.info2.x; let a = lm_extra[i * 3u]; let t = lm_extra[i * 3u + 1u]; let u = lm_units[i]; let was = lm_unitsPrev[i].pos; var o: Drop;
  o.c = vec4f((O.inverse * vec4f(mix(was, u.pos, O.info.w), 1.0)).xyz, a.x * k); let v = (O.inverse * vec4f(u.vel, 0.0)).xyz; let l = length(v); o.axis = vec4f(select(vec3f(0.0, 1.0, 0.0), v / max(l, 1e-6), l > 1e-4), max(a.y, 0.3));
  o.tail = vec4f((O.inverse * vec4f(t.xyz, 1.0)).xyz, t.w * k); return o;
}
@group(3) @binding(6) var<storage, read_write> lq_dropsOut: array<Drop>;
@compute @workgroup_size(64) fn lq_prepare(@builtin(global_invocation_id) id: vec3u) { if (id.x < arrayLength(&lq_dropsOut)) { lq_dropsOut[id.x] = lq_dropNow(id.x); } }
/** Which drops are near each cell. */
@compute @workgroup_size(4, 4, 4) fn lq_findDrops(@builtin(global_invocation_id) id: vec3u) {
  let p = O.marchMin.xyz + (vec3f(id) + 0.5) / ${NEAR}.0 * O.marchSize.xyz; var b = lq_none();
  for (var i = 0u; i < u32(LQ.info.z); i++) { let d = lq_drops[i]; if (d.c.w < 1e-4 * LQ.info.y) { continue; } var e = length(p - d.c.xyz) - d.c.w * 1.25; if (d.tail.w > 1e-5) { e = min(e, lq_capsule(p, d.tail.xyz, d.c.xyz).x - d.tail.w * 1.2); } lq_better(&b, i, max(e, 0.0)); }
  textureStore(lq_nearOut, id, lq_pack(b));
}
fn lq_home(i: u32) -> vec3f { return mix(lm_anchorsA[i].pos, lm_anchorsB[i].pos, O.info2.z); }
/** Which spikes are near each cell of the shape volume. */
@compute @workgroup_size(4, 4, 4) fn lq_findSpikes(@builtin(global_invocation_id) id: vec3u) {
  let p = O.volumeMin.xyz + (vec3f(id) + 0.5) / ${NEAR}.0 * O.volumeSize.xyz; var b = lq_none();
  for (var i = 0u; i < u32(LQ.spike.y); i++) { lq_better(&b, i, distance(p, lq_home(i))); } textureStore(lq_nearOut, id, lq_pack(b));
}
fn lq_spikes(p: vec3f, d: f32, heat: f32) -> f32 {
  let q = clamp(vec3i(floor((p - O.volumeMin.xyz) / O.volumeSize.xyz * ${NEAR}.0)), vec3i(0), vec3i(${NEAR - 1})); let v = textureLoad(lq_spikeMap, q, 0); var m = 0.0; let gap = LQ.spike.z;
  for (var k = 0u; k < 7u; k++) {
    let i = (v[k >> 1u] >> ((k & 1u) * 16u)) & 0xffffu; if (i == 0xffffu) { break; } let c = lq_home(i); let n = normalize(mix(lm_anchorsA[i].nor, lm_anchorsB[i].nor, O.info2.z) + 1e-5); let w = p - c; let up = dot(w, n); if (up < -gap * 0.8) { continue; }
    let a = length(w - n * up) / gap; let e = 0.10; let space = lq_formAt(lq_formA, c + n * gap * 1.6) / (gap * 1.6); let room = select(smoothstep(0.35, 0.95, space), 1.0, O.info2.z > 0.0); /* no spikes where the form folds towards itself */ let live = 0.72 + 0.28 * sin(LQ.info.x * (1.1 + lm_rand(i, 41u)) + lm_rand(i, 42u) * TAU); let size = 0.62 + 0.5 * lm_rand(i, 43u);
    m += max(exp(-3.4 * (sqrt(a * a + e * e) - e)) - 0.03, 0.0) * live * size * room;
  }
  return m * LQ.spike.x * (0.75 + 0.9 * min(heat, 1.2));
}
fn lq_formAt(t: texture_3d<f32>, p: vec3f) -> f32 { let uv = (p - O.volumeMin.xyz) / O.volumeSize.xyz; let c = clamp(uv, vec3f(0.0), vec3f(1.0)); return textureSampleLevel(t, lm_linear, c, 0.0).x + length((uv - c) * O.volumeSize.xyz); }

/** Two forms running into each other. Halfway between unrelated forms this holds far less matter than either; lq_level says how far to let it swell. */
fn lq_between(q: vec3f) -> f32 {
  let k0 = O.info2.z; let R = LQ.info.y; let time = LQ.info.x; let n = q / R; var d: f32;
    let a0 = lq_formAt(lq_formA, q); let b0 = lq_formAt(lq_formB, q); /* matter leaves the far ends of the old form first and reaches the far ends of the new one last, so it pours from one into the other */
    let wait = lm_sat(0.45 + 0.62 * (a0 - b0) / R + 0.12 * lm_noise(n * 1.7 + 4.0)); let even = 0.5 - sin(asin(clamp(1.0 - 2.0 * k0, -1.0, 1.0)) / 3.0); /* steady time again: every place eases by itself */ let k = smoothstep(0.0, 1.0, even * 1.7 - 0.7 * wait); let mid = 4.0 * k * (1.0 - k);
    let stir = R * 0.085 * mid * vec3f(sin(n.y * 4.3 + time * 1.3), sin(n.z * 3.9 - time * 1.1), sin(n.x * 4.7 + time * 1.2)); let a = lq_formAt(lq_formA, q + stir); let b = lq_formAt(lq_formB, q + stir.yzx);
    let deepA = f32(lq_depth[0]) / 65536.0; let deepB = f32(lq_depth[1]) / 65536.0; let both = lq_smin(a + k * (deepA * 1.25 + R * 0.10), b + (1.0 - k) * (deepB * 1.25 + R * 0.10), R * 0.22 * mid + 1e-4); d = lq_smin(mix(a, b, k), both, R * 0.16 * mid + 1e-4) - R * 0.02 * mid; return d;
}

// ---- a morph neither makes nor loses liquid: the mixed field is weighed on a scale of levels, and the level that holds the right amount becomes the surface
const LQ_LEVELS = 256u; const LQ_LOW = -0.25; const LQ_SPAN = 1.0; // in radii of the form
@compute @workgroup_size(4, 4, 4) fn lq_weigh(@builtin(global_invocation_id) id: vec3u) {
  let at = id * 2u; if (any(at >= textureDimensions(lq_formA))) { return; } let p = O.volumeMin.xyz + (vec3f(at) + 0.5) * O.volumeMin.w; let h = O.volumeMin.w * 2.0; let R = LQ.info.y;
  atomicAdd(&lq_scale[0], u32(lm_sat(0.5 - lq_formAt(lq_formA, p) / h) * 256.0)); atomicAdd(&lq_scale[1], u32(lm_sat(0.5 - lq_formAt(lq_formB, p) / h) * 256.0));
  let x = (lq_between(p) / R - LQ_LOW) / LQ_SPAN * f32(LQ_LEVELS); if (x >= f32(LQ_LEVELS) - 1.0) { return; } let i = floor(max(x, 0.0)); let f = u32((max(x, 0.0) - i) * 256.0);
  atomicAdd(&lq_scale[4u + u32(i)], 256u - f); atomicAdd(&lq_scale[5u + u32(i)], f);
}
@compute @workgroup_size(1) fn lq_level() {
  let k = O.info2.z; let want = mix(f32(atomicLoad(&lq_scale[0])), f32(atomicLoad(&lq_scale[1])), smoothstep(0.0, 1.0, k)); var sum = 0.0; var level = LQ_LOW + LQ_SPAN;
  for (var i = 0u; i < LQ_LEVELS; i++) { let c = f32(atomicLoad(&lq_scale[4u + i])); if (sum + c >= want) { level = LQ_LOW + (f32(i) + (want - sum) / max(c, 1.0) - 0.5) / f32(LQ_LEVELS) * LQ_SPAN; break; } sum += c; }
  atomicStore(&lq_scale[2], bitcast<u32>(level * LQ.info.y * smoothstep(0.0, 0.08, k) * smoothstep(1.0, 0.92, k)));
}

@compute @workgroup_size(4, 4, 4) fn lq_compose(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= textureDimensions(lq_shapeOut))) { return; } let p = O.volumeMin.xyz + (vec3f(id) + 0.5) * O.volumeMin.w; let R = LQ.info.y; let time = LQ.info.x;
  var w = lm_warp(p); var q = p; if (O.warpMin.w > 0.5) { let far = R * 0.45; w.shift *= lm_sat(1.0 - 2.0 * w.free) * far / max(length(w.shift), far); let w2 = lm_warp(p - w.shift); q = p - w2.shift * lm_sat(1.0 - 2.0 * w2.free) * far / max(length(w2.shift), far); w = w2; } // homecoming matter does not drag the surface about
  let moved = q; let straight = lm_untwist(q); q = straight.xyz; let n = q / R; let live = O.warpMin.w > 0.5; // from here on in the form as it was made
  // ---- the form, or two of them running into each other
  var d: f32; let k0 = O.info2.z;
  if (k0 > 0.0) { d = lq_between(q) - bitcast<f32>(atomicLoad(&lq_scale[2])); } else { d = lq_formAt(lq_formA, q); }
  let deep = mix(f32(lq_depth[0]), f32(lq_depth[1]), k0) / 65536.0;
  d -= w.swell;
  // ---- slow swell: long waves that travel and never repeat the same way
  if (P.swell > 0.0) {
    let f = 2.4 / P.swellSize; let t = time * P.flow; var o = sin(dot(n, vec3f(1.21, 0.71, -0.92)) * f + t * 0.9) + sin(dot(n, vec3f(-0.96, 1.42, 0.67)) * f - t * 0.72) + 0.6 * sin(dot(n, vec3f(1.71, -1.13, 1.63)) * f + t * 1.1) + 0.35 * sin(dot(n, vec3f(2.6, 2.9, -2.2)) * f - t * 1.7);
    let T = LQ.more.x; d -= select(o * mix(0.05, 1.0, lm_sat(T / R * 1.6)), o, o > 0.0) * 0.34 * P.swell * min(R * 0.12, T * 0.4); // thin limbs may swell but hardly shrink, or they would tear
  }
  // ---- capillary rings run along the slopes of the energy a pulse or a touch leaves behind
  if (P.ripples > 0.0 && w.heat > 0.01) { let h = w.heat; d -= P.ripples * R * 0.030 * sin(h * 20.0 - time * 5.0) * smoothstep(0.03, 0.30, h) * exp(-h * 0.7); }
  if (P.wind > 0.0) { d -= P.wind * R * 0.010 * (lm_noise(n * 5.5 + vec3f(time * 0.9, time * 0.35, 0.0)) + 0.5 * lm_noise(n * 11.0 - vec3f(time * 1.2, 0.0, time * 0.6))); }
  if (LQ.spike.x > 0.0) { let reach = LQ.spike.x * 1.9; if (d < reach + R * 0.12) { d = (d - lq_spikes(q, d, w.heat)) * LQ.spike.w; } else { d = (d - reach) * LQ.spike.w; } }
  // ---- growth: the liquid floods the form behind a round, swollen lip
  if (live && w.phase < 0.999) {
    let g = O.warpSize.xyz / 32.0; let e = g.x; let ph = w.phase + 0.16 * lm_noise(n * 2.6 + 9.0) * smoothstep(0.0, 0.15, w.phase) * smoothstep(1.0, 0.85, w.phase);
    let grad = vec3f(lm_warp(moved + vec3f(e, 0.0, 0.0)).phase - lm_warp(moved - vec3f(e, 0.0, 0.0)).phase, lm_warp(moved + vec3f(0.0, e, 0.0)).phase - lm_warp(moved - vec3f(0.0, e, 0.0)).phase, lm_warp(moved + vec3f(0.0, 0.0, e)).phase - lm_warp(moved - vec3f(0.0, 0.0, e)).phase) / (2.0 * e);
    let cut = (0.52 - ph) / max(length(grad), 0.5 / R); let round = min(R * 0.13, deep * 1.1); d -= min(R * 0.045, deep * 0.35) * exp(-lm_pow2(cut / (R * 0.10) + 0.9)); d = lq_smax(d, cut, round);
  }
  // ---- matter that let go is missing here
  if (w.free > 0.02) { // cut as a true distance, so rays never overstep the ragged edge
    let e = O.warpSize.x / 32.0; let grad = vec3f(lm_warp(moved + vec3f(e, 0.0, 0.0)).free - lm_warp(moved - vec3f(e, 0.0, 0.0)).free, lm_warp(moved + vec3f(0.0, e, 0.0)).free - lm_warp(moved - vec3f(0.0, e, 0.0)).free, lm_warp(moved + vec3f(0.0, 0.0, e)).free - lm_warp(moved - vec3f(0.0, 0.0, e)).free) / (2.0 * e);
    let cut = (w.free + 0.10 * lm_noise(n * 2.3 + 2.0) * smoothstep(0.6, 0.3, w.free) - 0.26) / max(length(grad), 0.7 / R); d = lq_smax(d, cut, min(R * 0.10, LQ.more.x * 0.7));
  }
  d *= straight.w;
  textureStore(lq_shapeOut, id, vec4f(d, w.heat, w.tint, w.phase));
}
`;

/** What the liquid is made of, and how light goes through and round it. */
export const LOOK = /* wgsl */`
// ---- thin films, after Belcour and Barla
fn lq_sense(path: f32, shift: vec3f) -> vec3f {
  let ph = TAU * path * 1e-9; let v = vec3f(5.4856e-13, 4.4201e-13, 5.2481e-13); let c = vec3f(1.6810e6, 1.7953e6, 2.2084e6); let w = vec3f(4.3278e9, 9.3046e9, 6.6121e9);
  var x = v * sqrt(TAU * w) * cos(c * ph + shift) * exp(-ph * ph * w); x.x += 9.7470e-14 * sqrt(TAU * 4.5282e9) * cos(2.2399e6 * ph + shift.x) * exp(-4.5282e9 * ph * ph); x /= 1.0685e-7;
  return vec3f(3.2404542 * x.x - 1.5371385 * x.y - 0.4985314 * x.z, -0.9692660 * x.x + 1.8760108 * x.y + 0.0415560 * x.z, 0.0556434 * x.x - 0.2040259 * x.y + 1.0572252 * x.z);
}
fn lq_filmF(cos1: f32, depth: f32, base: vec3f) -> vec3f {
  let eta = 1.38; let c2s = 1.0 - (1.0 - cos1 * cos1) / (eta * eta); let c2 = sqrt(max(c2s, 0.0)); let r0 = lm_pow2((eta - 1.0) / (eta + 1.0)); let R12 = r0 + (1.0 - r0) * pow(1.0 - cos1, 5.0); let T121 = 1.0 - R12;
  let b = min(base, vec3f(0.9999)); let ior = (1.0 + sqrt(b)) / (1.0 - sqrt(b)); let r1 = lq_square((ior - eta) / (ior + eta)); let R23 = r1 + (1.0 - r1) * pow(1.0 - c2, 5.0);
  let phi = vec3f(PI) + select(vec3f(0.0), vec3f(PI), ior < vec3f(eta)); let path = 2.0 * eta * depth * c2; let R123 = clamp(R12 * R23, vec3f(1e-5), vec3f(0.9999)); let r = sqrt(R123); let Rs = T121 * T121 * R23 / (vec3f(1.0) - R123);
  var I = R12 + Rs; var C = Rs - T121; for (var m = 1; m <= 2; m++) { C *= r; I += C * 2.0 * lq_sense(f32(m) * path, f32(m) * phi); } return max(I, vec3f(0.0));
}
fn lq_square(v: vec3f) -> vec3f { return v * v; }
fn lq_fresnel(c: f32, f0: f32) -> f32 { return f0 + (1.0 - f0) * pow(1.0 - lm_sat(c), 5.0); }

// ---- places a liquid can mirror besides the stage. All are drawn from the same five or six colours.
fn lq_clouds(q: vec2f) -> f32 { let a = lm_noise(vec3f(q * 1.1, LQ.info.x * 0.03)); let b = lm_noise(vec3f(q * 2.3 + a * 1.2, 3.0)); let c = lm_noise(vec3f(q * 5.1 + b * 0.9, 7.0)); return smoothstep(0.02, 0.62, a * 0.75 + b * 0.42 + c * 0.2 + 0.12); }
fn lq_heaven(d: vec3f, soft: f32) -> vec3f {
  let up = max(d.y, 0.0); var c = mix(reflectColorsPick(4u), reflectColorsPick(3u), pow(up, 0.55)); let q = d.xz / (up + 0.22) * 0.9; c = mix(c, vec3f(1.35, 1.30, 1.24), lq_clouds(q) * smoothstep(0.02, 0.22, d.y) * mix(0.95, 0.4, soft));
  let k = max(dot(d, F.keyDir.xyz), 0.0); return c * 1.15 + vec3f(1.0, 0.86, 0.66) * (0.5 * pow(k, 10.0) + 9.0 * smoothstep(0.9965 - soft * 0.02, 0.9985, k));
}
/** A sunlit court with painted walls round a tiled pool, after the film this material comes from. */
fn lq_court(o: vec3f, d: vec3f, soft: f32) -> vec3f {
  let sx = select(-1.0, 1.0, d.x > 0.0); let sz = select(-1.0, 1.0, d.z > 0.0); let half = vec2f(3.1, 3.7); let low = -1.75; let tx = (sx * half.x - o.x) / select(d.x, 1e-4 * sx, abs(d.x) < 1e-4); let tz = (sz * half.y - o.z) / select(d.z, 1e-4 * sz, abs(d.z) < 1e-4); let t = min(tx, tz); let p = o + d * t; let e = (0.010 + soft * 0.6) * t;
  let onX = tx < tz; let n = select(vec3f(0.0, 0.0, -sz), vec3f(-sx, 0.0, 0.0), onX); let side = select(select(1u, 2u, sz > 0.0), select(0u, 5u, sx > 0.0), onX); let top = array<f32, 4>(2.9, 1.7, 2.2, 1.35)[select(select(0u, 1u, sz > 0.0), select(2u, 3u, sx > 0.0), onX)];
  let along = select(p.x, p.z, onX); let sky = lq_heaven(d, soft); let sun = F.keyDir.xyz; let facing = lm_sat(dot(n, sun));
  // a wall: plaster, a slanting shadow edge, warm light coming back from the ground
  let line = smoothstep(-e, e, p.y + along * 0.42 * sx * sz - 0.15); var lit = mix(0.42, 1.5, line * smoothstep(0.02, 0.30, facing)) + 0.22 * smoothstep(1.2, -1.8, p.y); let grain = 1.0 + 0.10 * lm_noise(vec3f(along * 2.0, p.y * 3.0, f32(side))) * (1.0 - soft);
  var wall = reflectColorsPick(side) * lit * grain; let coping = smoothstep(top - 0.16 - e, top - 0.16 + e, p.y); wall = mix(wall, vec3f(1.25, 1.05, 0.88) * (0.45 + facing), coping);
  // an arch and a round window with coloured frames
  let a = select(vec2f(along - 0.9, p.y - 0.25), vec2f(along + 0.9, max(p.y + 0.35, 0.0)), onX); let hole = length(a) - select(0.62, 0.72, onX); wall = mix(wall, mix(reflectColorsPick(2u), vec3f(1.0, 0.9, 0.8), 0.15) * (0.5 + 0.8 * facing), smoothstep(0.14 + e, 0.14 - e, hole)); wall = mix(wall, select(sky, reflectColorsPick(0u) * 0.16, onX), smoothstep(e, -e, hole));
  var c = mix(wall, sky, smoothstep(top - e, top + e, p.y));
  // the pool: every tile its own blue, light nets on the ground, a pale rim
  if (d.y < 0.0) {
    let s = (low - o.y) / d.y; let g = o + d * s; let wide = (0.010 + soft * 0.6) * s; let inside = max(abs(g.x) - half.x + 0.75, abs(g.z) - half.y + 0.85); let u = g.xz / 0.21; let cell = floor(u); let f = abs(fract(u) - 0.5); let h = lm_rand(u32(i32(cell.x) + 512) * 1024u + u32(i32(cell.y) + 512), 5u);
    let fine = smoothstep(0.30, 0.05, wide / 0.21); let grout = smoothstep(0.43, 0.47, max(f.x, f.y)) * fine; var tile = mix(reflectColorsPick(5u), reflectColorsPick(3u), 0.25 + 0.6 * mix(0.5, h, fine)) * (0.65 + 0.6 * mix(0.5, h, fine)); if (h > 0.93) { tile = mix(tile, reflectColorsPick(1u) * 1.2, fine); }
    let net = lm_noise(vec3f(g.xz * 2.3 + lm_noise(vec3f(g.xz * 1.6, LQ.info.x * 0.35)), LQ.info.x * 0.25)); tile += vec3f(0.55, 0.8, 0.75) * pow(1.0 - lm_sat(abs(net) * 5.0), 3.0) * 0.55; tile = mix(tile, vec3f(0.72, 0.80, 0.76), grout * 0.5);
    let shine = 0.04 + 0.7 * pow(1.0 - lm_sat(-d.y), 4.0); tile = mix(tile, reflectColorsPick(4u), shine); let paving = mix(reflectColorsPick(1u), vec3f(1.1, 0.86, 0.68), 0.55) * (0.95 - 0.25 * smoothstep(0.42, 0.47, max(abs(fract(g.x * 1.6) - 0.5), abs(fract(g.z * 3.1) - 0.5))) * fine);
    var ground = mix(tile, vec3f(1.2, 1.08, 0.95), smoothstep(-wide, wide, inside)); ground = mix(ground, paving, smoothstep(0.17 - wide, 0.17 + wide, inside)); c = mix(c, ground, smoothstep(-wide, wide, (t - s)));
  }
  return c;
}
/** A dark hall with tall light boxes: the classic chrome picture, in colour. */
fn lq_boxes(d: vec3f, e: f32, flat: f32, az: f32, h: f32) -> vec3f {
  let n = 7.0; let k = floor(az * n); let f = fract(az * n) - 0.5; let id = u32(k); let wide = mix(0.10, 0.33, lm_rand(id, 61u)); let tall = mix(0.7, 2.1, lm_rand(id, 62u)); let s = e * n / TAU / flat;
  let bar = smoothstep(wide + s, wide - s, abs(f)) * smoothstep(tall + e * 2.0, tall - e * 2.0, h) * smoothstep(-0.05 - e, -0.05 + e, h); let fall = 1.0 - 0.45 * lm_pow2(f / wide) * step(abs(f), wide); return reflectColorsPick(id % 4u) * mix(1.5, 3.2, lm_rand(id, 63u)) * (0.62 + 0.5 * lm_sat(h * 0.8)) * fall * bar;
}
fn lq_gallery(o: vec3f, d0: vec3f, soft: f32) -> vec3f {
  let d = normalize(d0 + o * 0.08); let e = 0.012 + soft * 0.55; let flat = max(length(d.xz), 1e-4); let az = atan2(d.x, d.z) / TAU + 0.5; let h = d.y / flat;
  let wall = mix(reflectColorsPick(5u) * 0.12, reflectColorsPick(4u) * 0.40, smoothstep(-0.2, 1.1, h)) + reflectColorsPick(4u) * 0.75 * exp(-lm_pow2((h - 0.02) / (0.16 + soft))); var c = wall + lq_boxes(d, e, flat, az, h);
  let roof = smoothstep(0.80 - e, 0.80 + e, d.y) * (1.0 - 0.85 * smoothstep(0.02 + e, 0.0, abs(d.x) - 0.03)); c = mix(c, vec3f(3.0, 2.9, 2.8), roof);
  // the floor is polished: it shows the hall upside down, darker and softer the steeper you look
  let down = smoothstep(-0.05 + e * 0.6, -0.05 - e * 0.6, h); let steep = lm_sat(-d.y); let mirror = lq_boxes(vec3f(d.x, -d.y, d.z), e + 0.10 + 0.25 * steep, flat, az, -h - 0.05); let ground = reflectColorsPick(4u) * mix(0.34, 0.10, steep) + reflectColorsPick(5u) * 0.10 + mirror * mix(0.55, 0.16, sqrt(steep)); return mix(c, ground, down);
}
/** Open sky over dunes. */
fn lq_open(o: vec3f, d: vec3f, soft: f32) -> vec3f {
  let e = 0.006 + soft * 0.5; let ridge = 0.05 * sin(d.x * 5.0 + 1.0) + 0.035 * sin(d.z * 7.0 + d.x * 3.0); let sky = lq_heaven(d, soft); let y = d.y - ridge; var land = mix(reflectColorsPick(1u), reflectColorsPick(0u), smoothstep(-0.02, -0.55, y)); let wave = sin(d.x / max(-y, 0.05) * 1.7 + sin(d.z / max(-y, 0.05)) * 1.4); land *= 0.8 + 0.35 * wave * smoothstep(-0.03, -0.2, y) * (1.0 - soft); land = mix(land, reflectColorsPick(2u), smoothstep(-0.55, -1.0, y));
  return mix(land * 1.05, sky, smoothstep(-e, e, y));
}
/** Broad flowing bands of colour with a few bright edges. */
fn lq_ribbons(o: vec3f, d: vec3f, soft: f32) -> vec3f {
  let a = LQ.info.x * 0.07; var q = d * 1.35 + o * 0.12; q += 0.55 * sin(q.yzx * 2.3 + vec3f(a, 1.3, 2.1 - a)); q += 0.28 * sin(q.zxy * 4.1 + vec3f(2.0, a, 0.4)); let x = 0.5 + 0.5 * sin(q.x * 1.9 + q.y * 2.6 - q.z * 0.8); var c = reflectColorsAt(x) * (0.55 + 1.15 * lm_sat(0.45 + 0.6 * d.y)); let edge = sin(q.x * 5.1 - q.y * 3.7 + 1.0);
  c += vec3f(1.9) * smoothstep(0.93 - soft * 0.6, 1.0, edge) * (1.0 - soft) * smoothstep(-0.35, 0.3, d.y); c *= mix(1.0, 0.18, smoothstep(0.25, 0.9, sin(q.y * 3.3 + q.z * 2.2))); return c + vec3f(2.2) * smoothstep(0.86, 0.93 + soft * 0.1, d.y);
}
/** Light from far away in a direction. */
fn lq_far(at: vec3f, d: vec3f, rough: f32) -> vec3f {
  let own = lm_reflect(d, rough); let kind = i32(P.reflects + 0.5); if (kind == 0 || P.reflectAmount <= 0.0) { return own; } let o = clamp((at - LQ.centre.xyz) / LQ.centre.w, vec3f(-1.4), vec3f(1.4)) * 0.45; let soft = lm_sat(rough * rough * 1.2); var c: vec3f;
  if (kind == 1) { c = lq_court(o, d, soft); } else if (kind == 2) { c = lq_gallery(o, d, soft); } else if (kind == 3) { c = lq_open(o, d, soft); } else { c = lq_ribbons(o, d, soft); } return mix(own, c * F.env.x, P.reflectAmount);
}
/** Rays still to be followed. Collecting them keeps one copy of the world in the shader, which compiles many times faster. */
struct Ray { at: vec3f, rough: f32, d: vec3f, kind: f32, w: vec3f } // kind: 0 mirrored, 1 seen through, 2 far things only
var<private> lq_rays: array<Ray, 8>;
var<private> lq_count: i32 = 0;
fn lq_follow(at: vec3f, d: vec3f, w: vec3f, rough: f32, kind: f32) { if (lq_count < 8 && max(w.x, max(w.y, w.z)) > 0.012) { lq_rays[lq_count] = Ray(at, rough, d, kind, w); lq_count++; } }
/** Light arriving along a ray: other things on the stage, the ground, then the surroundings. \`seen\` 1 when looking through the liquid. */
fn lq_world(at: vec3f, d: vec3f, rough: f32, through: f32, jitter: f32) -> vec3f {
  let bent = dot(d, normalize(at - F.cam.xyz)); let seen = through * smoothstep(0.55, 0.93, bent);
  var c = lq_far(at, d, rough); if (through > 1.5) { return c; } let ahead = dot(d, F.fwd.xyz); let room = select(P.reflectAmount, 0.0, P.reflects < 0.5);
  if (ahead > 0.0 && F.sky[4].w < 2.5) { // what the camera sees there
    let q = lm_screen(at + d * 60.0 * LQ.centre.w); let edge = max(abs(q.x - 0.5), abs(q.y - 0.5)); let k = smoothstep(0.02, 0.30, ahead) * smoothstep(0.95, 0.45, edge) * mix(0.85 * (1.0 - room), 1.0, seen); if (k > 0.0) { c = mix(c, lm_background(d, q.xy), k); }
  }
  if (LQ.floor.y > 0.5 && d.y < -1e-3) { // the ground: exact plane, the picture of it where it is on screen
    let t = (LQ.floor.x - at.y) / d.y;
    if (t > 0.0) {
      let g = at + d * t; let q = lm_screen(g); let away = distance(g.xz, LQ.floorAt.xz); let there = smoothstep(LQ.floor.z, LQ.floor.z * 0.45, away) * mix(mix(1.0, smoothstep(1.1, 0.05, t / LQ.centre.w) * 0.7, room), 1.0, seen); let up = vec3f(0.0, 1.0, 0.0);
      let sun = lm_shadow(g, up, vec2f(jitter * 97.0, jitter * 41.0)); var fc = LQ.floorColor.rgb * (F.keyColor.rgb * F.keyDir.y * mix(0.12, 1.0, sun) + lm_irradiance(up)); let h = max(LQ.centre.y - g.y, 0.05) / LQ.centre.w; let flat = length(g.xz - LQ.centre.xz) / LQ.centre.w; fc *= 1.0 - 0.45 * exp(-flat * flat * 1.4) / (0.6 + h * h);
      if (q.z > 0.0 && all(q.xy > vec2f(0.0)) && all(q.xy < vec2f(1.0))) { let z = textureLoad(lm_sceneZ, vec2i(q.xy * F.size.xy), 0).r; let e = smoothstep(0.5, 0.42, max(abs(q.x - 0.5), abs(q.y - 0.5))); if (abs(z - q.z) < 0.04 * q.z) { fc = mix(fc, textureSampleLevel(lm_scene, lm_linear, q.xy, min(rough * 6.0 + 0.5, 5.0)).rgb, e); } }
      c = mix(c, fc, there * lm_sat(1.0 - rough * 0.4));
    }
  }
  if (ahead > -0.5) { // things standing near: a short walk through the picture
    let n = i32(LQ.info.w); let reach = LQ.centre.w * 3.2; var t0 = 0.0;
    for (var i = 0; i < n; i++) {
      let t = reach * pow((f32(i) + 0.35 + 0.65 * jitter) / f32(n), 1.5); let q = lm_screen(at + d * t); if (q.z <= 0.0 || any(q.xy < vec2f(0.0)) || any(q.xy > vec2f(1.0))) { break; } let z = textureLoad(lm_sceneZ, vec2i(q.xy * F.size.xy), 0).r; let deeper = q.z - z;
      if (deeper > 0.0 && deeper < (t - t0) * 1.2 + 0.12 * LQ.centre.w && z < 1e5) { let ray = lm_rayDir(q.xy); let height = F.cam.y + ray.y * z / max(dot(ray, F.fwd.xyz), 0.05); if (LQ.floor.y > 0.5 && height < LQ.floor.x + 0.02 * LQ.centre.w) { break; } let e = smoothstep(0.5, 0.40, max(abs(q.x - 0.5), abs(q.y - 0.5))); c = mix(c, textureSampleLevel(lm_scene, lm_linear, q.xy, min(rough * 5.0 + 0.3, 5.0)).rgb, e * 0.95); break; } t0 = t;
    }
  }
  return c;
}

// ---- things inside clear liquid: seeds or bubbles, one per cell of a loose lattice
struct Seed { d: f32, c: vec3f, r: f32, id: u32, leave: f32 }
fn lq_seed(p: vec3f, dir: vec3f) -> Seed {
  let size = LQ.info.y * pow(LQ.more.x / LQ.info.y, 0.68) * 0.40 * P.insideSize; let rise = vec3f(0.0, LQ.info.x * P.flow * select(0.0, 0.045, P.inside > 1.5) * LQ.info.y, 0.0); let q = (p - rise) / size; let i = floor(q); let f = fract(q) - 0.5; let h = lm_pcg(u32(i32(i.x) + 64) + u32(i32(i.y) + 4096) * 257u + u32(i32(i.z) + 64) * 1048583u); let r4 = lm_rand4(h & 0xffffffu); var s: Seed; s.id = h & 0xffffffu;
  let edge = (0.5 - f * sign(dir)) / max(abs(dir), vec3f(1e-4)); s.leave = (min(edge.x, min(edge.y, edge.z)) + 0.004) * size; let r = mix(0.13, 0.30, r4.w) * select(1.0, mix(0.25, 0.85, r4.w * r4.w), P.inside > 1.5); let room = 0.46 - r * 1.35; let c = (r4.xyz * 2.0 - 1.0) * room; s.r = r * size; s.c = (i + 0.5 + c) * size + rise; s.d = 1e3; if (r4.x * 0.999 > P.insideAmount) { return s; }
  if (lq_shape(s.c) > -s.r * 1.25) { return s; } let v = f - c; let long = select(1.42, 1.0, P.inside > 1.5); let axis = normalize(vec3f(r4.y - 0.5, 1.6, r4.z - 0.5)); s.d = lq_egg(v * size, vec4f(0.0, 0.0, 0.0, s.r), vec4f(axis, long)); return s;
}
/** How much liquid lies between a place inside and the light. */
fn lq_toLight(p: vec3f, l: vec3f) -> f32 { var sum = 0.0; let R = LQ.info.y; var was = 0.0; for (var i = 0; i < 5; i++) { let t = R * 0.055 * f32((i + 1) * (i + 1)); let d = map(p + l * t); sum += lm_sat(0.5 - d / (R * 0.06)) * (t - was); was = t; } return sum / R; }

/** Light that comes out of clear liquid towards the eye: refracted in, absorbed, bounced once, refracted out. */
fn lq_through(s: Surface, tint: vec3f, rough: f32, enters: vec3f) -> vec3f {
  let k = 1.0 / O.info2.x; let ior = P.ior; let R = LQ.info.y; let eps = select(O.volumeMin.w * 0.05, lq_me.w * 0.004, lq_lone); let size = select(R, lq_me.w, lq_lone); // colour depth follows the thickness of the matter, so thin letters are as rich as a ball; loose drops lie in between
  let Q = select(LQ.more.x, sqrt(LQ.more.x * lq_me.w), lq_lone); let sigma = -log(clamp(tint, vec3f(0.004), vec3f(0.996))) * P.density * 1.15 / Q; let L = normalize((O.inverse * vec4f(F.keyDir.xyz, 0.0)).xyz);
  var o = lq_p; var dir = normalize((O.inverse * vec4f(refract(-s.view, s.nor, 1.0 / ior), 0.0)).xyz); var T = enters; var sum = vec3f(0.0); let milk = P.milk; let sky = lm_irradiance(s.nor); let glowIn = tint * milk;
  let low = LQ.info.w < 1.0; let bounces = select(3, 1, low); for (var b = 0; b < bounces; b++) {
    var t = eps * 6.0; var ok = false; var hit: Seed; hit.d = 1e3; var seeded = false; let limit = select(select(60, 26, b > 0), select(22, 14, b > 0), low);
    for (var i = 0; i < limit; i++) {
      let p = o + dir * t; let d = -map(p); if (d < eps && i > 0) { ok = true; break; } var go = max(d * 0.92, eps * 1.6);
      if (P.inside > 0.5 && !lq_lone && b < 2) { let q = lq_seed(p, dir); if (q.d < eps) { hit = q; seeded = true; break; } go = min(go, min(max(q.d * 0.9, eps), q.leave)); }
      t += go; if (t > size * 5.0) { break; }
    }
    let p = o + dir * t; let through = exp(-sigma * t);
    if (milk > 0.0) { // light scattered on the way: three places along the first stretch, one on later ones. The body is a lens, so the side away from the lamp burns brightest
      let parts = select(1, 3, b == 0 && !lq_lone && !low); let dt = t / f32(parts); let fog = 1.0 - exp(-milk * 2.6 * dt / Q); let warm = mix(tint, vec3f(1.0), 0.10);
      for (var j = 0; j < parts; j++) {
        let q = o + dir * dt * (f32(j) + 0.45); let way = lq_toLight(q, L); let shade = exp(-(sigma * 0.62 + milk * 0.55 / Q) * way * R); let side = dot(q / size, -L); let focus = 0.55 + 2.4 * lm_pow2(lm_sat(side * 0.75 + 0.25));
        sum += T * fog * warm * (F.keyColor.rgb * shade * focus * 0.62 + sky * (0.45 + 0.35 * exp(-max(-map(q), 0.0) * 3.0 / Q))); T *= (1.0 - fog) * exp(-sigma * dt);
      } T /= max(through, vec3f(1e-5)); }
    T *= through;
    if (seeded) {
      let n = lq_seedNormal(p, hit); if (P.inside < 1.5) { // a seed: soft body, small bright highlight, lit through the liquid
        let nw = normalize((O.matrix * vec4f(n, 0.0)).xyz); let c = insideColorsPick(hit.id >> 3u) * (0.85 + 0.3 * lm_rand(hit.id, 3u)); let shade = exp(-sigma * lq_toLight(p + n * hit.r * 0.3, L) * R * 0.55); let nl = lm_sat(dot(nw, F.keyDir.xyz) * 0.75 + 0.25); let rr = reflect(dir, n); let hl = pow(max(dot(normalize((O.matrix * vec4f(rr, 0.0)).xyz), F.keyDir.xyz), 0.0), 220.0);
        sum += T * (c * (F.keyColor.rgb * nl * shade * 0.95 + lm_irradiance(nw) * 1.25 + 0.10) + hl * 5.0 * shade + lq_fresnel(dot(-dir, n), 0.03) * 0.35); return sum;
      }
      // a bubble: a bright rim, the picture behind it nearly unbent
      let c = dot(-dir, n); let fr = pow(1.0 - lm_sat(c), 2.6); let w = normalize((O.matrix * vec4f(reflect(dir, n), 0.0)).xyz); lq_follow(s.pos, w, T * fr * 0.9, 0.05, 2.0); sum += T * pow(max(dot(w, F.keyDir.xyz), 0.0), 300.0) * 6.0; T *= (1.0 - fr * 0.85); o = p + dir * max(2.0 * c * hit.r, eps * 8.0); continue;
    }
    if (!ok) { lq_follow(s.pos, normalize((O.matrix * vec4f(dir, 0.0)).xyz), T * 0.6, 0.2, 2.0); return sum; }
    let n = -lq_normal(p); let out = refract(dir, n, ior); let at = (O.matrix * vec4f(p, 1.0)).xyz;
    if (dot(out, out) > 0.1) {
      let f = lq_fresnel(dot(-dir, n), 0.03); var again = 0.0; if (!lq_lone && !low) { for (var i = 1; i <= 7; i++) { let q = p - n * eps * 4.0 + out * R * 0.055 * f32(i * i); again += lm_sat(0.5 - map(q) / (R * 0.05)) * 0.055 * f32(2 * i - 1); } } // the ray may enter the liquid again further on
      let w = normalize((O.matrix * vec4f(out, 0.0)).xyz); let more = exp(-sigma * again * R); let W = T * (1.0 - f) * more; sum += T * (1.0 - more) * glowIn * sky * 0.6;
      if (P.dispersion > 0.0 && b == 0) { let e = P.dispersion * 0.09; for (var i = 0; i < 3; i++) { var a = refract(dir, n, ior + e * f32(i - 1)); if (dot(a, a) < 0.1) { a = out; } lq_follow(at, normalize((O.matrix * vec4f(a, 0.0)).xyz), W * vec3f(f32(i == 0), f32(i == 1), f32(i == 2)), rough, 1.0); } } else { lq_follow(at, w, W, rough, 1.0); }
      T *= f; if (b == bounces - 1 || f < 0.06) { return sum; }
    }
    dir = reflect(dir, n); o = p + n * eps * 3.0;
  }
  lq_follow(s.pos, normalize((O.matrix * vec4f(dir, 0.0)).xyz), T, 0.15, 2.0); return sum;
}
fn lq_seedNormal(p: vec3f, q: Seed) -> vec3f { let e = q.r * 0.04; let a = lq_seed(p + vec3f(e, 0.0, 0.0), q.c).d - lq_seed(p - vec3f(e, 0.0, 0.0), q.c).d; let b = lq_seed(p + vec3f(0.0, e, 0.0), q.c).d - lq_seed(p - vec3f(0.0, e, 0.0), q.c).d; let c = lq_seed(p + vec3f(0.0, 0.0, e), q.c).d - lq_seed(p - vec3f(0.0, 0.0, e), q.c).d; return normalize(vec3f(a, b, c) + 1e-7); }

/** What a mirror sees: the liquid itself first, then the world. */
fn lq_mirror(s: Surface, r: vec3f, rough: f32, w: vec3f) -> vec3f {
  let dir = normalize((O.inverse * vec4f(r, 0.0)).xyz); let lone = lq_lone; lq_lone = false; let R = LQ.info.y; let eps = O.volumeMin.w; let n0 = normalize((O.inverse * vec4f(s.nor, 0.0)).xyz); var t = eps * 2.5; let o = lq_p + n0 * eps * 1.3; var hit = false;
  for (var i = 0; i < i32(LQ.info.w * 2.2); i++) { let q = o + dir * t; let d = map(q); if (d < eps * 0.12) { hit = i > 0; break; } t += max(d, eps * 0.8); if (t > R * 2.6 || any(q < O.marchMin.xyz) || any(q > O.marchMin.xyz + O.marchSize.xyz)) { break; } }
  var c = vec3f(0.0);
  var n = vec3f(0.0); let q = o + dir * t; if (hit) { n = lq_normal(q); hit = dot(n, dir) < -0.02; }
  if (hit) {
    let nw = normalize((O.matrix * vec4f(n, 0.0)).xyz); let at = (O.matrix * vec4f(q, 1.0)).xyz; let r2 = reflect(r, nw); let cs = lm_sat(dot(-r, nw)); 
    let own = s.color; let F0 = mix(vec3f(0.04), own, s.metal); let fr = F0 + (1.0 - F0) * pow(1.0 - cs, 5.0); let nl = lm_sat(dot(nw, F.keyDir.xyz)); lq_follow(at, r2, w * fr * 0.9, max(rough, 0.12), 2.0); c = w * own * (1.0 - s.metal) * (F.keyColor.rgb * nl * 0.75 + lm_irradiance(nw));
  } else { lq_follow(s.pos, r, w, rough, 0.0); }
  lq_lone = lone; return c;
}

fn lq_look(s: ptr<function, Surface>, u: UnitInfo) {
  let R = LQ.info.y; let n = lq_p / R; let time = LQ.info.x * P.flow; var t = lm_sat(0.5 + 0.55 * n.y + 0.15 * n.x) ; var folds = 0.0;
  if (P.swirl > 0.0) { // marbling: colours folded into each other by a slow current
    let z = P.swirlSize; var q = n * 1.15 / z + vec3f(0.0, -time * 0.045, time * 0.02); let a = vec3f(lm_noise(q), lm_noise(q + 5.3), lm_noise(q + 9.1)); q += a * 1.35; let b = vec3f(lm_noise(q * 1.7 + 2.0), lm_noise(q * 1.7 + 7.7), 0.0); q += b * 0.55; folds = lm_noise(q * 1.3 + 1.0) + 0.35 * a.x; t = mix(t, 0.5 - 0.5 * cos((folds * 1.7 + n.y * 0.35 + 0.2) * TAU), P.swirl);
  }
  var paint = colorsAt(lm_sat(t + u.tint)); if (P.swirl > 0.0) { let m = max(P.colorsCount, 1.0); let x = lm_sat(t + u.tint) * (m - 0.001); let i = u32(x); let y = fract(x); let next = min(i + 1u, u32(m) - 1u); let w = clamp((*s).pixel * 6.0 / LQ.info.y, 0.02, 0.5); let line = smoothstep(1.0 - w * 1.5, 1.0, y); paint = mix(paint, mix(colorsPick(i) * (0.86 + 0.28 * y), colorsPick(next) * 0.86, line), P.swirl); }
  (*s).color = mix(paint, u.color.rgb, u.color.a); (*s).roughness = max(P.roughness, 0.02); (*s).metal = P.metal; (*s).specular = 1.0; (*s).scatter = 0.0; (*s).film = P.film;
  if (P.film > 0.0) { // the film drains downwards and swims in slow eddies
    let q = n * 1.35 + vec3f(0.0, -time * 0.05, 0.0); let a = lm_noise(q + vec3f(0.0, 0.0, time * 0.04)); let b = lm_noise(q * 2.1 + a * 1.6 + 4.0); let c = lm_noise(q * 4.6 + b * 1.5 + 8.0); (*s).filmDepth = P.filmDepth * max(1.0 + P.filmFlow * (0.55 * a + 0.38 * b + 0.16 * c - 0.32 * n.y), 0.08);
  }
  if (P.glow > 0.0 || u.heat * P.react > 0.01) { // molten: a skin that cools in plates, light in the cracks between them
    let q = n * 1.9 + vec3f(0.0, -time * 0.05, 0.0); let w = vec3f(lm_noise(q * 0.9 + 3.0), lm_noise(q * 0.9 + 11.0), lm_noise(q * 0.9 + 17.0)) * 0.7; let c = abs(lm_noise(q * 1.5 + w)); let e = abs(lm_noise(q * 3.4 + w * 2.0 + 6.0)); let crack = pow(1.0 - lm_sat(c * 3.1), 3.0) + 0.45 * pow(1.0 - lm_sat(e * 3.6), 3.0) * (1.0 - lm_sat(c * 2.0)); let pool = smoothstep(0.05, 0.5, lm_noise(q * 0.55 + 21.0 + w * 0.4));
    let hot = lm_sat(P.glow * mix(0.55 + 0.45 * pool, crack + 0.55 * pool, P.crust) + u.heat * P.react * 0.55); (*s).emissive = glowColorsAt(hot) * pow(hot, 1.6) * 4.2 * smoothstep(0.02, 0.2, hot); let skin = P.crust * lm_sat(1.0 - hot * 1.4) * lm_sat(P.glow * 3.0); (*s).roughness = mix((*s).roughness, 0.55 + 0.25 * e, skin); (*s).color = mix((*s).color, (*s).color * (0.55 + 0.8 * e), skin); (*s).metal = mix((*s).metal, 0.0, skin);
  }
}

`;

/** Replaces the engine's lm_shade for both parts. */
export const LIGHT = /* wgsl */`
fn light(s0: Surface, u: UnitInfo, pixel: vec2f, spread: f32) -> vec3f {
  var s = s0; s.nor = normalize(s.nor); let nov = clamp(dot(s.nor, s.view), 0.01, 1.0); let jitter = lm_ign(pixel, F.jitter.z); let ao0 = mix(1.0, textureSampleLevel(lm_aoMap, lm_linear, pixel * F.size.zw, 0.0).r, F.env.w); let clear = P.clear * (1.0 - s.metal);
  let rough = clamp(sqrt(sqrt(lm_sat(pow(s.roughness, 4.0) + min(spread * 0.12, 0.02)))), 0.02, 1.0); let f1 = lm_pow2((P.ior - 1.0) / (P.ior + 1.0)); let base = mix(vec3f(f1), s.color, s.metal); var fr = base + (max(vec3f(1.0 - rough * 0.6), base) - base) * pow(1.0 - nov, 5.0); if (s.film > 0.0) { fr = mix(fr, lq_filmF(nov, s.filmDepth, mix(max(base, vec3f(0.05)), base, s.metal)), s.film); }
  // sun and lamps: the engine's own highlight
  let sun = lm_shadow(s.pos, s.geo, pixel); var k = s; k.color = s.color * (1.0 - clear) * (1.0 - 0.6 * P.milk); let a = max(rough * rough, 0.0016); var o = lm_light(k, fr, k.color * (1.0 - s.metal), a, nov, F.keyDir.xyz, F.keyColor.rgb * mix(sun, 1.0, clear * 0.7), F.keyDir.w * 0.6);
  for (var i = 0u; i < u32(F.lightInfo.x); i++) { let L = F.lights[i * 2u]; let v = L.xyz - s.pos; let d2 = dot(v, v); let fade = lm_pow2(lm_sat(1.0 - lm_pow2(d2 / (L.w * L.w)))); if (fade > 0.0) { let d = sqrt(d2); o += lm_light(k, fr, k.color * (1.0 - s.metal), a, nov, v / d, F.lights[i * 2u + 1u].rgb * fade / (d2 + 0.01), 0.05); } }
  // body colour and light that wanders under the skin
  let sky = lm_irradiance(s.nor); let body = 1.0 - s.metal; var ao = ao0;
  if (body > 0.0 && clear < 1.0) {
    let dir = normalize((O.inverse * vec4f(s.nor, 0.0)).xyz); let R = LQ.info.y; let open = lm_sat(0.45 + 0.55 * map(lq_p + dir * R * 0.10) / (R * 0.10)) * lm_sat(0.4 + 0.6 * map(lq_p + dir * R * 0.25) / (R * 0.25)); ao = min(ao0, mix(0.35, 1.0, open)); o += sky * s.color * lm_bounce(ao, s.color) * (1.0 - clear) * body * (1.0 - 0.5 * P.milk);
    if (P.milk > 0.0) { let L = normalize((O.inverse * vec4f(F.keyDir.xyz, 0.0)).xyz); let thick = lq_toLight(lq_p - dir * R * 0.05, L); let sig = -log(clamp(s.color, vec3f(0.01), vec3f(0.99))) * (0.6 + P.density) * 1.5; let soft = exp(-sig * thick) ; let wrap = lm_sat(dot(s.nor, F.keyDir.xyz) * 0.5 + 0.5); o += (1.0 - clear) * P.milk * (F.keyColor.rgb * soft * mix(0.35, 1.0, wrap) * mix(s.color, vec3f(1.0), 0.10) * mix(0.55, 1.0, sun) * 0.85 + sky * s.color * 0.5 * ao); }
  }
  let r = reflect(-s.view, s.nor); o += lq_mirror(s, r, rough, fr * mix(1.0, lm_sat(ao0 * 1.25), 0.45)); if (clear > 0.0) { let pass_ = (vec3f(1.0) - lm_sat3(fr)) * clear; o += lq_through(s, s.color, rough * 0.8, pass_); }
  for (var i = 0; i < lq_count; i++) { let q = lq_rays[i]; o += q.w * lq_world(q.at, q.d, q.rough, q.kind, jitter); } return o + s.emissive;
}
`;

/** The clear parts of a shadow: light finds its way through some of the map's texels. */
export const SHADOWED = /* wgsl */`
fn shadowed(p: vec3f, pixel: vec2f) -> bool { let hole = P.clear * (1.0 - P.metal) * 0.62; return hole <= 0.0 || fract(52.9829189 * fract(dot(floor(pixel), vec2f(0.06711056, 0.00583715)))) > hole; }
`;

/** A drop that has flown out of the marched box is drawn as a mesh; inside it belongs to the volume. */
export const DROP_VERTEX = /* wgsl */`
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  let a = lm_state(u.id, 0u, 3u); let c = (O.inverse * vec4f(u.pos, 1.0)).xyz; let r = a.x / O.info2.x * 1.6; let inside = LQ.info.z > 0.5 && all(c - r > O.marchMin.xyz) && all(c + r < O.marchMin.xyz + O.marchSize.xyz);
  if (a.x <= 0.0 || inside) { (*v).pos = vec3f(0.0); return; } let l = length(u.vel); let axis = select(vec3f(0.0, 1.0, 0.0), lm_unrotate(u.quat, u.vel / max(l, 1e-6)), l > 1e-4); let t = max(a.y, 0.3); let w = 1.0 / sqrt(t); let n = (*v).nor; let al = dot(n, axis);
  (*v).pos = (n - axis * al) * w + axis * al * t; (*v).nor = normalize((n - axis * al) / w + axis * al / t); (*v).aux = vec4f(a.x, t, 0.0, 0.0);
}`;
export const DROP_SURFACE = /* wgsl */`
fn lq_dropPlace(s: Surface, u: UnitInfo) { let k = 1.0 / O.info2.x; lq_p = (O.inverse * vec4f(s.pos, 1.0)).xyz; lq_lone = true; lq_me = vec4f((O.inverse * vec4f(u.pos, 1.0)).xyz, s.aux.x * k); let v = (O.inverse * vec4f(u.vel, 0.0)).xyz; let l = length(v); lq_axis = vec4f(select(vec3f(0.0, 1.0, 0.0), v / max(l, 1e-6), l > 1e-4), s.aux.y); }
fn surface(s: ptr<function, Surface>, u: UnitInfo) { lq_dropPlace(*s, u); lq_look(s, u); }
`;
export const BODY_SURFACE = 'fn surface(s: ptr<function, Surface>, u: UnitInfo) { lq_p = (*s).local; lq_look(s, u); }';
