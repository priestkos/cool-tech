// Signed distance volumes from meshes, baked on the GPU in a few milliseconds, so that posed bodies can be baked every step.
import { weld } from '../forms/geometry.js';
import { COMMON } from './wgsl/common.js';

const SKIN = /* wgsl */`
@group(0) @binding(0) var<storage, read> rest: array<vec4f>;   // position | normal, two per vertex
@group(0) @binding(1) var<storage, read> bind: array<vec2u>;   // joints, weights
@group(0) @binding(2) var<storage, read> bones: array<mat4x4f>;
@group(0) @binding(3) var<storage, read_write> out: array<vec4f>;
@group(0) @binding(4) var<uniform> S: vec4f; // first bone
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i * 2u >= arrayLength(&rest)) { return; } let j = unpack4xU8(bind[i].x); let w = unpack4x8unorm(bind[i].y); let b = u32(S.x);
  let m = bones[b + j.x] * w.x + bones[b + j.y] * w.y + bones[b + j.z] * w.z + bones[b + j.w] * w.w; out[i * 2u] = m * vec4f(rest[i * 2u].xyz, 1.0); out[i * 2u + 1u] = vec4f(normalize((m * vec4f(rest[i * 2u + 1u].xyz, 0.0)).xyz), 0.0);
}`;

const CLUSTER = 32; // neighbouring triangles that share one bounding ball

/** Two vectors per triangle cluster, measured after posing: its bounding ball, and the area it turns outwards. */
const BOUND = /* wgsl */`
@group(0) @binding(0) var<storage, read> verts: array<vec4f>;
@group(0) @binding(1) var<storage, read> index: array<u32>;
@group(0) @binding(2) var<storage, read_write> balls: array<vec4f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = id.x; let n = arrayLength(&index); let a = c * ${CLUSTER * 3}u; if (a >= n) { return; } let b = min(a + ${CLUSTER * 3}u, n); var lo = vec3f(1e9); var hi = vec3f(-1e9);
  for (var i = a; i < b; i++) { let p = verts[index[i] * 2u].xyz; lo = min(lo, p); hi = max(hi, p); } let m = (lo + hi) * 0.5; var r = 0.0; for (var i = a; i < b; i++) { r = max(r, distance(verts[index[i] * 2u].xyz, m)); } balls[c * 2u] = vec4f(m, r);
  var area = vec3f(0.0); for (var i = a; i + 2u < b; i += 3u) { let u = index[i] * 2u; let v = index[i + 1u] * 2u; let w = index[i + 2u] * 2u; let k = cross(verts[v].xyz - verts[u].xyz, verts[w].xyz - verts[u].xyz) * 0.5; area += k * select(1.0, -1.0, dot(k, verts[u + 1u].xyz + verts[v + 1u].xyz + verts[w + 1u].xyz) < 0.0); }
  balls[c * 2u + 1u] = vec4f(area, 0.0);
}`;

/**
 * Every workgroup owns a 6x6x6 brick. It first finds from the bounding balls how near the nearest triangle can be,
 * then lists the clusters that could hold the nearest triangle of any of its voxels, and only then measures exactly.
 * Next to the surface the normal there tells inside from outside. Bricks that touch no surface ask how far the whole surface
 * winds around them instead: a posed body may run through itself, and there the nearest normal can point the wrong way.
 */
const BAKE = /* wgsl */`
struct Box { lo: vec4f, dims: vec4u, mode: vec4u } // lo.w voxel | dims.w triangles | mode: first index, combine with what is there, open sheet
@group(0) @binding(0) var<uniform> B: Box;
@group(0) @binding(1) var<storage, read> verts: array<vec4f>;
@group(0) @binding(2) var<storage, read> index: array<u32>;
@group(0) @binding(3) var<storage, read_write> dist: array<f32>;
@group(0) @binding(4) var<storage, read> balls: array<vec4f>;
const LIST = 3000u;
var<workgroup> nearest: atomic<u32>; var<workgroup> count: atomic<u32>; var<workgroup> winding: atomic<i32>; var<workgroup> list: array<u32, 3000>;
struct Near { d2: f32, side: f32 }
fn tri(t: u32, p: vec3f, sign: bool) -> Near {
  let o = B.mode.x + t * 3u; let i = index[o]; let j = index[o + 1u]; let k = index[o + 2u]; let a = verts[i * 2u].xyz; let b = verts[j * 2u].xyz; let c = verts[k * 2u].xyz;
  let ab = b - a; let ac = c - a; let ap = p - a; let d1 = dot(ab, ap); let d2 = dot(ac, ap); var u = 1.0; var v = 0.0; var w = 0.0;
  let bp = p - b; let d3 = dot(ab, bp); let d4 = dot(ac, bp); let cp = p - c; let d5 = dot(ab, cp); let d6 = dot(ac, cp); let vc = d1 * d4 - d3 * d2; let vb = d5 * d2 - d1 * d6; let va = d3 * d6 - d5 * d4;
  if (d1 <= 0.0 && d2 <= 0.0) { } else if (d3 >= 0.0 && d4 <= d3) { u = 0.0; v = 1.0; } else if (vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0) { v = d1 / (d1 - d3); u = 1.0 - v; }
  else if (d6 >= 0.0 && d5 <= d6) { u = 0.0; w = 1.0; } else if (vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0) { w = d2 / (d2 - d6); u = 1.0 - w; }
  else if (va <= 0.0 && d4 - d3 >= 0.0 && d5 - d6 >= 0.0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1.0 - w; u = 0.0; }
  else { let s = 1.0 / (va + vb + vc); v = vb * s; w = vc * s; u = 1.0 - v - w; }
  let q = p - (a * u + b * v + c * w); var r: Near; r.d2 = dot(q, q); if (sign) { r.side = dot(q, verts[i * 2u + 1u].xyz * u + verts[j * 2u + 1u].xyz * v + verts[k * 2u + 1u].xyz * w); } return r;
}
@compute @workgroup_size(6, 6, 6) fn main(@builtin(global_invocation_id) id: vec3u, @builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  let h = B.lo.w; let centre = B.lo.xyz + (vec3f(wg * 6u) + 3.0) * h; let r = 3.0 * h * 1.7320508; let n = B.dims.w; if (li == 0u) { atomicStore(&nearest, 0x7f000000u); atomicStore(&count, 0u); atomicStore(&winding, 0); } workgroupBarrier();
  let groups = (n + ${CLUSTER - 1}u) / ${CLUSTER}u; var near = 1e9; for (var c = li; c < groups; c += 216u) { near = min(near, distance(balls[c * 2u].xyz, centre) + balls[c * 2u].w); } atomicMin(&nearest, bitcast<u32>(near)); workgroupBarrier();
  let first = bitcast<f32>(atomicLoad(&nearest)); near = first; // a tighter answer from the triangles of the nearest balls
  for (var c = li; c < groups; c += 216u) { if (distance(balls[c * 2u].xyz, centre) - balls[c * 2u].w < near) { for (var t = c * ${CLUSTER}u; t < min((c + 1u) * ${CLUSTER}u, n); t++) { near = min(near, sqrt(tri(t, centre, false).d2)); } } } atomicMin(&nearest, bitcast<u32>(near)); workgroupBarrier();
  let clear = bitcast<f32>(atomicLoad(&nearest)) > r; let far = bitcast<f32>(atomicLoad(&nearest)) + 2.0 * r;
  if (clear) { var w = 0.0; for (var c = li; c < groups; c += 216u) { let v = balls[c * 2u].xyz - centre; let l = max(length(v), 1e-5); w += dot(balls[c * 2u + 1u].xyz, v) / (l * l * l); } atomicAdd(&winding, i32(clamp(w, -900.0, 900.0) * 65536.0 / 12.566371)); }
  for (var c = li; c < groups; c += 216u) { if (distance(balls[c * 2u].xyz, centre) - balls[c * 2u].w <= far) { let k = atomicAdd(&count, 1u); if (k < LIST) { list[k] = c; } } } workgroupBarrier();
  if (any(id >= B.dims.xyz)) { return; } let p = B.lo.xyz + (vec3f(id) + 0.5) * h; let m = min(atomicLoad(&count), LIST); var best: Near; let most = bitcast<f32>(atomicLoad(&nearest)) + distance(p, centre) + h * 0.01; best.d2 = most * most;
  for (var k = 0u; k < m; k++) { let c = list[k]; let ball = balls[c * 2u]; let v = p - ball.xyz; let reach = sqrt(best.d2) + ball.w; if (dot(v, v) > reach * reach) { continue; } for (var t = c * ${CLUSTER}u; t < min((c + 1u) * ${CLUSTER}u, n); t++) { let e = tri(t, p, true); if (e.d2 < best.d2) { best = e; } } }
  var d = sqrt(best.d2) * select(1.0, -1.0, select((best.side < 0.0), (atomicLoad(&winding) > 32768), clear)); if (B.mode.z == 1u) { d = abs(d) - h * 1.2; }
  let at = id.x + B.dims.x * (id.y + B.dims.y * id.z); if (B.mode.y == 1u) { d = min(d, dist[at]); } dist[at] = d;
}`;

const FINISH = COMMON + /* wgsl */`
struct Box { lo: vec4f, dims: vec4u, mode: vec4u }
@group(0) @binding(0) var<uniform> B: Box;
@group(0) @binding(1) var<storage, read> dist: array<f32>;
@group(0) @binding(2) var out: texture_storage_3d<rgba16float, write>;
fn at(p: vec3i) -> f32 { let q = clamp(p, vec3i(0), vec3i(B.dims.xyz) - 1); return dist[u32(q.x) + B.dims.x * (u32(q.y) + B.dims.y * u32(q.z))]; }
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= B.dims.xyz)) { return; } let p = vec3i(id); let e = vec2i(1, 0);
  textureStore(out, id, vec4f(at(p), vec3f(at(p + e.xyy) - at(p - e.xyy), at(p + e.yxy) - at(p - e.yxy), at(p + e.yyx) - at(p - e.yyx)) / (2.0 * B.lo.w)));
}`;

/** Sort triangles along a space-filling curve, so that neighbours in the list are neighbours in space. */
function clusters(verts, index) {
  const n = index.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], key = new Float64Array(n), mid = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) {
    const x = (verts[index[t * 3] * 8 + c] + verts[index[t * 3 + 1] * 8 + c] + verts[index[t * 3 + 2] * 8 + c]) / 3;
    mid[t * 3 + c] = x;
    lo[c] = Math.min(lo[c], x);
    hi[c] = Math.max(hi[c], x);
  }
  const k = 1023 / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-9), part = (v) => {
    let x = v & 1023;
    x = (x | (x << 16)) & 0x030000ff;
    x = (x | (x << 8)) & 0x0300f00f;
    x = (x | (x << 4)) & 0x030c30c3;
    return (x | (x << 2)) & 0x09249249;
  };
  // the curve place in the high digits, the triangle's number below: one plain sort keeps both
  for (let t = 0; t < n; t++) key[t] = (part((mid[t * 3] - lo[0]) * k) + part((mid[t * 3 + 1] - lo[1]) * k) * 2 + part((mid[t * 3 + 2] - lo[2]) * k) * 4) * 4194304 + t;
  key.sort();
  const old = index.slice();
  for (let t = 0; t < n; t++) index.set(old.subarray((key[t] % 4194304) * 3, (key[t] % 4194304) * 3 + 3), t * 3);
}

export class VolumeBaker {
  constructor(gpu) {
    this.gpu = gpu;
  }

  init() {
    return this.ready || (this.ready = (async () => {
      const g = this.gpu;
      [this.pSkin, this.pBound, this.pBake, this.pFinish] = await Promise.all([g.compute(SKIN, 'skin'), g.compute(BOUND, 'distance bounds'), g.compute(BAKE, 'distance bake'), g.compute(FINISH, 'distance finish')]);
    })());
  }

  /** Upload a mesh once; it can then be baked again and again. */
  source(mesh) {
    const g = this.gpu, parts = (mesh.parts || [mesh]).map((m) => {
      const w = weld(m.positions), n = w.count, verts = new Float32Array(n * 8), index = new Uint32Array(m.indices.length), first = new Int32Array(n).fill(-1);
      for (let i = 0; i < w.id.length; i++) {
        const k = w.id[i];
        if (first[k] < 0) {
          first[k] = i;
          verts.set(m.positions.subarray(i * 3, i * 3 + 3), k * 8);
        }
        for (let c = 0; c < 3; c++) verts[k * 8 + 4 + c] += m.normals[i * 3 + c];
      }
      for (let i = 0; i < index.length; i++) index[i] = w.id[m.indices[i]];
      clusters(verts, index);
      let bind = null;
      if (m.joints) {
        const b = new Uint32Array(n * 2);
        for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) {
          b[k * 2] |= m.joints[first[k] * 4 + c] << (8 * c);
          b[k * 2 + 1] = (b[k * 2 + 1] | (Math.round(m.weights[first[k] * 4 + c] * 255) << (8 * c))) >>> 0;
        }
        bind = { data: g.buffer(b, 'storage'), rest: g.buffer(verts, 'storage'), first: g.buffer(16, 'uniform') };
      }
      return { verts: g.buffer(verts, 'storage'), index: g.buffer(index, 'storage'), n, tris: index.length / 3, balls: g.buffer(Math.ceil(index.length / 3 / CLUSTER) * 32, 'storage'), fresh: true, bind, box: g.buffer(48, 'uniform') };
    });
    return { parts, open: !!mesh.open, free: () => parts.forEach((p) => g.free(p.verts, p.index, p.balls, p.box, p.bind?.data, p.bind?.rest, p.bind?.first)) };
  }

  /** A box of about `res` voxels along its longest side. */
  target(lo, size, res) {
    const voxel = Math.max(...size) / res, dims = size.map((s) => Math.max(6, Math.ceil(s / voxel / 6) * 6)), g = this.gpu;
    return { lo: [...lo], voxel, dims, size: dims.map((d) => d * voxel), dist: g.buffer(dims[0] * dims[1] * dims[2] * 4, 'storage'), texture: g.texture('rgba16float', dims, { usage: 'bind store', dimension: '3d', label: 'distance' }) };
  }

  /** Encode a bake into a compute pass. `bones` poses the mesh first. */
  bake(pass, source, target, bones = null, firstBone = 0) {
    const g = this.gpu;
    source.parts.forEach((p, i) => {
      if (p.bind && bones) {
        g.queue.writeBuffer(p.bind.first, 0, new Float32Array([firstBone, 0, 0, 0]));
        pass.setPipeline(this.pSkin);
        pass.setBindGroup(0, g.bind(this.pSkin, [p.bind.rest, p.bind.data, bones, p.verts, p.bind.first]));
        pass.dispatchWorkgroups(Math.ceil(p.n / 64));
      }
      if (p.fresh || (p.bind && bones)) {
        pass.setPipeline(this.pBound);
        pass.setBindGroup(0, g.bind(this.pBound, [p.verts, p.index, p.balls]));
        pass.dispatchWorkgroups(Math.ceil(p.tris / CLUSTER / 64));
        p.fresh = false;
      }
      const data = new ArrayBuffer(48);
      new Float32Array(data, 0, 4).set([...target.lo, target.voxel]);
      new Uint32Array(data, 16, 8).set([...target.dims, p.tris, 0, i ? 1 : 0, source.open ? 1 : 0, 0]);
      g.queue.writeBuffer(p.box, 0, data);
      pass.setPipeline(this.pBake);
      pass.setBindGroup(0, g.bind(this.pBake, [p.box, p.verts, p.index, target.dist, p.balls]));
      pass.dispatchWorkgroups(...target.dims.map((d) => d / 6));
    });
    pass.setPipeline(this.pFinish);
    pass.setBindGroup(0, g.bind(this.pFinish, [source.parts[0].box, target.dist, target.texture]));
    pass.dispatchWorkgroups(...target.dims.map((d) => Math.ceil(d / 4)));
  }

  free(target) {
    if (target) this.gpu.free(target.dist, target.texture);
  }
}
