// Turns a form's spec into geometry and anchors. Runs in a worker when the spec is plain data, on the page when it holds functions.
import { box, merge, parametric, plane, revolve, ring, smoothNormals, sphere, torus, torusKnot, transform, tube } from './geometry.js';
import { extrude, surfaceNets } from './nets.js';
import { readShape } from './shapes.js';
import { bodyMesh, readSkeleton } from './body.js';
import { ANCHOR_WORDS, flowTangents, matchAnchors, reorder, sampleAnchors } from './anchors.js';
import { findCreases } from './creases.js';
import { bindSurface, findNeighbours, half, measureGirth } from './bind.js';
import { quat, v3 } from '../core/math.js';

/** The classic heart surface, a little fuller, with a real cleft. */
function heart({ detail = 1, puff = 1 } = {}) {
  const f = (x, y, z) => {
    const X = x * 1.12, Y = y * 1.16 + 0.08, Z = z * 1.28 / puff;
    // the textbook form is a^3 = X^2 Y^3 + 0.09 Z^2 Y^3; its cube root is the same surface, but smooth where the textbook one has no slope
    return (X * X + 2.0 * Z * Z + Y * Y - 1 - Y * Math.cbrt(X * X + 0.09 * Z * Z)) * 0.42;
  };
  const mesh = surfaceNets(f, [-1.25, -1.2, -0.95], [1.25, 1.25, 0.95], Math.round(76 * detail), { relax: 2, project: 2 });
  const { positions: p, uvs, flow } = mesh;
  for (let i = 0; i < p.length / 3; i++) {
    const [x, y] = [p[i * 3], p[i * 3 + 1]];
    uvs.set([x / 2.4 + 0.5, 0.5 - y / 2.4], i * 2);
    flow.set([-x * 0.9, -1.0, 0], i * 3); // scales and feathers run down and in, towards the tip
  }
  return mesh;
}

const MAKERS = Object.assign(Object.create(null), {
  sphere, box, torus, torusKnot, heart, ring, tube, revolve, plane,
  terrain: (o) => plane({ size: [8, 8], height: 'hills', ...o }),
  body: bodyMesh,
  text: (o) => extrude({ ...o, ...o.raster }),
  svg: (o) => extrude({ ...o, ...o.raster }),
  image(o) {
    const { w, h, data } = o.image, height = o.height ?? 2, width = height * w / h;
    if (o.mode === 'cutout') {
      const cover = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) cover[i] = data[i * 4 + 3] / 255;
      return extrude({ cover, w, h, height, depth: o.depth ?? 0.2, round: 0.8, detail: o.detail ?? 1 });
    }
    // a relief: the picture is a sheet whose bright parts stand out
    const n = Math.round(140 * (o.detail ?? 1)), luma = (u, v) => {
      let s = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const x = Math.min(w - 1, Math.max(0, Math.round(u * w + a * w / 160))), y = Math.min(h - 1, Math.max(0, Math.round(v * h + b * h / 160))), k = (y * w + x) * 4;
        s += (data[k] * 0.3 + data[k + 1] * 0.59 + data[k + 2] * 0.11) / 255;
      }
      return s / 9;
    };
    const mesh = parametric(n, n, (u, v) => ({ p: [(u - 0.5) * width, (0.5 - v) * height, luma(u, v) * (o.relief ?? 0.18)], flow: [0.25, -1, 0] }), { flip: true });
    mesh.open = true;
    return mesh;
  },
  mesh(o) {
    const positions = new Float32Array(o.positions), n = positions.length / 3;
    const m = { positions, uvs: new Float32Array(o.uvs || n * 2), flow: new Float32Array(o.flow || n * 3), indices: o.indices ? new Uint32Array(o.indices) : Uint32Array.from({ length: n }, (_, i) => i) };
    if (!o.flow) for (let i = 0; i < n; i++) m.flow.set([0, -1, 0], i * 3);
    m.normals = o.normals ? new Float32Array(o.normals) : smoothNormals(m);
    if (o.colors) m.colors = new Float32Array(o.colors);
    if (o.size) m.size = new Float32Array(o.size);
    if (o.joints) [m.joints, m.weights] = [new Uint8Array(o.joints), new Float32Array(o.weights)];
    if (o.joints && o.skeleton) m.skeleton = bones(o.skeleton);
    m.open = !!o.open;
    return m;
  },
  glb: (o) => fit(o.meshes.length > 1 ? merge(o.meshes) : o.meshes[0], o.fit),
  sdf(o) {
    const S = readShape(o), [lo, hi] = S.bounds || [[-1.2, -1.2, -1.2], [1.2, 1.2, 1.2]], out = S.flow === 'out', p = (m, i) => [m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]];
    const mesh = surfaceNets(S.fn, lo, hi, Math.round((S.res || 72) * (o.detail ?? 1)), { relax: 1, project: 2 });
    for (let i = 0; i < mesh.positions.length / 3; i++) mesh.flow.set(out ? p(mesh, i) : [0, -1, 0], i * 3);
    return mesh;
  },
  merge: (o) => merge(o.forms.map((f) => makeMesh(f))),
});

const FLOW_GUIDES = Object.assign(Object.create(null), {
  down: () => [0, -1, 0],
  up: () => [0, 1, 0],
  out: (x, y, z) => [x, y, z],
  around: (x, y, z) => [-z, 0, x],
});

function resolveMaker(type) {
  if (typeof type !== 'string' || !Object.hasOwn(MAKERS, type)) return null;
  const fn = MAKERS[type];
  return typeof fn === 'function' ? fn : null;
}

function resolveFlowGuide(flow) {
  if (typeof flow === 'string' && Object.hasOwn(FLOW_GUIDES, flow)) {
    const fn = FLOW_GUIDES[flow];
    return typeof fn === 'function' ? fn : null;
  }
  if (flow != null) return () => flow;
  return null;
}

/** Centre a foreign model and give it a familiar size. */
function fit(mesh, size) {
  if (!size) return mesh;
  const b = bounds(mesh.positions), k = size / Math.max(...b.size);
  mesh.fit = { scale: k, offset: b.center.map((c) => -c * k) };
  return transform(mesh, { scale: k, position: mesh.fit.offset });
}

export function bounds(p) {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i += 3) for (let c = 0; c < 3; c++) {
    min[c] = Math.min(min[c], p[i + c]);
    max[c] = Math.max(max[c], p[i + c]);
  }
  const center = min.map((x, c) => (x + max[c]) / 2), size = max.map((x, c) => x - min[c]);
  let radius = 0;
  for (let i = 0; i < p.length; i += 3) radius = Math.max(radius, Math.hypot(p[i] - center[0], p[i + 1] - center[1], p[i + 2] - center[2]));
  return { min, max, center, size, radius };
}

/** Bodies take longest to build, and the same body often comes back in another material. The last three are kept, as copies. */
const known = new Map();
function recall(spec, make) {
  if (spec.type !== 'body') return make(spec);
  const { skeleton = 'human', detail = 1, thickness = 1 } = spec, key = JSON.stringify([skeleton, detail, thickness]), mesh = known.get(key) || make(spec);
  known.delete(key);
  known.set(key, structuredClone(mesh));
  if (known.size > 3) known.delete(known.keys().next().value);
  return mesh;
}

export function makeMesh(spec) {
  const make = resolveMaker(spec.type);
  if (!make) throw new Error(`living-materials: unknown form "${spec.type}". One of ${Object.keys(MAKERS).join(', ')}.`);
  const mesh = recall(spec, make);
  if (spec.at || spec.turn || spec.grow) { // placement inside a merge
    const q = Array.isArray(spec.turn) ? quat.euler(spec.turn) : null;
    transform(mesh, { position: spec.at || [0, 0, 0], scale: spec.grow || 1, rotate: q ? (v) => quat.rotate(q, v) : null });
  }
  if (spec.flow && !(spec.type === 'mesh' && spec.flow.length > 3 && typeof spec.flow !== 'string')) { // 'down', 'up', 'out', 'around' or a direction; a mesh may bring one per vertex
    const f = mesh.flow, p = mesh.positions, guide = resolveFlowGuide(spec.flow);
    if (typeof guide !== 'function') return mesh;
    for (let i = 0; i < p.length; i += 3) f.set(guide(p[i], p[i + 1], p[i + 2]), i);
  }
  return mesh;
}

/**
 * How wide each unit may be without touching its neighbours, in units of the average spacing: circles of different sizes, grown until
 * they meet. Kept in the spare word of the anchor; materials read it as u.room.
 */
function measureRoom(anchors, count, spacing) {
  const W = ANCHOR_WORDS, cell = spacing * 1.6, far = 1.5 * spacing; // beyond 1.5 spacings nobody is in anybody's way
  const bits = Math.ceil(Math.log2(count * 2 + 16)), mask = (1 << bits) - 1, head = new Int32Array(mask + 1).fill(-1), next = new Int32Array(count), cells = new Int32Array(count * 3);
  const hash = (x, y, z) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & mask;
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) cells[i * 3 + c] = Math.floor(anchors[i * W + c] / cell);
    const h = hash(cells[i * 3], cells[i * 3 + 1], cells[i * 3 + 2]);
    next[i] = head[h];
    head[h] = i;
  }
  // pairs that are near, one row per unit
  const start = new Uint32Array(count + 1), room = new Float32Array(count);
  let who = new Uint32Array(count * 12), dist = new Float64Array(count * 12), n = 0;
  for (let i = 0; i < count; i++) {
    const a = i * W, ax = anchors[a], ay = anchors[a + 1], az = anchors[a + 2], nx = anchors[a + 4], ny = anchors[a + 5], nz = anchors[a + 6], cx = cells[i * 3], cy = cells[i * 3 + 1], cz = cells[i * 3 + 2];
    let d = 1.5;
    start[i] = n;
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) for (let j = head[hash(x, y, z)]; j >= 0; j = next[j]) {
      if (j === i || cells[j * 3] !== x || cells[j * 3 + 1] !== y || cells[j * 3 + 2] !== z) continue; // two cells may share a slot
      const b = j * W, dx = ax - anchors[b], dy = ay - anchors[b + 1], dz = az - anchors[b + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l > far || nx * anchors[b + 4] + ny * anchors[b + 5] + nz * anchors[b + 6] <= -0.2) continue;
      if (n === who.length) {
        const [w, q] = [new Uint32Array(n * 2), new Float64Array(n * 2)];
        w.set(who);
        q.set(dist);
        [who, dist] = [w, q];
      }
      who[n] = j;
      dist[n++] = l / spacing;
      d = Math.min(d, l / spacing);
    }
    room[i] = d / 2;
  }
  start[count] = n;
  for (let i = 0; i < count; i++) {
    let r = 0.75;
    for (let k = start[i]; k < start[i + 1]; k++) r = Math.min(r, dist[k] - room[who[k]]);
    room[i] = Math.max(room[i], r);
    anchors[i * W + 11] = room[i] * 2;
  }
}

/** The part of a skeleton that a finished form keeps. */
const bones = (skeleton) => {
  const { names, joints } = readSkeleton(skeleton);
  return { names, joints };
};

/** Places given one by one instead of spread over a surface: { at, normal, up, size } or just [x, y, z]. */
function pointsForm({ points, spacing = 1, skeleton = null }) {
  if (!points?.length) throw new Error('living-materials: forms.points needs at least one place.');
  const open = half(1) | (half(1000) << 16), anchors = new Float32Array(points.length * ANCHOR_WORDS), bits = new Uint32Array(anchors.buffer), positions = new Float32Array(points.length * 3), empty = new Float32Array(0);
  const rig = skeleton ? bones(skeleton) : null;
  points.forEach((x, i) => {
    const q = Array.isArray(x) ? { at: x } : x, n = v3.norm(q.normal || [0, 0, 1]), guide = q.up || (Math.abs(n[1]) > 0.98 ? [0, 0, -1] : [0, 1, 0]), t = v3.norm(v3.add(guide, n, -v3.dot(guide, n)));
    anchors.set([...q.at, q.size ?? 1], i * ANCHOR_WORDS);
    anchors.set(n, i * ANCHOR_WORDS + 4);
    anchors.set([...t, 0], i * ANCHOR_WORDS + 8);
    bits[i * ANCHOR_WORDS + 11] = open; // room of its own, and nothing it could be too long for
    if (!rig && q.joint !== undefined) throw new Error('living-materials: forms.points: a place names a joint, but there is no skeleton. Pass one: forms.points(places, { skeleton: \'human\' }).');
    if (rig && q.joint !== undefined) { // carried by one joint
      const joint = typeof q.joint === 'number' ? q.joint : rig.names.indexOf(q.joint);
      if (joint < 0) throw new Error(`living-materials: forms.points: the skeleton has no joint "${q.joint}".`);
      bits[i * ANCHOR_WORDS + 14] = joint;
    }
    bits[i * ANCHOR_WORDS + 15] = 255;
    bits.fill(i, i * ANCHOR_WORDS + 16, i * ANCHOR_WORDS + 19); // no neighbours
    positions.set(q.at, i * 3);
  });
  return { mesh: { positions: empty, normals: empty, tangents: empty, uvs: empty, indices: new Uint32Array(0), colors: null, joints: null, weights: null, open: false, parts: null }, skeleton: rig, fit: null, bounds: bounds(positions), anchors, count: points.length, area: points.length * spacing * spacing, spacing };
}

/** The whole job for one form: mesh, tangents, anchors, bounds; with `bound` also which units carry which vertex of the mesh. */
export function buildForm(spec, count, bound = false) {
  if (spec.type === 'points') return pointsForm(spec);
  const mesh = makeMesh(spec);
  mesh.tangents = flowTangents(mesh);
  const box3 = bounds(mesh.positions), sampled = count > 0 ? sampleAnchors(mesh, count, { image: spec.image && spec.type === 'image' ? spec.image : spec.raster?.picture || null }) : null;
  if (sampled) measureRoom(sampled.anchors, sampled.count, sampled.spacing);
  if (sampled) findCreases(sampled.anchors, sampled.count, sampled.spacing, box3.radius);
  if (sampled) findNeighbours(sampled.anchors, sampled.count, sampled.spacing);
  const bind = bound && sampled ? bindSurface(mesh, sampled.anchors, sampled.count, sampled.spacing) : null;
  if (sampled) measureGirth(sampled.anchors, sampled.count, box3.radius);
  const slim = (m) => ({ positions: m.positions, indices: m.indices, normals: m.normals });
  return {
    mesh: { positions: mesh.positions, normals: mesh.normals, tangents: mesh.tangents, uvs: mesh.uvs, indices: mesh.indices, colors: mesh.colors || null, joints: mesh.joints || null, weights: mesh.weights || null, open: !!mesh.open, parts: mesh.parts && mesh.parts.length > 1 ? mesh.parts.map(slim) : null },
    bind, skeleton: mesh.skeleton || null, fit: mesh.fit || null, bounds: box3, anchors: sampled?.anchors || null, count: sampled?.count || 0, area: sampled?.area || 0, spacing: sampled?.spacing || 0,
  };
}

/** Anchors of `next`, reordered so that unit i of `now` travels to place i; `unit` says which unit each place got. */
export function pairAnchors(now, next, count) {
  const order = matchAnchors(now, next, count), unit = new Uint32Array(count);
  for (let i = 0; i < count; i++) unit[order[i]] = i;
  const anchors = reorder(next, order), words = new Uint32Array(anchors.buffer);
  for (let i = 0; i < count; i++) for (let k = 16; k < 19; k++) words[i * ANCHOR_WORDS + k] = unit[words[i * ANCHOR_WORDS + k]]; // neighbours are named by unit
  return { anchors, unit };
}
