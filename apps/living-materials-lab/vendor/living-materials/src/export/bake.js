// Real geometry out of the GPU: a material's own vertex() and surface() run in a compute pass, so what is exported is what is drawn.
import { layout } from '../core/params.js';
import { partCode, VERTEX_FLOATS } from '../core/program.js';
import { volumeMesh } from './surface.js';

/** Floats per baked vertex: position 3, metal · normal 3, roughness · colour 3, cover · emissive 3, coat · film, film depth, coat roughness, cavity · sheen 3, - */
export const RECORD = 24;
const SURFACE_FLOATS = 22, PIECE = 48 << 20; // bytes read back at a time

/** Everything a surface() says about one point, written as one record. */
export const RECORD_CODE = /* wgsl */`
fn lm_record(at: u32, world: vec3f, nor: vec3f, s: Surface, cover: f32) {
  let b = clamp(s.color, vec3f(0.0), vec3f(1.0));
  lm_out_[at] = vec4f(world, clamp(s.metal, 0.0, 1.0)); lm_out_[at + 1u] = vec4f(normalize(nor), clamp(s.roughness, 0.0, 1.0)); lm_out_[at + 2u] = vec4f(b, cover); lm_out_[at + 3u] = vec4f(max(s.emissive, vec3f(0.0)), s.coat);
  lm_out_[at + 4u] = vec4f(s.film, s.filmDepth, s.coatRoughness, s.cavity); lm_out_[at + 5u] = vec4f(s.sheen, 0.0);
}
`;

/** Replace calls of `name` in shader code; make(args) gets everything between the brackets. */
function replaceCalls(code, name, make) {
  const start = new RegExp(`\\b${name}\\(`, 'g');
  for (let m; (m = start.exec(code)); ) {
    let depth = 1, i = start.lastIndex;
    for (; depth && i < code.length; i++) depth += code[i] === '(' ? 1 : code[i] === ')' ? -1 : 0;
    const next = make(code.slice(start.lastIndex, i - 1));
    code = code.slice(0, m.index) + next + code.slice(i);
    start.lastIndex = m.index + (next.startsWith(name) ? name.length + 1 : 0);
  }
  return code;
}

/** What only a fragment shader may do has no meaning without pixels: textures give their finest level, derivatives are zero. */
export function withoutPixels(code) {
  code = replaceCalls(code, 'textureSample', (a) => `textureSampleLevel(${a}, 0.0)`);
  for (const f of ['dpdx', 'dpdy', 'fwidth', 'dpdxFine', 'dpdyFine', 'fwidthFine', 'dpdxCoarse', 'dpdyCoarse', 'fwidthCoarse']) code = replaceCalls(code, f, (a) => `((${a}) * 0.0)`);
  return code;
}

/** The shader the engine draws with, plus two compute entries: one writes vertices, the other the texels of an atlas. */
function bakeCode(material, part, plan, custom) {
  const units = part.kind === 'units', cover = !!part.wgsl?.coverage, floats = units ? VERTEX_FLOATS : SURFACE_FLOATS;
  return withoutPixels(partCode(material, part, plan, { samples: 1, custom })) + /* wgsl */`
struct Job { count: u32, first: u32, units: u32, tris: u32, width: u32, cell: u32, row: u32, custom: u32, swell: f32, glow: f32, pad: vec2f }
@group(3) @binding(0) var<storage, read> lm_in_: array<f32>;
@group(3) @binding(1) var<storage, read_write> lm_out_: array<vec4f>;
@group(3) @binding(1) var<storage, read_write> lm_texels_: array<vec4u>; // the same buffer for the atlas: colours as bytes must not travel as floats
@group(3) @binding(2) var<uniform> J: Job;
fn lm_at(i: u32) -> Mesh { let o = i * ${floats}u; var m: Mesh; m.pos = vec3f(lm_in_[o], lm_in_[o + 1u], lm_in_[o + 2u]); m.nor = vec3f(lm_in_[o + 3u], lm_in_[o + 4u], lm_in_[o + 5u]); m.uv = vec2f(lm_in_[o + 6u], lm_in_[o + 7u]); m.aux = vec4f(lm_in_[o + 8u], lm_in_[o + 9u], lm_in_[o + 10u], lm_in_[o + 11u]);
  ${units ? '' : 'm.tan = vec3f(lm_in_[o + 12u], lm_in_[o + 13u], lm_in_[o + 14u]); m.joints = unpack4xU8(bitcast<u32>(lm_in_[o + 15u])); m.weights = unpack4x8unorm(bitcast<u32>(lm_in_[o + 16u])); m.near = vec4u(bitcast<u32>(lm_in_[o + 17u]), bitcast<u32>(lm_in_[o + 18u]), bitcast<u32>(lm_in_[o + 19u]), bitcast<u32>(lm_in_[o + 20u])); m.share = unpack4x8unorm(bitcast<u32>(lm_in_[o + 21u]));'} return m; }
fn lm_point(i: u32, unit: u32) -> Varying { ${units ? 'var o = lm_out(lm_at(i), unit, 1.0, false); let c = lm_units[unit].pos; o.world = c + (o.world - c) * J.swell; return o;' : 'return lm_out(lm_at(i), 0u, false);'} }
${RECORD_CODE}
/** s.pixel = 0 tells a material that there is no camera: view-dependent light is left to the viewer of the file. */
fn lm_look(i: Varying, unit: u32, s: ptr<function, Surface>) -> f32 {
  ${units ? 'let now = lm_units[unit]; let u = lm_unitInfo(unit, now); *s = lm_surface(i, true, now.scale); var cover = select(0.0, 1.0, now.phase > 0.004 && now.scale > 1e-6);' : 'let u = lm_infoAt(i); *s = lm_surface(i, true, O.info2.x); var cover = select(1.0, 0.0, lm_absent(i));'}
  (*s).view = (*s).nor; (*s).pixel = 0.0; ${units && cover ? '(*s).pixel = 0.002; cover *= coverage(s, u); (*s).pixel = 0.0;' : ''} surface(s, u);${custom ? ' lm_customSurface(s, u);' : ''} return cover;
}
@compute @workgroup_size(64) fn vertices(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let k = id.x + id.y * n.x * 64u; if (k >= J.count * J.units) { return; } let unit = J.first + k / J.count; let i = lm_point(k % J.count, unit); var s: Surface; let cover = lm_look(i, unit, &s); lm_record(k * 6u, i.world, i.nor, s, cover);
}
fn lm_blend(a: Varying, b: Varying, c: Varying, w: vec3f) -> Varying { var o = a; o.world = a.world * w.x + b.world * w.y + c.world * w.z; o.nor = a.nor * w.x + b.nor * w.y + c.nor * w.z; o.tan = a.tan * w.x + b.tan * w.y + c.tan * w.z; o.uv = a.uv * w.x + b.uv * w.y + c.uv * w.z; o.aux = a.aux * w.x + b.aux * w.y + c.aux * w.z; o.local = a.local * w.x + b.local * w.y + c.local * w.z; o.home = a.home * w.x + b.home * w.y + c.home * w.z; o.state = a.state * w.x + b.state * w.y + c.state * w.z; return o; }
fn lm_code(c: vec3f) -> vec3f { return select(1.055 * pow(max(c, vec3f(1e-6)), vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308)); }
/** Every triangle owns half of a square cell. Texels beyond its slanted side hold its nearest colour, so filtering never reaches a stranger. */
@compute @workgroup_size(8, 8) fn texels(@builtin(global_invocation_id) id: vec3u) {
  let y = id.y + J.row; let at = id.y * J.width + id.x; let across = J.width / J.cell; let c = id.x / J.cell; if (id.x >= J.width || id.y >= J.units || c >= across) { return; } let q = vec2u(id.x % J.cell, y % J.cell); let upper = q.x + q.y >= J.cell - 1u;
  let t = ((y / J.cell) * across + c) * 2u + select(0u, 1u, upper); if (t >= J.tris * J.first) { return; } let unit = t / J.tris; let v = (t % J.tris) * 3u;
  let p = vec2f(select(q, vec2u(J.cell - 1u) - q, upper)) / f32(J.cell - 3u); var w = vec3f(1.0 - p.x - p.y, p); w = max(w, vec3f(0.0)); w /= w.x + w.y + w.z;
  lm_texel(at, v, unit, w);
}
/** The same for a form with a flat plan of its own (option \`unwrap\`): behind the corners stand their places on the plan and, for every texel, its triangle. */
@compute @workgroup_size(8, 8) fn plan(@builtin(global_invocation_id) id: vec3u) {
  let y = id.y + J.row; if (id.x >= J.width || id.y >= J.units) { return; } let head = J.tris * 3u * ${floats}u; let t = u32(lm_in_[head + J.tris * 6u + y * J.width + id.x]); let o = head + t * 6u;
  let a = vec2f(lm_in_[o], lm_in_[o + 1u]); let ab = vec2f(lm_in_[o + 2u], lm_in_[o + 3u]) - a; let ac = vec2f(lm_in_[o + 4u], lm_in_[o + 5u]) - a; let p = (vec2f(vec2u(id.x, y)) + 0.5) / f32(J.width) - a; let area = ab.x * ac.y - ab.y * ac.x;
  let q = vec2f(p.x * ac.y - p.y * ac.x, ab.x * p.y - ab.y * p.x) / select(area, 1e-12, abs(area) < 1e-12); var w = max(vec3f(1.0 - q.x - q.y, q), vec3f(0.0)); w /= w.x + w.y + w.z; lm_texel(id.y * J.width + id.x, t * 3u, 0u, w);
}
fn lm_texel(at: u32, v: u32, unit: u32, w: vec3f) {
  let i = lm_blend(lm_point(v, unit), lm_point(v + 1u, unit), lm_point(v + 2u, unit), w); var s: Surface; let cover = lm_look(i, unit, &s);
  lm_texels_[at] = vec4u(pack4x8unorm(vec4f(lm_code(clamp(s.color, vec3f(0.0), vec3f(1.0))), cover)), pack4x8unorm(vec4f(s.cavity, s.roughness, s.metal, 1.0)), pack4x8unorm(vec4f(lm_code(clamp(s.emissive * J.glow, vec3f(0.0), vec3f(1.0))), 1.0)), 0u);
}`;
}

export async function readBuffer(gpu, buffer, bytes) {
  const read = gpu.device.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = gpu.device.createCommandEncoder();
  e.copyBufferToBuffer(buffer, 0, read, 0, bytes);
  gpu.queue.submit([e.finish()]);
  await read.mapAsync(GPUMapMode.READ);
  const data = read.getMappedRange().slice(0);
  read.unmap();
  read.destroy();
  return data;
}

/** Vertices of a part as the floats the shader reads: one unit's mesh, or the whole form. */
function meshOf(object, { part, lods }, lod) {
  if (part.kind === 'units') {
    const s = lods[Math.min(lod, lods.length - 1)].source;
    return { floats: VERTEX_FLOATS, data: s.vertices, indices: s.indices, count: s.vertices.length / VERTEX_FLOATS };
  }
  const m = object.formNow.mesh, bind = object.formNow.bind, w = SURFACE_FLOATS, count = m.positions.length / 3, bits = new Uint32Array(count * w), data = new Float32Array(bits.buffer);
  for (let k = 0; k < count; k++) {
    data.set(m.positions.subarray(k * 3, k * 3 + 3), k * w);
    data.set(m.normals.subarray(k * 3, k * 3 + 3), k * w + 3);
    data.set(m.uvs.subarray(k * 2, k * 2 + 2), k * w + 6);
    if (m.colors) data.set(m.colors.subarray(k * 4, k * 4 + 4), k * w + 8);
    data.set(m.tangents.subarray(k * 3, k * 3 + 3), k * w + 12);
    if (m.joints) for (let c = 0; c < 4; c++) {
      bits[k * w + 15] |= m.joints[k * 4 + c] << (8 * c);
      bits[k * w + 16] = (bits[k * w + 16] | (Math.round(m.weights[k * 4 + c] * 255) << (8 * c))) >>> 0;
    }
    if (bind) for (let c = 0; c < 4; c++) {
      bits[k * w + 17 + c] = bind.units[k * 4 + c];
      bits[k * w + 21] = (bits[k * w + 21] | (bind.weights[k * 4 + c] << (8 * c))) >>> 0;
    }
  }
  return { floats: w, data, indices: m.indices, count };
}

async function program(stage, object, part, i) {
  const { gpu } = stage, { device } = gpu, M = object.material, custom = object.customSurface || '';
  return stage._shared(`bake/${M.type}/${i}/${custom}`, async () => {
    const entry = (binding, type) => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type } }), job = device.createBindGroupLayout({ entries: [entry(0, 'read-only-storage'), entry(1, 'storage'), entry(2, 'uniform')] }), own = object.resources?.layout || device.createBindGroupLayout({ entries: [] });
    const code = bakeCode(M, part, layout(M.params, 'Params'), custom), module = await gpu.module(code, `bake ${M.type}/${part.name || part.kind}`), lay = device.createPipelineLayout({ bindGroupLayouts: [stage.layouts.frame, stage.layouts.object, own, job] });
    const pipe = (entryPoint) => device.createComputePipelineAsync({ label: `bake ${entryPoint}`, layout: lay, compute: { module, entryPoint } });
    return { job, own, vertices: await pipe('vertices'), texels: await pipe('texels'), plan: await pipe('plan') };
  });
}

/** One dispatch of a bake pipeline, read back. */
async function run(stage, object, P, pipeline, input, job, bytes, groups) {
  const { gpu } = stage, { device } = gpu, out = gpu.buffer(bytes, 'storage read'), words = new Uint32Array(12), floats = new Float32Array(words.buffer);
  words.set([job.count || 0, job.first || 0, job.units || 0, job.tris || 0, job.width || 0, job.cell || 0, job.row || 0, 0]);
  floats.set([job.swell || 1, job.glow || 1], 8);
  const uniform = gpu.buffer(words, 'uniform'), e = device.createCommandEncoder({ label: 'bake' }), p = e.beginComputePass();
  p.setPipeline(pipeline);
  p.setBindGroup(0, stage.groups.pick);
  p.setBindGroup(1, object.group, [0]);
  p.setBindGroup(2, object.resources?.group || device.createBindGroup({ layout: P.own, entries: [] }));
  p.setBindGroup(3, gpu.bind(P.job, [input, out, uniform]));
  p.dispatchWorkgroups(...groups);
  p.end();
  gpu.queue.submit([e.finish()]);
  const data = await readBuffer(gpu, out, bytes);
  gpu.free(out, uniform);
  return data;
}

/** What a part would cost at each level of detail, before anything is computed. */
function measure(object, made) {
  const { part, lods } = made, units = part.kind === 'units';
  const levels = units ? lods.map((l) => ({ vertices: l.source.vertices.length / VERTEX_FLOATS, triangles: l.source.indices.length / 3 })) : [{ vertices: object.formNow.mesh.positions.length / 3, triangles: object.formNow.mesh.indices.length / 3 }];
  return { levels, units: units ? object.capacity : 1 };
}

/**
 * Pick levels of detail so that everything together fits. The finest level is tried first; the heaviest part gives way first,
 * and only when its coarsest mesh is still too much are units left out, evenly, while the others grow to cover for them.
 */
export function budget(jobs, { maxTriangles, maxBytes, lod, bytesPerVertex, bytesPerTriangle }) {
  for (const j of jobs) {
    j.lod = typeof lod === 'number' ? Math.min(lod, j.levels.length - 1) : 0;
    j.keep = j.units;
  }
  const cost = (j) => ({ triangles: j.levels[j.lod].triangles * j.keep, bytes: j.keep * (j.levels[j.lod].vertices * bytesPerVertex + j.levels[j.lod].triangles * bytesPerTriangle) });
  for (let round = 0; round < 200; round++) {
    const costs = jobs.map(cost), t = costs.reduce((s, c) => s + c.triangles, 0), b = costs.reduce((s, c) => s + c.bytes, 0), over = Math.max(t / maxTriangles, b / maxBytes);
    // an atlas has room for a certain number of triangles per part
    const full = jobs.findIndex((j, i) => j.most && costs[i].triangles > j.most && (j.lod < j.levels.length - 1 || j.keep > 1) && typeof lod !== 'number');
    if (over <= 1 && full < 0) break;
    if (full >= 0) {
      const j = jobs[full];
      if (j.lod < j.levels.length - 1) j.lod++;
      else j.keep = Math.max(1, Math.floor((j.keep * j.most) / costs[full].triangles));
      continue;
    }
    const order = jobs.map((_, i) => i).filter((i) => jobs[i].units > 1).sort((x, y) => costs[y].bytes - costs[x].bytes);
    const finer = lod === 'auto' ? order.find((i) => jobs[i].lod < jobs[i].levels.length - 1) : undefined;
    if (finer !== undefined) jobs[finer].lod++;
    else if (order.length && jobs[order[0]].keep > 1) jobs[order[0]].keep = Math.max(1, Math.floor(jobs[order[0]].keep / Math.min(Math.max(over, 1.02), 2)));
    else break; // a form by itself is not thinned
  }
  return jobs;
}

/** How a part behaves as glass, for the transmission extensions; null when it is opaque. A material may answer itself with pbr(params, part). */
function glassOf(object, part) {
  const M = object.material, p = object.params, own = (part.pbr || M.pbr)?.(p, part);
  if (own !== undefined) return own;
  if (p.clear > 0.25 && !(p.metal > 0.5)) return { transmission: 0.55 * Math.min(1, p.clear) * (1 - 0.6 * (p.milk || 0)), ior: p.ior || 1.4, thickness: 1 }; // clear liquid; the rest stays colour, for viewers without light inside
  return part.pass === 'refractive' && !(p.metal === true || p.metal >= 0.999) ? { transmission: 1, ior: typeof p.ior === 'number' ? p.ior : 1.5, thickness: 0.5 } : null;
}

const range = (n) => Uint32Array.from({ length: n }, (_, i) => i);

/** Strongest light of its own, over all vertices. */
function brightest(records) {
  let glow = 0;
  for (let v = 0; v < records.length; v += RECORD) if (records[v + 11] > 0) glow = Math.max(glow, records[v + 12], records[v + 13], records[v + 14]);
  return glow;
}

/** For every texel of a size x size picture the triangle that lies there. Empty texels take the nearest one, so that smaller versions of the picture do not mix with nothing. */
function planMap(uv, indices, size) {
  const map = new Float32Array(size * size).fill(-1), tris = indices.length / 3;
  for (let t = 0; t < tris; t++) {
    const [a, b, c] = [0, 1, 2].map((k) => [uv[indices[t * 3 + k] * 2] * size - 0.5, uv[indices[t * 3 + k] * 2 + 1] * size - 0.5]), area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 1e-6)), x1 = Math.min(size - 1, Math.floor(Math.max(a[0], b[0], c[0]) + 1e-6)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 1e-6)), y1 = Math.min(size - 1, Math.floor(Math.max(a[1], b[1], c[1]) + 1e-6));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const v = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area, w = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area;
      if (v >= -1e-5 && w >= -1e-5 && v + w <= 1.00001) map[y * size + x] = t;
    }
  }
  const queue = new Int32Array(size * size);
  let end = 0;
  for (let i = 0; i < map.length; i++) if (map[i] >= 0) queue[end++] = i;
  for (let k = 0; k < end; k++) {
    const i = queue[k], x = i % size, near = [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size];
    for (const j of near) if (j >= 0 && j < map.length && map[j] < 0) {
      map[j] = map[i];
      queue[end++] = j;
    }
  }
  return end ? map : null;
}

/** Pictures for a form that brings its own flat plan: neighbours stay neighbours, vertices are shared, and the picture can be painted on. */
async function bakePlan(stage, object, P, mesh, records, plan, options, mask) {
  const { gpu } = stage, size = Math.min(plan.size || options.textureSize, gpu.device.limits.maxTextureDimension2D), map = planMap(plan.uv, mesh.indices, size);
  if (!map) return null;
  const tris = mesh.indices.length / 3, F = mesh.floats, head = tris * 3 * F, input = new Float32Array(head + tris * 6 + map.length), glow = brightest(records), images = [0, 1, 2].map(() => new Uint32Array(size * size));
  for (let k = 0; k < tris * 3; k++) {
    input.set(mesh.data.subarray(mesh.indices[k] * F, (mesh.indices[k] + 1) * F), k * F);
    input.set(plan.uv.subarray(mesh.indices[k] * 2, mesh.indices[k] * 2 + 2), head + k * 2);
  }
  input.set(map, head + tris * 6);
  const buffer = gpu.buffer(input, 'storage'), rows = Math.max(8, Math.floor(PIECE / (size * 16) / 8) * 8);
  for (let row = 0; row < size; row += rows) {
    const n = Math.min(rows, size - row), d = new Uint32Array(await run(stage, object, P, P.plan, buffer, { tris, units: n, width: size, row, glow: glow > 1e-4 ? 1 / glow : 1 }, size * n * 16, [Math.ceil(size / 8), Math.ceil(n / 8)]));
    for (let i = 0; i < size * n; i++) for (let k = 0; k < 3; k++) images[k][row * size + i] = d[i * 4 + k];
  }
  gpu.free(buffer);
  return { width: size, height: size, images, glow, mask, plan: plan.uv };
}

/** Records of one part, thinned to what is really there. */
async function bakePart(stage, object, job, options) {
  const { gpu } = stage, { made, index: partIndex } = job, { part } = made, M = object.material, P = await program(stage, object, part, partIndex), mesh = meshOf(object, made, job.lod), units = part.kind === 'units' ? job.keep : 1;
  const swell = part.kind === 'units' ? Math.min(1.7, Math.sqrt(job.units / job.keep)) : 1, textured = options.color === 'texture', tris = mesh.indices.length / 3;
  const input = gpu.buffer(mesh.data, 'storage'), records = new Float32Array(units * mesh.count * RECORD), per = Math.max(1, Math.floor(PIECE / (mesh.count * RECORD * 4)));
  for (let first = 0; first < units; first += per) {
    const n = Math.min(per, units - first), groups = Math.ceil(n * mesh.count / 64), wide = Math.min(groups, 65535);
    records.set(new Float32Array(await run(stage, object, P, P.vertices, input, { count: mesh.count, first, units: n, swell }, n * mesh.count * RECORD * 4, [wide, Math.ceil(groups / wide)])), first * mesh.count * RECORD);
  }
  // thin sheets may curl over; viewers light a face by its winding, so it has to agree with the normals
  const turned = new Set();
  // triangles that exist: grown, not cut away, with an area
  const picked = [], R = (v, k) => records[v * RECORD + k];
  for (let g = 0; g < units; g++) for (let t = 0; t < tris; t++) {
    const a = g * mesh.count + mesh.indices[t * 3], b = g * mesh.count + mesh.indices[t * 3 + 1], c = g * mesh.count + mesh.indices[t * 3 + 2];
    if (R(a, 11) + R(b, 11) + R(c, 11) < (textured ? 0.02 : 1.5)) continue;
    const x = R(b, 0) - R(a, 0), y = R(b, 1) - R(a, 1), z = R(b, 2) - R(a, 2), X = R(c, 0) - R(a, 0), Y = R(c, 1) - R(a, 1), Z = R(c, 2) - R(a, 2);
    const nx = y * Z - z * Y, ny = z * X - x * Z, nz = x * Y - y * X;
    if (nx * nx + ny * ny + nz * nz < 1e-22) continue;
    if (part.cull !== 'back' && nx * (R(a, 4) + R(b, 4) + R(c, 4)) + ny * (R(a, 5) + R(b, 5) + R(c, 5)) + nz * (R(a, 6) + R(b, 6) + R(c, 6)) < 0) turned.add(g * tris + t);
    picked.push(g * tris + t);
  }
  let atlas = null;
  const plan = textured && picked.length && part.kind === 'surface' ? options.unwrap?.(object) : null;
  if (plan?.uv?.length === mesh.count * 2) atlas = await bakePlan(stage, object, P, mesh, records, plan, options, !!part.wgsl?.coverage);
  else if (textured && picked.length) {
    // one square cell for two triangles; the atlas is as large as asked for, or as small as the triangles need
    const cells = Math.ceil(units * tris / 2), size = Math.min(options.textureSize, gpu.device.limits.maxTextureDimension2D), cell = Math.min(options.texelsPerEdge || 48, Math.floor(size / Math.ceil(Math.sqrt(cells))));
    if (cell >= 5) {
      const across = Math.min(Math.floor(size / cell), Math.ceil(Math.sqrt(cells))), width = across * cell, height = Math.ceil(cells / across) * cell, corners = new Float32Array(tris * 3 * mesh.floats), images = [0, 1, 2].map(() => new Uint32Array(width * height));
      for (let k = 0; k < tris * 3; k++) corners.set(mesh.data.subarray(mesh.indices[k] * mesh.floats, (mesh.indices[k] + 1) * mesh.floats), k * mesh.floats);
      const glow = brightest(records);
      const buffer = gpu.buffer(corners, 'storage'), rows = Math.max(8, Math.floor(PIECE / (width * 16) / 8) * 8);
      for (let row = 0; row < height; row += rows) {
        const n = Math.min(rows, height - row), d = new Uint32Array(await run(stage, object, P, P.texels, buffer, { tris, first: units, units: n, width, cell, row, swell, glow: glow > 1e-4 ? 1 / glow : 1 }, width * n * 16, [Math.ceil(width / 8), Math.ceil(n / 8)]));
        for (let i = 0; i < width * n; i++) for (let k = 0; k < 3; k++) images[k][row * width + i] = d[i * 4 + k];
      }
      gpu.free(buffer);
      atlas = { width, height, cell, across, images, glow, mask: !!part.wgsl?.coverage };
    } else options.notes?.push(`${object.materialType} ${part.name || part.kind}: ${units * tris} triangles do not fit a ${size} pixel texture, so its colours are stored per vertex.`);
  }
  gpu.free(input);
  if (!picked.length) return null;
  return { name: `${object.name || M.label || object.materialType} ${part.name || part.kind}`, records, meshCount: mesh.count, tris, indices: mesh.indices, picked, turned, atlas, twoSided: part.cull !== 'back', glass: glassOf(object, part), thickness: (object.formNow.spacing || 0.05) * (Array.isArray(object.scale) ? Math.cbrt(Math.abs(object.scale[0] * object.scale[1] * object.scale[2])) : object.scale || 1) * (object.params.size || 1), lod: job.lod, units, of: job.units };
}

/** A volume comes back as records with an index list; from there on it is treated like any other part. */
async function bakeVolume(stage, object, made, index, options) {
  const v = await volumeMesh(object, { part: index, resolution: options.volumeResolution });
  if (!v) return null;
  return { name: `${object.name || object.material.label || object.materialType} ${made.part.name || 'body'}`, records: v.records, meshCount: v.records.length / RECORD, tris: v.indices.length / 3, indices: v.indices, picked: range(v.indices.length / 3), atlas: null, twoSided: false, glass: glassOf(object, made.part), thickness: object.bounds().radius * 0.6, lod: 0, units: 1, of: 1 };
}

/** Sort triangles into a few materials: metal apart from glass, shiny from matt, glowing from dark. */
function split(part) {
  const { records, meshCount, tris, indices, picked, atlas, glass } = part, R = (v, k) => records[v * RECORD + k], groups = new Map();
  for (const g of picked) {
    const base = Math.floor(g / tris) * meshCount, t = g % tris, corner = [0, 1, 2].map((c) => base + indices[t * 3 + c]), mean = (k) => (R(corner[0], k) + R(corner[1], k) + R(corner[2], k)) / 3;
    const metal = mean(3), rough = mean(7), light = Math.max(mean(12), mean(13), mean(14)), coat = mean(15), film = mean(16);
    const key = (atlas ? [glass ? +(metal > 0.5) : 0, 0, 0, +(coat > 0.35), +(film > 0.25)] : [+(metal > 0.5), rough < 0.22 ? 0 : rough < 0.5 ? 1 : 2, light < 0.02 ? 0 : light < 0.25 ? 1 : light < 1 ? 2 : 3, +(coat > 0.35), +(film > 0.25)]).join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(g);
  }
  // crumbs join the group that is most like them; glass and metal never mix
  const list = [...groups].map(([key, items]) => ({ key, items })), far = (a, b) => [...a.key].reduce((s, x, i) => s + Math.abs(x - b.key[i]) * [glass ? 1000 : 6, 1.2, 2, 1.5, 1][i], 0);
  for (;;) {
    list.sort((a, b) => a.items.length - b.items.length);
    const small = list.find((s) => (s.items.length < picked.length * 0.02 || list.length > 6) && list.some((o) => o !== s && far(s, o) < 1000));
    if (!small) break;
    const to = list.filter((o) => o !== small).sort((a, b) => far(small, a) - far(small, b))[0];
    for (const g of small.items) to.items.push(g);
    list.splice(list.indexOf(small), 1);
  }
  return list.reverse().map(({ items }) => items);
}

/** Factors of one material: the mean over its triangles. */
function lookOf(part, items) {
  const { records, meshCount, tris, indices, atlas, glass } = part, sum = new Float64Array(RECORD);
  let n = 0, peak = 0;
  for (const g of items) for (let c = 0; c < 3; c++) {
    const o = (Math.floor(g / tris) * meshCount + indices[(g % tris) * 3 + c]) * RECORD;
    for (let k = 3; k < 23; k++) sum[k] += records[o + k];
    n++;
  }
  const m = [...sum].map((x) => x / n), glow = [m[12], m[13], m[14]], textured = !!atlas;
  peak = textured ? atlas.glow : Math.max(...glow);
  return { metal: m[3], rough: m[7], glow: textured ? [1, 1, 1] : glow.map((x) => (peak > 1 ? x / peak : x)), strength: textured ? peak : Math.max(1, peak), coat: m[15], coatRough: m[18], film: m[16], filmDepth: m[17], sheen: [m[20], m[21], m[22]], glass: glass && m[3] < 0.5 ? glass : null, thickness: part.thickness, twoSided: part.twoSided, mask: !!atlas?.mask };
}

/**
 * Meshes of everything the objects show at this moment, in world space.
 * @returns {Promise<{parts:object[], stats:object}>} each part: name, position, normal, color (linear, 0..1) or uv, groups [{index, look}], atlas
 */
export async function bakeMeshes(stage, objects, { color = 'vertex', textureSize = 2048, texelsPerEdge, lod = 'auto', maxTriangles = 1.5e6, maxBytes = 64e6, volumeResolution = 112, bytesPerVertex = 32, bytesPerTriangle = 12, unwrap = null } = {}) {
  if (color !== 'vertex' && color !== 'texture') throw new Error(`living-materials: color is 'vertex' or 'texture', not "${color}".`);
  await Promise.all(objects.map((o) => o.ready));
  await stage.capture({ samples: 1, pixels: true }); // bones, volumes and the light of this moment
  stage.device.queue.writeBuffer(stage.uPick, 0, stage.frameData);
  if (!stage.groups) stage._makeGroups();
  const notes = [], options = { color, textureSize, texelsPerEdge, volumeResolution, notes, unwrap }, volumes = [], jobs = [];
  for (const object of objects) {
    object.writeObject(1);
    for (const [index, made] of object.parts.entries()) {
      const { part } = made;
      if (part.when && !part.when(object.params, object)) continue;
      if (part.kind === 'volume') volumes.push([object, made, index]);
      else if (!part.blend && part.export !== false) {
        const size = measure(object, made);
        if (size.levels[0].vertices > 0) jobs.push({ object, made, index, ...size }); // a form of loose points has no surface of its own
      }
    }
  }
  const baked = [];
  for (const [object, made, index] of volumes) baked.push(await bakeVolume(stage, object, made, index, options));
  const spent = baked.filter(Boolean).reduce((s, b) => ({ t: s.t + b.tris, b: s.b + b.meshCount * bytesPerVertex + b.tris * 12 }), { t: 0, b: 0 }), textured = color === 'texture';
  if (textured) for (const j of jobs) j.most = j.units > 1 ? 2 * Math.floor(textureSize / 5 - 1) ** 2 : 0;
  budget(jobs, { lod, maxTriangles: Math.max(1, maxTriangles - spent.t), maxBytes: Math.max(1, maxBytes - spent.b), bytesPerVertex: textured ? 0 : bytesPerVertex, bytesPerTriangle: textured ? 3 * (bytesPerVertex + 4) + 40 : bytesPerTriangle });
  for (const j of jobs) baked.push(await bakePart(stage, j.object, j, options));
  const parts = baked.filter(Boolean).map((part) => shape(part));
  const stats = { triangles: parts.reduce((s, p) => s + p.groups.reduce((a, g) => a + g.index.length / 3, 0), 0), vertices: parts.reduce((s, p) => s + p.position.length / 3, 0), materials: parts.reduce((s, p) => s + p.groups.length, 0), parts: parts.map((p) => ({ name: p.name, lod: p.lod, units: p.units, of: p.of })), notes };
  return { parts, stats };
}

/** From records to plain vertex arrays. With an atlas every triangle has corners of its own; otherwise vertices are shared and unused ones dropped. */
function shape(part) {
  const { records, meshCount, tris, indices, atlas, picked, turned } = part, slotOf = (g, c) => (turned?.has(g) && c ? 3 - c : c), sets = split(part), looks = sets.map((s) => lookOf(part, s));
  let position, normal, color = null, uv = null, groups;
  const copy = (v, b) => {
    for (let c = 0; c < 3; c++) {
      position[b * 3 + c] = records[v * RECORD + c];
      normal[b * 3 + c] = records[v * RECORD + 4 + c];
    }
  };
  if (atlas && !atlas.plan) {
    const n = picked.length * 3, { cell, across, width, height } = atlas, near = 0.5, far = cell - 2.5;
    [position, normal, uv] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2)];
    let b = 0;
    groups = sets.map((items, k) => {
      const index = new Uint32Array(items.length * 3);
      items.forEach((g, q) => {
        const base = Math.floor(g / tris) * meshCount, t = g % tris, at = Math.floor(g / 2), x0 = (at % across) * cell, y0 = Math.floor(at / across) * cell;
        for (let c = 0; c < 3; c++, b++) {
          copy(base + indices[t * 3 + c], b);
          let x = c === 1 ? far : near, y = c === 2 ? far : near;
          if (g % 2) [x, y] = [cell - x, cell - y];
          uv[b * 2] = (x0 + x) / width;
          uv[b * 2 + 1] = (y0 + y) / height;
          index[q * 3 + slotOf(g, c)] = b;
        }
      });
      return { index, look: looks[k] };
    });
  } else {
    const slot = new Int32Array(records.length / RECORD).fill(-1), order = [];
    groups = sets.map((items, k) => {
      const index = new Uint32Array(items.length * 3);
      items.forEach((g, q) => {
        const base = Math.floor(g / tris) * meshCount, t = g % tris;
        for (let c = 0; c < 3; c++) {
          const v = base + indices[t * 3 + c];
          if (slot[v] < 0) slot[v] = order.push(v) - 1;
          index[q * 3 + slotOf(g, c)] = slot[v];
        }
      });
      return { index, look: looks[k] };
    });
    [position, normal, color] = [3, 3, 3].map((w) => new Float32Array(order.length * w));
    if (atlas) [color, uv] = [null, new Float32Array(order.length * 2)];
    order.forEach((v, b) => {
      copy(v, b);
      if (atlas) {
        uv.set(atlas.plan.subarray(v * 2, v * 2 + 2), b * 2);
        return;
      }
      const shade = 0.72 + 0.28 * records[v * RECORD + 19]; // depth between units, which ordinary viewers do not compute
      for (let c = 0; c < 3; c++) color[b * 3 + c] = records[v * RECORD + 8 + c] * shade;
    });
  }
  return { name: part.name, position, normal, color, uv, groups, atlas, lod: part.lod, units: part.units, of: part.of };
}
