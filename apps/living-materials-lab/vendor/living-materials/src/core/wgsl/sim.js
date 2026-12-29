// The unit state engine: one compute shader per combination of fields, stepped at a fixed 1/120 s.
import { layout } from '../params.js';
import { COMMON } from './common.js';
import { UNIT_STRUCTS } from './units.js';

const V4 = (length = 1) => ({ type: 'vec4s', length });
export const MAX_EVENTS = 4;

export const SIM_FIELDS = {
  matrix: V4(4),
  quat: V4(),
  boundsA: V4(2), boundsB: V4(2),
  time: V4(),     // seconds, step length, count, object scale
  morph: V4(),    // progress, stagger, arc, swirl
  morph2: V4(),   // glow, bones of the first form, has bones A, has bones B
  motion: V4(),   // spring (rad/s), damping ratio, flex, reset
  motion2: V4(),  // unit size (object units), variation, gather rate, how far whole regions differ in size
  material: V4(), // bend spring (rad/s), bend damping, drag response, turn rate
  events: V4(MAX_EVENTS * 2), // place, reach | strength, lift, loosen, seed
};

/** Layout of the uniform block for one set of fields. */
export function simPlan(fields) {
  const base = layout(SIM_FIELDS, 'SimInfo'), plans = [];
  let words = base.words;
  const defs = new Map(), members = [];
  fields.forEach((f, i) => {
    if (!f.def.wgsl) return;
    const p = layout(f.schema, `F_${f.key}`);
    if (!defs.has(f.key)) defs.set(f.key, { f, plan: p });
    plans.push({ field: f, plan: p, base: words });
    members.push({ line: `  @align(16) f${i}: F_${f.key},`, call: `field_${f.key}(&s, U.f${i});`, first: !!f.def.first });
    words += p.words;
  });
  return { base, plans, words, defs, members };
}

export function simCode(plan, update = '', stateWidth = 0, params = null, helpers = '') {
  const struct = Object.entries(SIM_FIELDS).map(([k, s]) => `  ${k}: ${k === 'matrix' ? 'mat4x4f' : s.length === 1 ? 'vec4f' : `array<vec4f, ${s.length}>`},`).join('\n');
  const first = plan.members.filter((m) => m.first).map((m) => '  ' + m.call).join('\n'), rest = plan.members.filter((m) => !m.first).map((m) => '  ' + m.call).join('\n');
  const front = new Set(), fieldCode = [...plan.defs.values()].map(({ f }) => f.def.wgsl.replace(/\nfn lm_(?:front|reached)\b[^\n]*(?:\{\n[\s\S]*?\n}|})(?=\n)/g, (m) => { // helpers that several fields bring along
    if (front.has(m)) return '';
    front.add(m);
    return m;
  })).join('\n');
  return COMMON + UNIT_STRUCTS + [...plan.defs.values()].map((d) => d.plan.wgsl).join('') + /* wgsl */`
struct SimInfo {
${struct}
${plan.members.map((m) => m.line).join('\n')}
}
${params ? params.wgsl : ''}
@group(0) @binding(0) var<uniform> U: SimInfo;
@group(0) @binding(1) var<storage, read_write> lm_out: array<Unit>;
@group(0) @binding(2) var<storage, read> lm_a: array<Anchor>;
@group(0) @binding(3) var<storage, read> lm_b: array<Anchor>;
@group(0) @binding(4) var<storage, read> lm_bones: array<mat4x4f>;
@group(0) @binding(5) var<storage, read> lm_data: array<f32>;
@group(0) @binding(6) var<storage, read_write> lm_extraOut: array<vec4f>;
@group(0) @binding(8) var<storage, read> lm_before: array<Unit>; // all units as the last step left them
${params ? '@group(0) @binding(7) var<uniform> P: Params;' : ''}

/** What a field sees and changes. */
struct Sim {
  id: u32, seed: f32, rnd: vec4f,
  time: f32, dt: f32,
  home: vec3f,    // place on the form, object units
  rest: vec3f,    // the same, -1..1 inside the bounds
  uv: vec2f, size: f32,
  girth: f32,     // how thick the form is here, world units: the radius of the largest ball inside
  pos: vec3f,     // where the unit is now, world
  vel: vec3f,
  base: vec3f,    // its place on the form, world
  nor: vec3f, tan: vec3f, // surface normal and tip direction, world
  // ---- add to these
  offset: vec3f,  // moves the unit's target, world units
  force: vec3f,   // acceleration, world units per second squared; felt by loose units
  bend: vec3f,    // leans the tip towards this world direction, length in radians
  scale: f32,     // multiply
  phase: f32,     // multiply: 0 seed .. 1 grown
  heat: f32,      // add: glow energy
  tint: f32,      // add: shift along the palette
  twist: f32,     // add: radians around the normal
  free: f32,      // raise to 1 to let the unit go
  loose: f32,     // raise towards 1 for a weaker pull to the target
  away: f32,      // raise to 1 where a field leads units off the form: what lies under them opens, liquids break into drops
}
var<private> lm_scale: f32;
fn lm_turn(v: vec3f) -> vec3f { return lm_rotate(U.quat, v); }
fn lm_place(p: vec3f) -> vec3f { return (U.matrix * vec4f(p, 1.0)).xyz; }
/** A height above the surface that thin parts of the form can carry. It saturates, so letters stay letters, and it never sinks through to the other side. */
fn lm_lift(s: ptr<function, Sim>, x: f32) -> f32 { let r = x / (max((*s).girth, 1e-5) * 0.7); return x / sqrt(1.0 + r * r); }

${fieldCode}
${helpers}

/** Where neighbours are shifted by different amounts the surface tilts, and the unit tilts with it. */
fn lm_tilt(s: ptr<function, Sim>, near: vec3u) {
  let n = normalize((*s).nor); var t = (*s).tan - n * dot((*s).tan, n); let l = length(t); if (l < 1e-4) { return; } t /= l; let b = cross(n, t); let me = lm_before[(*s).id]; let d0 = me.pos - me.base;
  var xx = 1e-12; var xy = 0.0; var yy = 1e-12; var gx = vec3f(0.0); var gy = vec3f(0.0); var stay = 1.0 - me.away;
  for (var i = 0u; i < 3u; i++) {
    let u = lm_before[near[i]]; let q = u.base - me.base; let d = u.pos - u.base - d0; let x = vec2f(dot(q, t), dot(q, b)); xx += x.x * x.x; xy += x.x * x.y; yy += x.y * x.y; gx += x.x * d; gy += x.y * d; stay *= 1.0 - u.away;
  }
  let firm = 0.08 * (xx + yy); xx += firm; yy += firm; let k = 0.9 * stay / max(xx * yy - xy * xy, 1e-24); let sx = (gx * yy - gy * xy) * k; let sy = (gy * xx - gx * xy) * k; let up = t + sx / max(1.0, length(sx) / 1.6); let side = b + sy / max(1.0, length(sy) / 1.6);
  (*s).nor = normalize(cross(up, side) + n * 0.05); (*s).tan = normalize(up);
}

struct Place { pos: vec3f, nor: vec3f, tan: vec3f }
fn lm_skin(a: Anchor, offset: u32) -> Place {
  var o: Place; let w = unpack4x8unorm(a.weights); let j = unpack4xU8(a.bones) + offset;
  let m = lm_bones[j.x] * w.x + lm_bones[j.y] * w.y + lm_bones[j.z] * w.z + lm_bones[j.w] * w.w; o.pos = (m * vec4f(a.pos, 1.0)).xyz; o.nor = normalize((m * vec4f(a.nor, 0.0)).xyz); o.tan = normalize((m * vec4f(a.tan, 0.0)).xyz); return o;
}
${update}

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x; if (i >= u32(U.time.z)) { return; }
  lm_scale = U.time.w; let h = U.time.y; let reset = U.motion.w > 0.5; let a = lm_a[i]; let b = lm_b[i];
  var A = Place(a.pos, a.nor, a.tan); if (U.morph2.z > 0.5) { A = lm_skin(a, 0u); }
  var q = lm_out[i]; var s: Sim; s.id = i; s.seed = lm_rand(i, 9u); s.rnd = lm_rand4(i); s.time = U.time.x; s.dt = h;
  var home = A.pos; var nor = A.nor; var tan = A.tan; var k = 0.0; var way = 0.0; s.home = a.pos; s.rest = (a.pos - U.boundsA[0].xyz) / U.boundsA[1].xyz; s.uv = a.uv; s.size = a.size; s.girth = unpack2x16float(a.space).y * lm_scale;
  if (U.morph.x > 0.0) {
    var B = Place(b.pos, b.nor, b.tan); if (U.morph2.w > 0.5) { B = lm_skin(b, u32(U.morph2.y)); }
    let restB = (b.pos - U.boundsB[0].xyz) / U.boundsB[1].xyz;
    // units leave in a wave that crosses the form, each a little early or late
    let wait = U.morph.y * lm_sat(0.5 + 0.30 * dot(s.rest, vec3f(0.55, 0.75, 0.35)) + 0.42 * (s.seed - 0.5)); k = lm_smooth5(0.0, 1.0, U.morph.x * (1.0 + U.morph.y) - wait); way = 4.0 * k * (1.0 - k);
    let span = length(B.pos - A.pos); home = mix(A.pos, B.pos, k); let out = normalize(home - mix(U.boundsA[0].xyz, U.boundsB[0].xyz, k) + (A.nor + B.nor) * 0.25 + 1e-4);
    home += out * way * U.morph.z * span * (0.5 + 0.6 * s.rnd.x); home = lm_spin(home, vec3f(0.0, 1.0, 0.0), way * U.morph.w * TAU * 0.25);
    nor = normalize(mix(A.nor, B.nor, k) + out * way * 0.35 + 1e-4); tan = normalize(mix(A.tan, B.tan, k) - normalize(B.pos - A.pos + 1e-4) * way * 0.9 + vec3f(1e-4, 0.0, 0.0));
    s.home = mix(a.pos, b.pos, k); s.rest = mix(s.rest, restB, k); s.uv = mix(a.uv, b.uv, k); s.size = mix(a.size, b.size, k); s.girth = mix(s.girth, unpack2x16float(b.space).y * lm_scale, k);
  }
  s.base = lm_place(home); s.nor = lm_turn(nor); s.tan = lm_turn(tan); s.pos = select(q.pos, s.base, reset); s.vel = q.vel;
  s.scale = 1.0; s.phase = 1.0; s.heat = way * U.morph2.x; s.free = select(q.free, 0.0, reset);
${first}
${rest}
  if (!(dot(s.nor, s.nor) > 1e-12)) { s.nor = lm_turn(nor); } // a field that leaves no direction at all would spoil the unit for good
  // the ground a unit stands on may shift: it is carried along exactly, and only what fields add is sprung
  var ground = (s.base - q.base) / max(h, 1e-5); if (reset || length(s.base - q.base) > 0.35 * U.boundsA[0].w * lm_scale) { ground = vec3f(0.0); if (!reset) { q.pos += s.base - q.base; } } // set down elsewhere: matter comes along at once
  let loose = max(s.loose, s.free); let hold = (1.0 - loose) * (1.0 - loose); let w = U.motion.x * mix(0.8, 1.2, s.rnd.y) * mix(0.16, 1.0, hold) * (1.0 - s.free * 0.999); let z = U.motion.y;
  let goal = s.base + s.offset; let settled = 1.0 - s.free; let g = ground * settled; var v = q.vel - q.ride; var p = q.pos + g * h; // v: speed over the ground
  for (var e = 0u; e < ${MAX_EVENTS}u; e++) { // bursts
    let E = U.events[e * 2u]; let G = U.events[e * 2u + 1u]; if (G.x == 0.0) { continue; }
    let d = q.pos - E.xyz; let l = length(d); let f = lm_pow2(lm_sat(1.0 - l / E.w)); let r = lm_rand4(i * 7u + u32(G.w));
    v += (normalize(d + s.nor * 0.3 * lm_scale + (r.xyz - 0.5) * 0.5 * l + 1e-4) + vec3f(0.0, G.y, 0.0)) * G.x * lm_scale * f * (0.35 + 1.3 * r.w * r.w); s.free = max(s.free, lm_sat(f * 2.5) * G.z); s.heat += f;
  }
  if (s.free > 0.0) { // adrift: slow eddies and air resistance, so that a cloud hangs instead of flying apart
    s.force += lm_curl(p / lm_scale * 1.3 + vec3f(0.0, s.time * 0.1, s.seed * 0.5)) * 0.55 * lm_scale * s.free; v -= v * (1.0 - exp(-h * 1.7)) * s.free;
  }
  v = (v + h * (w * w * (goal - p) + s.force * max(s.free, 0.15))) / (1.0 + 2.0 * z * w * h + w * w * h * h); p += v * h; v += g; q.ride = g;
  if (reset) { p = goal; v = vec3f(0.0); q.ride = vec3f(0.0); }
  q.free = select(s.free * exp(-h * U.motion2.z * (0.5 + 1.0 * s.rnd.w)), 0.0, reset); if (q.free < 0.002) { q.free = 0.0; }
  if (!reset && ${plan.members.length > 0}) { lm_tilt(&s, select(a.near, b.near, k > 0.5)); }
  // which way it points: with the surface at home, tumbling when free
  let n1 = normalize(s.nor); var t1 = s.tan - n1 * dot(s.tan, n1); t1 = normalize(select(t1, cross(n1, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n1.y) > 0.9)), !(dot(t1, t1) >= 1e-6)));
  var turn = lm_frame(t1, n1); if (abs(s.twist) > 0.0) { turn = lm_qmul(lm_qaxis(n1, s.twist), turn); }
  q.spin = select(0.0, q.spin + h * (0.8 + 3.2 * s.rnd.z) * s.free, s.free > 0.0); if (q.spin > 0.0) { turn = lm_qmul(lm_qaxis(normalize(s.rnd.xyz - 0.5 + 1e-3), q.spin * smoothstep(0.0, 0.7, s.free)), turn); }
  q.quat = lm_qlerp(q.quat, turn, select(1.0 - exp(-h * U.material.w * mix(1.0, 0.35, s.free)), 1.0, reset));
  // the tip lags behind the root, overshoots and settles
  let slip = v / lm_scale; var lean = s.bend * U.motion.z - slip * U.motion.z * U.material.z * 0.16; let ln = length(lean); if (ln > 1.9) { lean *= 1.9 / ln; }
  let wb = U.material.x * mix(0.75, 1.3, s.rnd.x); let zb = U.material.y; q.bvel = (q.bvel + h * wb * wb * (lean - q.bend)) / (1.0 + 2.0 * zb * wb * h + wb * wb * h * h); q.bend += q.bvel * h; if (reset) { q.bend = lean; q.bvel = vec3f(0.0); }
  // growth has a spring of its own: units pop a little past full size
  let wp = 11.0 * mix(0.8, 1.25, s.rnd.z); q.pvel = (q.pvel + h * wp * wp * (s.phase - q.phase)) / (1.0 + 2.0 * 0.62 * wp * h + wp * wp * h * h); q.phase = clamp(q.phase + q.pvel * h, 0.0, 1.3); if (reset) { q.phase = s.phase; q.pvel = 0.0; }
  let warm = min(s.heat, 3.0); q.heat = select(mix(q.heat, warm, 1.0 - exp(-h * select(3.2, 22.0, warm > q.heat))), warm, reset); q.tint = select(mix(q.tint, s.tint, 1.0 - exp(-h * 7.0)), s.tint, reset);
  // sizes differ from unit to unit, and slowly over the form: crowds of equal things read as noise, families read as shape
  var family = 1.0; if (U.motion2.w > 0.0) { let n = lm_noise(s.rest * 1.55 + 4.3) + 0.35 * lm_noise(s.rest * 3.4 + 8.9); family = mix(1.0, mix(0.74, 1.62, lm_pow2(smoothstep(-0.42, 0.55, n))), U.motion2.w); }
  let size = U.motion2.x * lm_scale * s.size * family * (1.0 + U.motion2.y * (s.rnd.w * 2.0 - 1.0)) * s.scale; q.scale = select(mix(q.scale, size, 1.0 - exp(-h * 14.0)), size, reset);
  q.pos = p; q.vel = v; q.base = s.base; q.morph = k;
  // what has been away counts as away until it is nearly home: a skin that closed earlier would stand there bare
  let late = select(min(q.away, smoothstep(0.05, 0.22, length(p - goal) / max(U.boundsA[0].w * lm_scale, 1e-4))), 0.0, reset);
  q.away = s.away; ${update ? 'update(&q, s, reset);' : ''}
  q.away = max(max(q.free, late), q.away);
  lm_out[i] = q;
}
`;
}

/**
 * Culling and level of detail for one object: fills index lists and indirect draw arguments.
 * Three small passes (choose, add up, write) instead of one atomic counter keep the units in order, so equal scenes give equal pixels.
 * What is hidden behind other matter is left out in two rounds: units seen in the last picture are drawn first, their depth is
 * halved again and again (see FARTHEST in post.js), and every unit is held against it. Those that come into view are drawn at once,
 * so nothing ever appears late.
 */
export const CULL = UNIT_STRUCTS + /* wgsl */`
struct Cull { viewProj: mat4x4f, cam: vec4f, info: vec4f, lod: vec4f, thin: vec4f, screen: vec4f }
struct Args { index: u32, count: u32, first: u32, base: i32, instance: u32 }
@group(0) @binding(0) var<uniform> C: Cull; // info: units, slot size, first list, lists | lod: pixel sizes, largest reach in units, round | thin: groups, reach, pixels per radian, seconds units may be behind | screen: width, height, near plane, steps of far
@group(0) @binding(1) var<storage, read> units: array<Unit>;
@group(0) @binding(2) var<storage, read_write> visible: array<u32>;
@group(0) @binding(3) var<storage, read_write> args: array<Args>;
@group(0) @binding(4) var<storage, read_write> work: array<u32>; // the list each unit goes to, then four counters per workgroup
@group(0) @binding(5) var<storage, read_write> seen: array<u32>; // bit 0: visible in this picture, bit 1: in the one before
@group(0) @binding(6) var far: texture_2d<f32>;
const NONE = 9u; const ALL = 0u; const AGAIN = 1u; const TEST = 2u; const FRESH = 3u;
var<workgroup> pick: array<u32, 64>;
/** Is a ball completely behind what has been drawn? \`far\` holds the farthest depth of every tile, so the answer errs towards no. */
fn hidden(c: vec4f, r: f32, ex: f32, ey: f32) -> bool {
  let front = c.w - r; if (front <= C.screen.z * 1.5) { return false; }
  let mid = vec2f(c.x, -c.y) / c.w * 0.5 + 0.5; let half = vec2f(ex, ey) * r / front * 0.5 + abs(mid - 0.5) * r / front * 2.0; let lo = (mid - half) * C.screen.xy - 1.5; let hi = (mid + half) * C.screen.xy + 1.5;
  if (any(lo < vec2f(0.0)) || any(hi >= C.screen.xy)) { return false; }
  let size = max(hi.x - lo.x, hi.y - lo.y) * 0.1; let level = u32(clamp(ceil(log2(max(size, 1.0))), 0.0, C.screen.w - 1.0)); let tile = f32(2u << level); let a = vec2i(lo / tile); let b = vec2i(hi / tile); if (any(b - a > vec2i(7))) { return false; } // about five tiles across: coarser ones would reach past the edge of the form and see the sky
  var z = 1.0; for (var y = a.y; y <= b.y; y++) { for (var x = a.x; x <= b.x; x++) { z = min(z, textureLoad(far, vec2i(x, y), level).r); } }
  return C.screen.z / front < z;
}
fn choose_list(i: u32) -> u32 {
  if (i >= u32(C.info.x)) { return NONE; } let round = u32(C.lod.w); if (round == AGAIN && (seen[i] & 1u) == 0u) { return NONE; } if (round == FRESH && seen[i] != 1u) { return NONE; }
  let u = units[i]; let was = seen[i]; if (round == TEST) { seen[i] = (was & 1u) << 1u; } if (u.phase < 0.004 || u.scale <= 0.0) { return NONE; }
  let r = u.scale * C.thin.y + length(u.vel) * C.thin.w; let c = C.viewProj * vec4f(u.pos, 1.0); let w = max(c.w, 0.0);
  let m = transpose(C.viewProj); let ex = length(m[0].xyz); let ey = length(m[1].xyz); // clip units per world unit across
  if (c.w < -r || abs(c.x) > w + r * ex + 1e-4 || abs(c.y) > w + r * ey + 1e-4) { return NONE; }
  if (round == TEST) { if (hidden(c, r * 1.05, ex, ey)) { return NONE; } seen[i] |= 1u; }
  var list = 0u; if (C.info.w > 1.5) { let px = r * 2.0 * C.thin.z / max(c.w, 1e-3); list = min(select(select(2u, 1u, px > C.lod.y), 0u, px > C.lod.x), u32(C.info.w) - 1u); }
  return list;
}
@compute @workgroup_size(64) fn choose(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32, @builtin(workgroup_id) g: vec3u) {
  let list = choose_list(id.x); pick[li] = list; if (id.x < u32(C.info.y)) { work[id.x] = list; } workgroupBarrier(); if (li != 0u) { return; }
  var n: array<u32, 4>; for (var k = 0u; k < 64u; k++) { if (pick[k] < 4u) { n[pick[k]]++; } } for (var l = 0u; l < 4u; l++) { work[u32(C.info.y) + g.x * 4u + l] = n[l]; }
}
@compute @workgroup_size(1) fn total() {
  var n: array<u32, 4>; let groups = u32(C.thin.x); let o = u32(C.info.y); for (var g = 0u; g < groups; g++) { for (var l = 0u; l < 4u; l++) { let k = work[o + g * 4u + l]; work[o + g * 4u + l] = n[l]; n[l] += k; } }
  for (var l = 0u; l < u32(C.info.w); l++) { args[u32(C.info.z) + l].count = n[l]; }
}
@compute @workgroup_size(64) fn fill(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32, @builtin(workgroup_id) g: vec3u) {
  var list = NONE; if (id.x < u32(C.info.y)) { list = work[id.x]; } pick[li] = list; workgroupBarrier(); if (list == NONE) { return; }
  var at = work[u32(C.info.y) + g.x * 4u + list]; for (var k = 0u; k < li; k++) { at += select(0u, 1u, pick[k] == list); } visible[(u32(C.info.z) + list) * u32(C.info.y) + at] = id.x;
}
`;

/** Spreads what the units do into two small volumes, so that liquids follow every field too. (Surfaces read the units they lie under.) */
export const WARP = UNIT_STRUCTS + /* wgsl */`
struct Grid { inverse: mat4x4f, lo: vec4f, size: vec4f, how: vec4f }  // lo.w units used, size.w falloff radius, how.x 1: units adrift no longer pull the surface along
@group(0) @binding(0) var<uniform> G: Grid;
@group(0) @binding(1) var<storage, read> units: array<Unit>;
@group(0) @binding(2) var outA: texture_storage_3d<rgba16float, write>;
@group(0) @binding(3) var outB: texture_storage_3d<rgba16float, write>;
const WORDS = 96u; // 3072 units, one bit each
var<workgroup> near: array<atomic<u32>, WORDS>;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u, @builtin(workgroup_id) block: vec3u, @builtin(local_invocation_index) li: u32) {
  let dims = textureDimensions(outA); let cell = G.size.xyz / vec3f(dims); let p = G.lo.xyz + (vec3f(id) + 0.5) * cell; let n = u32(G.lo.w); let k = 1.0 / (G.size.w * G.size.w);
  // The 64 voxels of a block first find out together which units can reach them; a bit each keeps the order, so sums are the same every time.
  let middle = G.lo.xyz + (vec3f(block) * 4.0 + 2.0) * cell; let half = cell * 1.5; let reach = 11.0 / k;
  for (var i = li; i < n; i += 64u) { let d = max(abs((G.inverse * vec4f(units[i].base, 1.0)).xyz - middle) - half, vec3f(0.0)); if (dot(d, d) < reach) { atomicOr(&near[i >> 5u], 1u << (i & 31u)); } }
  workgroupBarrier();
  // Opposite sides of a thin limb move apart and their mean is nothing, so the grid also keeps the swell: how far units rise along their own normals beyond the mean.
  var shift = vec3f(0.0); var up = vec3f(0.0); var rise = 0.0; var a = vec4f(0.0); var w = 1e-9;
  for (var j = 0u; j < (n + 31u) / 32u; j++) {
    // far from everything a thin sample of all units decides
    var bits = atomicLoad(&near[j]); let few = (j & 3u) == 0u; if (few) { bits |= 1u; }
    while (bits != 0u) {
      let b = firstTrailingBit(bits); bits &= bits - 1u; let i = j * 32u + b;
      let base = (G.inverse * vec4f(units[i].base, 1.0)).xyz; let d = base - p; let g = exp(-dot(d, d) * k) + select(0.0, 1.28e-5 / (dot(d, d) + 1e-3), few && b == 0u) * 0.1;
      let o = (G.inverse * vec4f(units[i].pos - units[i].base, 0.0)).xyz; let q = units[i].quat; let z = vec3f(2.0 * (q.x * q.z + q.w * q.y), 2.0 * (q.y * q.z - q.w * q.x), 1.0 - 2.0 * (q.x * q.x + q.y * q.y));
      let m = normalize((G.inverse * vec4f(z, 0.0)).xyz) * (1.0 - units[i].away); let hold = 1.0 - G.how.x * smoothstep(0.0, 0.30, units[i].away); shift += o * g * hold; up += m * g; rise += dot(o, m) * g * hold; a += vec4f(units[i].phase, units[i].heat, units[i].tint, units[i].away) * g; w += g;
    }
  }
  textureStore(outA, id, vec4f(shift / w, a.x / w)); textureStore(outB, id, vec4f(a.yzw / w, (rise - dot(shift / w, up)) / w));
}
`;
