// Volumes have no triangles. Here their own map() is evaluated on a grid, turned into a mesh, and every vertex is then moved onto the true surface and coloured by the material.
import { surfaceNets } from '../forms/nets.js';
import { layout } from '../core/params.js';
import { partCode } from '../core/program.js';
import { readBuffer, RECORD, RECORD_CODE, withoutPixels } from './bake.js';

const code = (material, part, plan, custom) => withoutPixels(partCode(material, part, plan, { samples: 1, custom })) + /* wgsl */`
struct Job { dims: vec4u, lo: vec4f, cell: vec4f }
@group(3) @binding(0) var<storage, read> lm_in_: array<vec4f>;
@group(3) @binding(1) var<storage, read_write> lm_out_: array<vec4f>;
@group(3) @binding(2) var<uniform> J: Job;
${RECORD_CODE}
@compute @workgroup_size(64) fn grid(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let k = id.x + id.y * n.x * 64u; if (k >= arrayLength(&lm_out_)) { return; } var v = vec4f(1.0);
  for (var c = 0u; c < 4u; c++) { let i = k * 4u + c; v[c] = map(J.lo.xyz + vec3f(f32(i % J.dims.x), f32((i / J.dims.x) % J.dims.y), f32(i / (J.dims.x * J.dims.y))) * J.cell.x); } lm_out_[k] = v;
}
@compute @workgroup_size(64) fn vertices(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) wide: vec3u) {
  let k = id.x + id.y * wide.x * 64u; if (k >= J.dims.w) { return; } var p = lm_in_[k].xyz; for (var i = 0; i < 3; i++) { p -= lm_mapNormal(p) * clamp(map(p), -J.cell.x, J.cell.x) * 0.9; }
  let n = normalize((O.matrix * vec4f(lm_mapNormal(p), 0.0)).xyz); var v: Varying; v.world = lm_toWorld(p); v.nor = n; v.tan = cross(n, vec3f(0.0, 0.0, 1.0)); v.local = p; v.home = p;
  let w = lm_warp(p); let u = lm_placeInfo(p - w.shift, n, v.tan, vec2f(0.0), w); var s = lm_surface(v, true, O.info2.x); s.pos = v.world; s.view = s.nor; s.pixel = 0.0; surface(&s, u);${custom ? ' lm_customSurface(&s, u);' : ''} lm_record(k * 6u, v.world, n, s, 1.0);
}`;

/**
 * The volume part of an object as triangles.
 * @returns {Promise<{records:Float32Array, indices:Uint32Array}|null>}
 */
export async function volumeMesh(object, { part = object.parts.findIndex((p) => p.part.kind === 'volume'), resolution = 112 } = {}) {
  const { stage } = object, { gpu } = stage, { device } = gpu, M = object.material, custom = object.customSurface || '', made = object.parts[part]?.part;
  if (!made || !object.volumeNow) return null;
  const P = await stage._shared(`bake volume/${M.type}/${part}/${custom}`, async () => {
    const entry = (binding, type) => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type } }), job = device.createBindGroupLayout({ entries: [entry(0, 'read-only-storage'), entry(1, 'storage'), entry(2, 'uniform')] }), own = object.resources?.layout || device.createBindGroupLayout({ entries: [] });
    const module = await gpu.module(code(M, made, layout(M.params, 'Params'), custom), `bake ${M.type}/volume`), lay = device.createPipelineLayout({ bindGroupLayouts: [stage.layouts.frame, stage.layouts.object, own, job] }), pipe = (entryPoint) => device.createComputePipelineAsync({ layout: lay, compute: { module, entryPoint } });
    return { job, own, grid: await pipe('grid'), vertices: await pipe('vertices') };
  });
  const run = async (pipeline, input, bytes, count, dims, lo, cell) => {
    const words = new Uint32Array(12), f = new Float32Array(words.buffer), out = gpu.buffer(bytes, 'storage read'), e = device.createCommandEncoder(), groups = Math.ceil(count / 64), wide = Math.min(groups, 65535);
    words.set(dims);
    f.set([...lo, 0, cell], 4);
    const data = gpu.buffer(input, 'storage'), job = gpu.buffer(words, 'uniform'), p = e.beginComputePass();
    p.setPipeline(pipeline);
    p.setBindGroup(0, stage.groups.pick);
    p.setBindGroup(1, object.group, [0]);
    p.setBindGroup(2, object.resources?.group || device.createBindGroup({ layout: P.own, entries: [] }));
    p.setBindGroup(3, gpu.bind(P.job, [data, out, job]));
    p.dispatchWorkgroups(wide, Math.ceil(groups / wide));
    p.end();
    gpu.queue.submit([e.finish()]);
    const r = await readBuffer(gpu, out, bytes);
    gpu.free(data, out, job);
    return new Float32Array(r);
  };
  const v = object.companion?.box() || object.volumeNow, lo = v.lo, size = v.size, cell = Math.max(...size) / resolution, dims = size.map((s) => Math.max(4, Math.ceil(s / cell) + 1)), total = Math.ceil(dims[0] * dims[1] * dims[2] / 4);
  const values = await run(P.grid, new Float32Array(4), total * 16, total, [...dims, 0], lo, cell), [nx, ny, nz] = dims;
  const field = (x, y, z) => { // between grid points: trilinear
    const a = Math.min(nx - 1.001, Math.max(0, (x - lo[0]) / cell)), b = Math.min(ny - 1.001, Math.max(0, (y - lo[1]) / cell)), c = Math.min(nz - 1.001, Math.max(0, (z - lo[2]) / cell)), i = a | 0, j = b | 0, k = c | 0, u = a - i, w = b - j, t = c - k, o = i + nx * (j + ny * k), q = nx * ny;
    return ((values[o] * (1 - u) + values[o + 1] * u) * (1 - w) + (values[o + nx] * (1 - u) + values[o + nx + 1] * u) * w) * (1 - t) + ((values[o + q] * (1 - u) + values[o + q + 1] * u) * (1 - w) + (values[o + q + nx] * (1 - u) + values[o + q + nx + 1] * u) * w) * t;
  };
  const mesh = surfaceNets(field, lo, size.map((s, c) => lo[c] + s), resolution, { project: 1, relax: 1 }), count = mesh.positions.length / 3;
  if (!count) return null;
  const points = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) points.set(mesh.positions.subarray(i * 3, i * 3 + 3), i * 4);
  return { records: await run(P.vertices, points, count * RECORD * 4, count, [...dims.slice(0, 3), count], lo, cell), indices: mesh.indices };
}

/** The same as plain arrays: what a companion's polygonise() returns. */
export async function liquidMesh(object, options) {
  const v = await volumeMesh(object, options);
  if (!v) return null;
  const n = v.records.length / RECORD, pick = (at) => Float32Array.from({ length: n * 3 }, (_, i) => v.records[Math.floor(i / 3) * RECORD + at + (i % 3)]);
  return { name: object.name || object.materialType, position: pick(0), normal: pick(4), color: pick(8), index: v.indices };
}
