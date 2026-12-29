// From a material part to pipelines: the engine writes the shader around the material's own functions.
import { layout, paletteCode } from './params.js';
import { COMMON } from './wgsl/common.js';
import { ENVIRONMENT, FRAME, LIGHTING } from './wgsl/frame.js';
import { OBJECT, VOLUME } from './wgsl/units.js';

export const HDR = 'rgba16float', DEPTH = 'depth32float', NORMAL = 'rgba16float', MOTION = 'rg16float';

/** Mesh vertex: position 3, normal 3, uv 2, aux 4 floats. */
export const VERTEX_FLOATS = 12;
const UNIT_BUFFERS = [{ arrayStride: 48, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x2' }, { shaderLocation: 3, offset: 32, format: 'float32x4' }] }];
const SURFACE_BUFFERS = [...UNIT_BUFFERS, { arrayStride: 40, attributes: [{ shaderLocation: 4, offset: 0, format: 'float32x3' }, { shaderLocation: 5, offset: 12, format: 'uint8x4' }, { shaderLocation: 6, offset: 16, format: 'unorm8x4' }, { shaderLocation: 7, offset: 20, format: 'uint32x4' }, { shaderLocation: 8, offset: 36, format: 'unorm8x4' }] }];

/** The two bind group layouts every material pipeline shares. */
export function makeLayouts(device) {
  const V = GPUShaderStage.VERTEX, F = GPUShaderStage.FRAGMENT, both = V | F | GPUShaderStage.COMPUTE; // the export runs the same functions in a compute pass
  const tex = (binding, sampleType = 'float', viewDimension = '2d') => ({ binding, visibility: both, texture: { sampleType, viewDimension } });
  const store = (binding, extra = {}, visibility = both) => ({ binding, visibility, buffer: { type: 'read-only-storage', ...extra } });
  const frame = device.createBindGroupLayout({
    label: 'frame', entries: [{ binding: 0, visibility: both, buffer: {} }, tex(1, 'depth'), { binding: 2, visibility: both, sampler: { type: 'comparison' } }, { binding: 3, visibility: both, sampler: {} }, tex(4, 'float', 'cube'), tex(5), tex(6), tex(7, 'unfilterable-float'), tex(8), tex(9, 'unfilterable-float'),
      { binding: 10, visibility: both, buffer: {} }, tex(11, 'float', '3d'), { binding: 12, visibility: both, sampler: {} }],
  });
  const object = device.createBindGroupLayout({
    label: 'object', entries: [{ binding: 0, visibility: both, buffer: {} }, { binding: 1, visibility: both, buffer: {} }, store(2), store(3), store(4), store(5), store(6, { hasDynamicOffset: true }, V | GPUShaderStage.COMPUTE), store(7, {}, V | GPUShaderStage.COMPUTE), tex(8, 'float', '3d'), tex(9, 'float', '3d'), tex(10, 'float', '3d'), tex(11, 'float', '3d'), store(12)],
  });
  return { frame, object };
}

/** Group 2: textures and buffers a material brings along. */
export function resourceCode(resources = []) {
  return resources.map((r, i) => {
    if (r.kind === 'sampler') return `@group(2) @binding(${i}) var ${r.name}: sampler;`;
    if (r.kind === 'storage') return `@group(2) @binding(${i}) var<storage, read> ${r.name}: ${r.type || 'array<vec4f>'};`;
    if (r.kind === 'uniform') return `@group(2) @binding(${i}) var<uniform> ${r.name}: ${r.type || 'vec4f'};`;
    return `@group(2) @binding(${i}) var ${r.name}: ${r.kind}<f32>;`;
  }).join('\n');
}

export function resourceLayout(device, resources) {
  const dims = { texture_2d: '2d', texture_2d_array: '2d-array', texture_3d: '3d', texture_cube: 'cube' }, visibility = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;
  return device.createBindGroupLayout({ label: 'material', entries: resources.map((r, binding) => ({ binding, visibility, ...(r.kind === 'sampler' ? { sampler: {} } : r.kind === 'storage' ? { buffer: { type: 'read-only-storage' } } : r.kind === 'uniform' ? { buffer: {} } : { texture: { viewDimension: dims[r.kind] } }) })) });
}

const has = (code, name) => new RegExp(`fn\\s+${name}\\s*\\(`).test(code);
const rename = (code, from, to) => code.replace(new RegExp(`fn\\s+${from}\\s*\\(`), `fn ${to}(`);

const VERTEX = /* wgsl */`
struct Vertex { pos: vec3f, nor: vec3f, tan: vec3f, uv: vec2f, aux: vec4f }
// Sampled inside the triangle: at a pixel centre outside a sliver the values would be extrapolated to nonsense.
struct Varying {
  @invariant @builtin(position) clip: vec4f,
  @location(0) @interpolate(perspective, centroid) world: vec3f, @location(1) @interpolate(perspective, centroid) nor: vec3f, @location(2) @interpolate(perspective, centroid) tan: vec3f, @location(3) @interpolate(perspective, centroid) uv: vec2f, @location(4) @interpolate(perspective, centroid) aux: vec4f, @location(5) @interpolate(perspective, centroid) local: vec3f,
  @location(6) @interpolate(flat) unit: u32, @location(7) @interpolate(perspective, centroid) was: vec3f, @location(8) @interpolate(perspective, centroid) home: vec3f,
  @location(9) @interpolate(perspective, centroid) state: vec4f, // surfaces: phase, heat, tint, away of the units they carry
}
`;

const FILL = /* wgsl */`
fn lm_surface(i: Varying, front: bool, scale: f32) -> Surface {
  var s: Surface; let side = select(-1.0, 1.0, front); s.pos = i.world; s.view = lm_viewDir(i.world); s.nor = normalize(i.nor) * side; s.geo = s.nor; s.tan = normalize(i.tan + vec3f(1e-6, 0.0, 0.0)); s.local = i.local; s.uv = i.uv; s.aux = i.aux; s.pixel = lm_pixel(i.world) / max(scale, 1e-6); s.front = side;
  s.color = vec3f(0.6); s.roughness = 0.5; s.specular = 1.0; s.coatRoughness = 0.1; s.filmDepth = 420.0; s.cavity = 1.0; s.scatter = 0.35; return s;
}
fn lm_coverMask(cover: f32, pixel: vec2f) -> u32 { // partial cover becomes a share of the pixel's samples
  let n = f32(LM_SAMPLES); let k = floor(cover * n + lm_ign(pixel, F.jitter.z) * 0.999); return select((1u << u32(clamp(k, 0.0, n))) - 1u, 0u, k < 0.5);
}
fn lm_motion(now: vec3f, was: vec3f) -> vec2f { let a = F.viewProjNow * vec4f(now, 1.0); let b = F.viewProjPrev * vec4f(was, 1.0); let d = a.xy / a.w - b.xy / b.w; return vec2f(d.x, -d.y) * 0.5; }
/** Fog, tint, and the way into the background. */
fn lm_finish(o: vec3f, s: Surface, pixel: vec2f) -> vec4f {
  let c = lm_fog(o * O.tint.rgb, s.pos); if (s.fade <= 0.0) { return vec4f(c, 1.0); } let uv = pixel * F.size.zw; let d = lm_rayDir(uv);
  return mix(vec4f(c, 1.0), vec4f(select(lm_background(d, uv), vec3f(0.0), F.sky[4].w > 2.5), select(1.0, 0.0, F.sky[4].w > 2.5)), lm_sat(s.fade));
}
fn lm_spread(n: vec3f) -> f32 { let x = dpdx(n); let y = dpdy(n); return 0.35 * (dot(x, x) + dot(y, y)); }
`;

/** Complete WGSL for one part of a material. */
export function partCode(material, part, plan, { samples, custom = '' }) {
  const own = part.wgsl || {}, vertex = own.vertex || '', cover = own.coverage || '', width = material.state || 0;
  let surface = own.surface || '', map = own.map || '';
  let tail = '';
  if (custom) { // the user's function runs after the material's, on the same surface
    if (has(custom, 'surface')) tail += rename(custom, 'surface', 'lm_customSurface');
    else tail += `fn lm_customSurface(s: ptr<function, Surface>, u: UnitInfo) {\n${custom}\n}`;
  }
  const call = `surface(&s, u);${custom ? ' lm_customSurface(&s, u);' : ''}`;
  const shared = 'diagnostic(off, derivative_uniformity);\n' + `const LM_SAMPLES = ${samples};\nconst LM_STATE = ${Math.max(1, width)}u;\n` + COMMON + FRAME + ENVIRONMENT + LIGHTING + plan.wgsl + OBJECT + VOLUME + paletteCode(material.params) + resourceCode(material.resourceList) + VERTEX + FILL + (material.common || '') + (own.common || '') + '\n' + vertex + '\n' + cover + '\n' + surface + '\n' + map + '\n' + (own.light || '') + '\n' + (own.shadowed || '') + '\n' + tail;
  // 'over' is matter one can see through, such as dust and mist: coverage says how much of it is there
  const finish = part.blend === 'over' ? `let a = ${cover ? 'lm_sat(coverage(&s, u))' : '1.0'}; return vec4f(lm_finish(o, s, i.clip.xy).rgb * a, a);` : part.blend ? `return vec4f(o.rgb, 1.0);` : `return lm_finish(o, s, i.clip.xy);`;
  const lit = has(own.light || '', 'light') ? 'light(s, u, i.clip.xy, spread)' : 'lm_shade(s, i.clip.xy, spread)'; // a material may bring a light function of its own
  const shade = part.unlit ? 'let o = s.emissive;' : `let o = ${lit};`;

  if (part.kind === 'units') return shared + /* wgsl */`
struct Mesh { @location(0) pos: vec3f, @location(1) nor: vec3f, @location(2) uv: vec2f, @location(3) aux: vec4f }
fn lm_make(m: Mesh, u: UnitInfo) -> Vertex { var v = Vertex(m.pos, m.nor, vec3f(0.0, 1.0, 0.0), m.uv, m.aux); ${vertex ? 'vertex(&v, u);' : ''} return v; }
fn lm_out(m: Mesh, id: u32, k: f32, motion: bool) -> Varying {
  let now = lm_unitAt(id, k); let u = lm_unitInfo(id, now); let v = lm_make(m, u); var o: Varying; o.world = now.pos + lm_rotate(now.quat, v.pos * now.scale); o.nor = lm_rotate(now.quat, v.nor); o.tan = lm_rotate(now.quat, v.tan);
  o.uv = v.uv; o.aux = v.aux; o.local = v.pos; o.unit = id; o.clip = F.viewProj * vec4f(o.world, 1.0); o.home = u.home; o.was = o.world;
  if (motion) { let p = lm_unitsPrev[id]; let q = lm_make(m, lm_unitInfo(id, p)); o.was = p.pos + lm_rotate(p.quat, q.pos * p.scale); }
  return o;
}
@vertex fn vs(m: Mesh, @builtin(instance_index) i: u32) -> Varying { return lm_out(m, lm_visible[i], O.info.w, false); }
@vertex fn vsPre(m: Mesh, @builtin(instance_index) i: u32) -> Varying { return lm_out(m, lm_visible[i], O.info.w, true); }
struct Pre { @location(0) normal: vec4f, @location(1) motion: vec4f${cover ? ', @builtin(sample_mask) mask: u32' : ''} }
@fragment fn fsPre(i: Varying, @builtin(front_facing) front: bool) -> Pre {
  var o: Pre; o.normal = vec4f(normalize(i.nor) * select(-1.0, 1.0, front), O.info.x); o.motion = vec4f(lm_motion(i.world, i.was), 0.0, 0.0);
  ${cover ? 'let now = lm_units[i.unit]; let u = lm_unitInfo(i.unit, now); var s = lm_surface(i, front, now.scale); o.mask = lm_coverMask(coverage(&s, u), i.clip.xy); if (o.mask == 0u) { discard; }' : ''} return o;
}
@fragment fn fsShadow(i: Varying, @builtin(front_facing) front: bool) { ${cover ? 'let now = lm_units[i.unit]; let u = lm_unitInfo(i.unit, now); var s = lm_surface(i, front, now.scale); if (coverage(&s, u) < 0.5) { discard; }' : ''} }
@fragment fn fs(i: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let now = lm_units[i.unit]; let u = lm_unitInfo(i.unit, now); var s = lm_surface(i, front, now.scale); ${call} let spread = lm_spread(s.nor);
  ${shade} ${finish}
}
struct Pick { @location(0) a: vec4u }
@fragment fn fsPick(i: Varying, @builtin(front_facing) front: bool) -> Pick { let n = normalize(i.nor) * select(-1.0, 1.0, front); return Pick(vec4u(u32(O.info.x), i.unit + 1u, pack2x16snorm(n.xy), (bitcast<u32>(lm_viewZ(i.world)) & 0xfffffffeu) | select(0u, 1u, n.z < 0.0))); }
`;

  const alone = !material.parts.some((p) => p.kind === 'units' && !p.spare); // no units carry the form from one shape to the next: then the two surfaces hand over place by place, and nothing is missing on the way
  if (part.kind === 'surface') return shared + /* wgsl */`
struct Mesh { @location(0) pos: vec3f, @location(1) nor: vec3f, @location(2) uv: vec2f, @location(3) aux: vec4f, @location(4) tan: vec3f, @location(5) joints: vec4u, @location(6) weights: vec4f, @location(7) near: vec4u, @location(8) share: vec4f }
fn lm_skinned(m: Mesh, second: bool, old: bool) -> mat4x4f {
  if (select(O.bones.y, O.bones.z, second) < 0.5) { return mat4x4f(1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0); }
  let o = u32(select(0.0, O.bones.x, second) + select(0.0, O.bones.w, old)); return lm_bones[o + m.joints.x] * m.weights.x + lm_bones[o + m.joints.y] * m.weights.y + lm_bones[o + m.joints.z] * m.weights.z + lm_bones[o + m.joints.w] * m.weights.w;
}
struct Held { shift: vec3f, nor: vec3f, state: vec4f, was: vec3f }
/** The surface lies on the units that stand on it: what the four round a vertex do, it does. Units that have left do not drag it along. */
fn lm_held(m: Mesh, n: vec3f, t: vec3f) -> Held {
  var h: Held; h.nor = n; h.state = vec4f(1.0, 0.0, 0.0, 0.0); if (O.warpMin.w < 0.5 || m.share.x <= 0.0) { return h; }
  let b = cross(n, t); var at: array<vec3f, 4>; var d: array<vec3f, 4>; var middle = vec3f(0.0); var a = vec4f(0.0); var stay = 0.0;
  for (var i = 0u; i < 4u; i++) {
    let w = m.share[i]; if (w <= 0.0) { continue; } let u = lm_units[m.near[i]]; let p = lm_unitsPrev[m.near[i]]; let hold = 1.0 - smoothstep(0.0, 0.30, u.away);
    at[i] = u.base; d[i] = mix(p.pos - p.base, u.pos - u.base, O.info.w) * hold; h.shift += d[i] * w; h.was += (p.pos - p.base) * hold * w; middle += u.base * w; stay += hold * w; a += vec4f(u.phase, u.heat, u.tint, u.away) * w;
  }
  // how the shift changes from unit to unit tilts the surface: a plane laid through the four
  var xx = 1e-10; var xy = 0.0; var yy = 1e-10; var gx = vec3f(0.0); var gy = vec3f(0.0);
  for (var i = 0u; i < 4u; i++) { let w = m.share[i]; let q = at[i] - middle; let x = vec2f(dot(q, t), dot(q, b)); xx += w * x.x * x.x; xy += w * x.x * x.y; yy += w * x.y * x.y; gx += w * x.x * d[i]; gy += w * x.y * d[i]; }
  let firm = 0.12 * (xx + yy) + 0.03 * lm_pow2(O.info2.y * length(O.matrix[0].xyz)); xx += firm; yy += firm; let det = 1.0 / max(xx * yy - xy * xy, 1e-20); // units in one line say nothing about the slope across it
  let k = 0.85 * stay; let s = (gx * yy - gy * xy) * det * k; let r = (gy * xx - gx * xy) * det * k;
  h.nor = normalize(cross(t + s / max(1.0, length(s)), b + r / max(1.0, length(r))) + n * 0.05); h.state = vec4f(a.xyz, smoothstep(0.4, 1.0, a.w)); return h; // it opens where nearly all of them have gone; one that takes off leaves no hole
}
fn lm_out(m: Mesh, which: u32, motion: bool) -> Varying {
  let second = which == 1u; let B = lm_skinned(m, second, false); let p = (B * vec4f(m.pos, 1.0)).xyz; var n = normalize((B * vec4f(m.nor, 0.0)).xyz); let t = normalize((B * vec4f(m.tan, 0.0)).xyz + 1e-6);
  var v = Vertex(p, n, t, m.uv, m.aux); var turn = 0.0; if (O.twist[0].w != 0.0) { let w = lm_twistAt(p, O.twist[0], O.twist[1]); turn = w.x; n = lm_spin(lm_twistNormal(p, n, O.twist[0], w.y), O.twist[0].xyz, turn); }
  let held = lm_held(m, normalize((O.matrix * vec4f(n, 0.0)).xyz), normalize((O.matrix * vec4f(lm_spin(t, O.twist[0].xyz, turn), 0.0)).xyz)); let state = Warp(vec3f(0.0), held.state.x, held.state.y, held.state.z, held.state.w, 0.0);
  var u = lm_placeInfo(m.pos, m.nor, m.tan, m.uv, state); u.color = m.aux; ${vertex ? 'vertex(&v, u);' : ''} v.pos = lm_spin(v.pos, O.twist[0].xyz, turn);
  var o: Varying; o.world = (O.matrix * vec4f(v.pos, 1.0)).xyz + held.shift; o.nor = held.nor; o.state = held.state; o.tan = (O.matrix * vec4f(v.tan, 0.0)).xyz; o.uv = v.uv; o.aux = v.aux; o.local = m.pos; o.unit = which; o.home = p; o.clip = F.viewProj * vec4f(o.world, 1.0); o.was = o.world;
  if (motion) { let q = (lm_skinned(m, second, true) * vec4f(m.pos, 1.0)).xyz; let before = lm_twistAt(q, vec4f(O.twist[0].xyz, O.twist[2].x), vec4f(O.twist[1].xyz, O.twist[2].y)).x; o.was = (O.prevMatrix * vec4f(lm_spin(q, O.twist[0].xyz, before) + v.pos - lm_spin(p, O.twist[0].xyz, turn), 1.0)).xyz + held.was; }
  return o;
}
@vertex fn vs(m: Mesh, @builtin(instance_index) i: u32) -> Varying { return lm_out(m, i, false); }
@vertex fn vsPre(m: Mesh, @builtin(instance_index) i: u32) -> Varying { return lm_out(m, i, true); }
fn lm_infoAt(i: Varying) -> UnitInfo { let w = Warp(vec3f(0.0), i.state.x, i.state.y, i.state.z, i.state.w, 0.0); var u = lm_placeInfo(i.local, i.nor, i.tan, i.uv, w); u.color = i.aux; ${alone ? '' : 'u.phase = u.phase * select(1.0 - O.info2.z, O.info2.z, i.unit == 1u);'} return u; }
/** Where matter has not grown yet the surface is missing; the edge is ragged like a coastline. */
fn lm_absent(i: Varying) -> bool { let u = lm_infoAt(i); let n = lm_noiseTex(i.local * 0.55).x * 0.7 + lm_noiseTex(i.local * 1.7).z * 0.3; ${alone ? 'if (O.info2.z > 0.0 && (mix(-0.02, 1.02, O.info2.z) > smoothstep(0.22, 0.78, n)) != (i.unit == 1u)) { return true; } if (u.free > 0.01 && u.free > 0.05 + 0.9 * smoothstep(0.22, 0.78, n)) { return true; }' : ''} return (u.phase < 0.995 && u.phase < clamp(n * 1.1 + 0.22, 0.4, 0.97)) ${cover ? `|| lm_cut(i, u)` : ''}; }
${cover ? 'fn lm_cut(i: Varying, u: UnitInfo) -> bool { var s = lm_surface(i, true, O.info2.x); return coverage(&s, u) < 0.5; }' : ''}
struct Pre { @location(0) normal: vec4f, @location(1) motion: vec4f }
@fragment fn fsPre(i: Varying, @builtin(front_facing) front: bool) -> Pre { if (lm_absent(i)) { discard; } return Pre(vec4f(normalize(i.nor) * select(-1.0, 1.0, front), O.info.x), vec4f(lm_motion(i.world, i.was), 0.0, 0.0)); }
@fragment fn fsShadow(i: Varying) { if (lm_absent(i)) { discard; } }
@fragment fn fs(i: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let u = lm_infoAt(i); var s = lm_surface(i, front, O.info2.x); ${call} let spread = lm_spread(s.nor);
  ${shade} ${finish}
}
struct Pick { @location(0) a: vec4u }
@fragment fn fsPick(i: Varying) -> Pick { if (lm_absent(i)) { discard; } return Pick(vec4u(u32(O.info.x), 0u, pack2x16snorm(normalize(i.nor).xy), (bitcast<u32>(lm_viewZ(i.world)) & 0xfffffffeu) | select(0u, 1u, i.nor.z < 0.0))); }
`;

  if (part.kind === 'volume') return shared + /* wgsl */`
${has(map, 'map') ? '' : 'fn map(p: vec3f) -> f32 { return lm_sdf(p); }'}
struct Box { @builtin(position) clip: vec4f, @location(0) world: vec3f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> Box {
  let k = array<u32, 36>(0u,2u,1u,1u,2u,3u, 4u,5u,6u,5u,7u,6u, 0u,1u,4u,1u,5u,4u, 2u,6u,3u,3u,6u,7u, 0u,4u,2u,2u,4u,6u, 1u,3u,5u,3u,7u,5u)[i];
  let c = vec3f(f32(k & 1u), f32((k >> 1u) & 1u), f32(k >> 2u)); var o: Box; o.world = (O.matrix * vec4f(O.marchMin.xyz + c * O.marchSize.xyz, 1.0)).xyz; o.clip = F.viewProj * vec4f(o.world, 1.0);
  if (F.jitter.w > 0.5) { o.clip.z = 0.5; } // the box may be deeper than the shadow map; the fragment writes the true depth
  return o;
}
struct Hit { ok: bool, p: vec3f, near: f32, steps: f32 }
/** March from the camera (or the light) to the surface, in object space. */
fn lm_march(world: vec3f, limit: i32) -> Hit {
  let ortho = F.jitter.w > 0.5; let eye = select(F.cam.xyz, world + F.keyDir.xyz * F.shadow.y, ortho); let ray = normalize(world - eye);
  let o = (O.inverse * vec4f(eye, 1.0)).xyz; let d0 = (O.inverse * vec4f(ray, 0.0)).xyz; let d = normalize(d0); let a = (O.marchMin.xyz - o) / d; let b = (O.marchMin.xyz + O.marchSize.xyz - o) / d;
  let t0 = max(max(min(a.x, b.x), max(min(a.y, b.y), min(a.z, b.z))), 0.0); let t1 = min(max(a.x, b.x), min(max(a.y, b.y), max(a.z, b.z))); var h: Hit; h.near = 1e3; var t = t0; var last = 0.0; var step = 0.0; let eps = O.volumeMin.w * 0.02;
  for (var i = 0; i < limit; i++) {
    if (t > t1) { break; } let e = map(o + d * t); h.near = min(h.near, e); h.steps = f32(i);
    if (e < eps) { // one secant step lands on the surface
      t -= step * lm_sat(-e / max(last - e, 1e-6)) * select(0.0, 1.0, e < 0.0); h.ok = true; h.p = o + d * t; return h; }
    last = e; step = max(e * ${(part.stride ?? 0.85).toFixed(3)}, eps * 2.0); t += step;
  }
  return h;
}
/** Normal of the volume in object space. */
fn lm_mapNormal(p: vec3f) -> vec3f { lm_fine = true; var n = vec3f(0.0, 1e-7, 0.0); for (var i = 0u; i < 4u; i++) { let k = vec3f(f32(((i + 3u) >> 1u) & 1u), f32((i >> 1u) & 1u), f32(i & 1u)) * 2.0 - 1.0; n += k * map(p + k * O.volumeMin.w * 0.6); } lm_fine = false; return normalize(n); } // a loop: one copy of map() compiles much faster
fn lm_toWorld(p: vec3f) -> vec3f { return (O.matrix * vec4f(p, 1.0)).xyz; }
struct Pre { @location(0) normal: vec4f, @location(1) motion: vec4f, @builtin(frag_depth) depth: f32 }
@fragment fn fsPre(i: Box) -> Pre {
  let h = lm_march(i.world, 96); if (!h.ok) { discard; } var o: Pre; let w = lm_toWorld(h.p); o.normal = vec4f(normalize((O.matrix * vec4f(lm_mapNormal(h.p), 0.0)).xyz), O.info.x);
  o.motion = vec4f(lm_motion(w, (O.prevMatrix * vec4f(h.p, 1.0)).xyz), 0.0, 0.0); let c = F.viewProj * vec4f(w, 1.0); o.depth = c.z / c.w; return o;
}
@fragment fn fsShadow(i: Box) -> @builtin(frag_depth) f32 { let h = lm_march(i.world, 64); if (!h.ok${has(own.shadowed || '', 'shadowed') ? ' || !shadowed(h.p, i.clip.xy)' : ''}) { discard; } let c = F.viewProj * vec4f(lm_toWorld(h.p), 1.0); return c.z / c.w; }
struct Shaded { @location(0) color: vec4f, @builtin(frag_depth) depth: f32 }
@fragment fn fs(i: Box) -> Shaded {
  // the depth pass has already found the surface; only pixels shared with another object march again
  let px = vec2i(i.clip.xy); let g = textureLoad(lm_frontNormal, px, 0); var p: vec3f; var world: vec3f;
  if (abs(g.w - O.info.x) < 0.5) { let z = textureLoad(lm_frontZ, px, 0).r; let r = i.world - F.cam.xyz; world = F.cam.xyz + r * (z / dot(r, F.fwd.xyz)); p = (O.inverse * vec4f(world, 1.0)).xyz; }
  else { let h = lm_march(i.world, 96); if (!h.ok) { discard; } p = h.p; world = lm_toWorld(p); }
  let n = normalize((O.matrix * vec4f(lm_mapNormal(p), 0.0)).xyz); var v: Varying; v.world = world; v.nor = n; v.tan = cross(n, vec3f(0.0, 0.0, 1.0)); v.local = p; v.home = p;
  let w = lm_warp(p); let u = lm_placeInfo(p - w.shift, n, v.tan, vec2f(0.0), w); var s = lm_surface(v, true, O.info2.x); s.pos = world; ${call} let spread = min(lm_spread(s.nor), 0.1);
  let c = F.viewProj * vec4f(world, 1.0); ${shade} return Shaded(lm_finish(o, s, i.clip.xy), c.z / c.w * 1.0002);
}
struct Pick { @location(0) a: vec4u, @builtin(frag_depth) depth: f32 }
@fragment fn fsPick(i: Box) -> Pick { let h = lm_march(i.world, 96); if (!h.ok) { discard; } let w = lm_toWorld(h.p); let n = normalize((O.matrix * vec4f(lm_mapNormal(h.p), 0.0)).xyz); let c = F.viewProj * vec4f(w, 1.0); return Pick(vec4u(u32(O.info.x), 0u, pack2x16snorm(n.xy), (bitcast<u32>(lm_viewZ(w)) & 0xfffffffeu) | select(0u, 1u, n.z < 0.0)), c.z / c.w); }
`;
  throw new Error(`living-materials: material "${material.type}" has a part of unknown kind "${part.kind}". Use units, surface or volume.`);
}

/**
 * Pipelines of one part: pre (depth, normal, motion), main, shadow, pick.
 * Opaque parts draw where the depth pass left them; blended ones test depth but do not write it.
 */
export async function buildPart(gpu, layouts, material, part, { samples, custom, resourceGroup }) {
  const plan = layout(material.params, 'Params'), code = partCode(material, part, plan, { samples, custom }), module = await gpu.module(code, `${material.type}/${part.name || part.kind}`);
  const lay = gpu.device.createPipelineLayout({ bindGroupLayouts: [layouts.frame, layouts.object, ...(resourceGroup ? [resourceGroup] : [])] });
  const buffers = part.kind === 'units' ? UNIT_BUFFERS : part.kind === 'surface' ? SURFACE_BUFFERS : [], volume = part.kind === 'volume', cullMode = volume ? 'front' : part.cull || 'none', blended = !!part.blend;
  const make = (label, vs, fs, targets, depth, count, cull = cullMode) => gpu.device.createRenderPipelineAsync({ label: `${material.type}/${part.name || part.kind} ${label}`, layout: lay, vertex: { module, entryPoint: vs, buffers }, ...(fs ? { fragment: { module, entryPoint: fs, targets } } : {}), primitive: { topology: 'triangle-list', cullMode: cull }, depthStencil: { format: DEPTH, ...depth }, multisample: { count } });
  const pre = volume ? 'vs' : 'vsPre';
  const BLENDS = { add: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, screen: { color: { srcFactor: 'one', dstFactor: 'one-minus-src' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, over: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } };
  const needsShadowFragment = volume || part.kind === 'surface' || !!part.wgsl?.coverage;
  const jobs = {
    main: make('main', 'vs', 'fs', [{ format: HDR, ...(blended ? { blend: BLENDS[part.blend] || BLENDS.add } : {}) }], blended ? { depthCompare: 'greater-equal', depthWriteEnabled: false } : volume ? { depthCompare: 'greater-equal', depthWriteEnabled: false } : { depthCompare: 'equal', depthWriteEnabled: false }, samples),
  };
  if (!blended) {
    jobs.pre = make('depth', pre, 'fsPre', [{ format: NORMAL }, { format: MOTION }], { depthCompare: 'greater', depthWriteEnabled: true }, samples);
    if (part.shadow !== false) jobs.shadow = make('shadow', 'vs', needsShadowFragment ? 'fsShadow' : null, [], { depthCompare: 'less', depthWriteEnabled: true, ...(volume ? {} : { depthBias: 2, depthBiasSlopeScale: 1.8 }) }, 1);
    jobs.pick = make('pick', 'vs', 'fsPick', [{ format: 'rgba32uint' }], { depthCompare: 'greater', depthWriteEnabled: true }, 1);
  }
  const out = Object.fromEntries(await Promise.all(Object.entries(jobs).map(async ([k, p]) => [k, await p])));
  return { ...out, part, plan };
}
