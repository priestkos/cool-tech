// Units on the GPU: their state, their anchors, the object they belong to, and what a material gets to see of them.
import { layout } from '../params.js';

const V4 = (length = 1) => ({ type: 'vec4s', length });

export const OBJECT_FIELDS = {
  matrix: V4(4), prevMatrix: V4(4), inverse: V4(4),
  boundsA: V4(2),   // centre, radius | half size, thickness as a ball's radius if a companion measured it (form now)
  boundsB: V4(2),   // the same for the form it turns into
  volumeMin: V4(),  // corner of the volume box in object space, w voxel size
  volumeSize: V4(), // its size, w 1 when a volume is baked
  marchMin: V4(),   // the box rays are marched in; larger than the volume when a companion throws matter outside it
  marchSize: V4(),
  warpMin: V4(),    // corner of the displacement grid, w 1 when fields shift this object
  warpSize: V4(),
  info: V4(),       // object number, unit count, seconds, blend from last state to this one
  twist: V4(3),     // spin with a twist: axis, radians | middle, 1 / half length, sway, seconds | radians and seconds of the last step
  info2: V4(),      // object scale, unit spacing (object units), morph 0..1, seconds of the last frame
  bones: V4(),      // where the bones of the second form start, first form has bones, second has, where last frame's start
  tint: V4(),       // free for hosts: multiplies the final colour
};
export const OBJECT_PLAN = layout(OBJECT_FIELDS, 'ObjectInfo');
const struct = Object.entries(OBJECT_FIELDS).map(([k, s]) => `  ${k}: ${/^(matrix|prevMatrix|inverse)$/.test(k) ? 'mat4x4f' : s.length === 1 ? 'vec4f' : `array<vec4f, ${s.length}>`},`).join('\n');

export const UNIT_BYTES = 144;

export const UNIT_STRUCTS = /* wgsl */`
struct Unit {
  pos: vec3f, scale: f32,
  quat: vec4f,
  vel: vec3f, phase: f32,
  bend: vec3f, heat: f32,
  bvel: vec3f, pvel: f32,
  base: vec3f, tint: f32,
  free: f32, morph: f32, spin: f32, spare: f32,
  ride: vec3f, spare2: f32, // speed of the ground it is carried by
  away: f32,                // how far it has left the form, drifting (free) or led by a field
}
struct Anchor { pos: vec3f, size: f32, nor: vec3f, color: u32, tan: vec3f, space: u32, uv: vec2f, bones: u32, weights: u32, near: vec3u, crease: u32 } // space: room beside it, girth of the form there (two half floats) · near: three units round it
struct ObjectInfo {
${struct}
}
/** A twisted form: the angle at a place, and how fast it changes along the axis. a: axis, radians · b: middle, 1 / half length, sway, seconds. */
fn lm_twistAt(p: vec3f, a: vec4f, b: vec4f) -> vec2f {
  let h = clamp((dot(p, a.xyz) - b.x) * b.y, -1.5, 1.5); let x = b.w * 0.9 - h * 0.8; return a.w * vec2f(h * mix(1.0, sin(x), b.z), b.y * (mix(1.0, sin(x), b.z) - 0.8 * h * b.z * cos(x)));
}
/** A normal of the twisted form, before it is turned by the angle: the twist also shears it. */
fn lm_twistNormal(p: vec3f, n: vec3f, a: vec4f, slope: f32) -> vec3f { return normalize(n - a.xyz * slope * dot(cross(a.xyz, p), n)); }
`;

export const OBJECT = UNIT_STRUCTS + /* wgsl */`
@group(1) @binding(0) var<uniform> O: ObjectInfo;
@group(1) @binding(1) var<uniform> P: Params;
@group(1) @binding(2) var<storage, read> lm_units: array<Unit>;
@group(1) @binding(3) var<storage, read> lm_unitsPrev: array<Unit>;
@group(1) @binding(4) var<storage, read> lm_anchorsA: array<Anchor>;
@group(1) @binding(5) var<storage, read> lm_anchorsB: array<Anchor>;
@group(1) @binding(6) var<storage, read> lm_visible: array<u32>;
@group(1) @binding(7) var<storage, read> lm_bones: array<mat4x4f>;
@group(1) @binding(8) var lm_volumeA: texture_3d<f32>;
@group(1) @binding(9) var lm_volumeB: texture_3d<f32>;
@group(1) @binding(10) var lm_warpA: texture_3d<f32>;
@group(1) @binding(11) var lm_warpB: texture_3d<f32>;
@group(1) @binding(12) var<storage, read> lm_extra: array<vec4f>;

/** What a material knows about the unit it is drawing. For surfaces and volumes the same values are smooth over the form. */
struct UnitInfo {
  id: u32,
  seed: f32,        // random 0..1, fixed for the unit
  rnd: vec4f,       // four more
  pos: vec3f,       // world position of the root
  scale: f32,       // world size of one local unit
  quat: vec4f,      // local to world: Z out of the surface, Y towards the tip
  vel: vec3f,       // world velocity
  bend: vec3f,      // local: the tip leans this way by this many radians
  phase: f32,       // 0 seed, 1 grown; may overshoot a little
  heat: f32,        // event energy 0..1, for glow
  tint: f32,        // colour offset from fields, usually 0
  free: f32,        // 0 at home on the form, 1 let go or led away
  morph: f32,       // 0..1 while turning from one form into another
  rest: vec3f,      // place on the form, -1..1 inside its bounds: use it for colour gradients
  home: vec3f,      // the same place in object units
  nor: vec3f,       // rest normal, object space
  tan: vec3f,       // rest tangent, object space
  uv: vec2f,        // of the form
  color: vec4f,     // colour the form brings along (pictures, glb); a = 0 when it has none
  size: f32,        // relative size the form asks for, about 1
  room: f32,        // width that is free of neighbours, about 0.6..1.3 of the average spacing
  girth: f32,       // how thick the form is here, in units of its own size: radius of the largest ball inside (see lm_within)
  own: vec2f,       // q.spare and q.spare2 of the material's own update(), blended between steps: for motion that must blur
}

fn lm_unitInfo(id: u32, now: Unit) -> UnitInfo {
  var u: UnitInfo; let a = lm_anchorsA[id]; let b = lm_anchorsB[id]; let k = now.morph;
  u.id = id; u.seed = lm_rand(id, 9u); u.rnd = lm_rand4(id); u.pos = now.pos; u.scale = now.scale; u.quat = now.quat; u.vel = now.vel; u.bend = lm_unrotate(now.quat, now.bend);
  u.phase = now.phase; u.heat = now.heat; u.tint = now.tint; u.free = now.away; u.morph = k;
  u.home = mix(a.pos, b.pos, k); u.rest = mix((a.pos - O.boundsA[0].xyz) / O.boundsA[1].xyz, (b.pos - O.boundsB[0].xyz) / O.boundsB[1].xyz, k);
  u.nor = normalize(mix(a.nor, b.nor, k) + vec3f(0.0, 1e-5, 0.0)); u.tan = normalize(mix(a.tan, b.tan, k) + vec3f(1e-5, 0.0, 0.0)); u.uv = mix(a.uv, b.uv, k); u.color = mix(lm_unpack(a.color), lm_unpack(b.color), k); u.size = mix(a.size, b.size, k); let space = mix(unpack2x16float(a.space), unpack2x16float(b.space), k); u.room = space.x; u.girth = space.y * O.info2.x / max(now.scale, 1e-7); u.own = vec2f(now.spare, now.spare2);
  return u;
}
/** Keeps a length softly below a limit. With most a multiple of u.girth, units do not outgrow thin parts of the form: letters stay readable, limbs stay limbs. */
fn lm_within(length: f32, most: f32) -> f32 { let x = length / max(most, 1e-4); return length / sqrt(1.0 + x * x); }
/** State between the last step and this one; still captures average over it for motion blur. */
fn lm_unitAt(id: u32, k: f32) -> Unit {
  var u = lm_units[id]; if (k >= 1.0) { return u; } let p = lm_unitsPrev[id];
  u.pos = mix(p.pos, u.pos, k); u.scale = mix(p.scale, u.scale, k); u.quat = lm_qlerp(p.quat, u.quat, k); u.phase = mix(p.phase, u.phase, k); u.bend = mix(p.bend, u.bend, k); u.heat = mix(p.heat, u.heat, k); u.morph = mix(p.morph, u.morph, k); u.spare = mix(p.spare, u.spare, k); u.spare2 = mix(p.spare2, u.spare2, k); return u;
}
/** Extra per-unit state a material keeps (see "update" in the interface). */
fn lm_state(id: u32, k: u32, width: u32) -> vec4f { return lm_extra[id * width + k]; }

struct Warp { shift: vec3f, phase: f32, heat: f32, tint: f32, free: f32, swell: f32 }
/** How the fields have moved matter near an object-space point, smooth over the form. */
fn lm_warp(p: vec3f) -> Warp {
  var w: Warp; w.phase = 1.0; if (O.warpMin.w < 0.5) { return w; }
  let uv = (p - O.warpMin.xyz) / O.warpSize.xyz; let a = textureSampleLevel(lm_warpA, lm_linear, uv, 0.0); let b = textureSampleLevel(lm_warpB, lm_linear, uv, 0.0);
  w.shift = a.xyz; w.phase = a.w; w.heat = b.x; w.tint = b.y; w.free = b.z; w.swell = b.w; return w;
}
/** Unit info for a place that belongs to no single unit. */
fn lm_placeInfo(p: vec3f, nor: vec3f, tan: vec3f, uv: vec2f, w: Warp) -> UnitInfo {
  var u: UnitInfo; u.seed = 0.5; u.rnd = vec4f(0.5); u.home = p; u.rest = mix((p - O.boundsA[0].xyz) / O.boundsA[1].xyz, (p - O.boundsB[0].xyz) / O.boundsB[1].xyz, O.info2.z); u.pos = (O.matrix * vec4f(p, 1.0)).xyz; u.scale = O.info2.x;
  u.quat = vec4f(0.0, 0.0, 0.0, 1.0); u.phase = w.phase; u.heat = w.heat; u.tint = w.tint; u.free = w.free; u.morph = O.info2.z; u.nor = nor; u.tan = tan; u.uv = uv; u.size = 1.0; u.room = 1.0; u.girth = 1e4; return u;
}
`;

export const VOLUME = /* wgsl */`
var<private> lm_fine: bool = false; // set while normals are measured
/** A distance volume read with a cubic filter: normals from it are free of the voxel grid. */
fn lm_cubic(t: texture_3d<f32>, uv: vec3f) -> f32 {
  let n = vec3f(textureDimensions(t)); let q = uv * n - 0.5; let i = floor(q); let f = q - i; let g = 1.0 - f;
  let w0 = g * g * g / 6.0; let w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0; let w3 = f * f * f / 6.0; let w2 = 1.0 - w0 - w1 - w3;
  let a = (i - 0.5 + w1 / (w0 + w1)) / n; let b = (i + 1.5 + w3 / (w2 + w3)) / n; let m = w2 + w3; var r = 0.0;
  for (var k = 0u; k < 8u; k++) { let c = vec3f(f32(k & 1u), f32((k >> 1u) & 1u), f32(k >> 2u)); let w = mix(1.0 - m, m, c); r += w.x * w.y * w.z * textureSampleLevel(t, lm_linear, mix(a, b, c), 0.0).x; } return r;
}
/** Where a place of the twisted form lies in the straight one; w: how much distances shrink on the way. */
fn lm_untwist(p: vec3f) -> vec4f {
  if (O.twist[0].w == 0.0) { return vec4f(p, 1.0); } let t = lm_twistAt(p, O.twist[0], O.twist[1]); let r = length(cross(O.twist[0].xyz, p)) * t.y; return vec4f(lm_spin(p, O.twist[0].xyz, -t.x), 1.0 / sqrt(1.0 + r * r));
}
/** Signed distance to the form in object units, negative inside. It blends between forms and follows the fields. */
fn lm_sdf(p: vec3f) -> f32 {
  var q = p; var swell = 0.0; if (O.warpMin.w > 0.5) { q = p - lm_warp(p).shift; let w = lm_warp(q); q = p - w.shift; swell = w.swell; }
  let back = lm_untwist(q); q = back.xyz;
  let uv = (q - O.volumeMin.xyz) / O.volumeSize.xyz; let c = clamp(uv, vec3f(0.0), vec3f(1.0)); let out = length((uv - c) * O.volumeSize.xyz); var d = 0.0;
  if (lm_fine) { d = lm_cubic(lm_volumeA, c); if (O.info2.z > 0.0) { d = mix(d, lm_cubic(lm_volumeB, c), O.info2.z); } return (d + out) * back.w - swell; }
  d = textureSampleLevel(lm_volumeA, lm_linear, c, 0.0).x; if (O.info2.z > 0.0) { d = mix(d, textureSampleLevel(lm_volumeB, lm_linear, c, 0.0).x, O.info2.z); } return (d + out) * back.w - swell;
}
`;
