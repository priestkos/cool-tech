// Stones that change shape while you look: setCut() gives one gem object facets of its own, cutBetween() is the wheel that grinds one cut into another.
// The light keeps following the facets that are there at this moment, because mesh and light path read the same planes.
import { VERTEX_FLOATS } from '../core/program.js';
import { cutNames, getCut, solve } from './gem-cuts.js';
import { PLANE_COUNT } from './gem-trace.js';

const VERTICES = 3072, INDICES = 9216, HEAD = cutNames.length * 2, dot = (p, v) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2];

/** What gem.js made for a device: the shared lamps, needed again for the bind group of a stone with its own planes. */
const shared = new WeakMap();
export const keepResources = (device, list) => {
  shared.set(device, list);
  return list;
};

/** The mesh of a cut, flat facets, written into arrays that are used again. aux.y = how freshly sawn a facet is (matte until polished). */
function writeMesh(cut, V, I) {
  let v = 0, k = 0;
  cut.faces.forEach((face, f) => {
    if (v + face.length > VERTICES || k + (face.length - 2) * 3 > INDICES) return;
    const n = cut.planes[f], first = v, fresh = cut.fresh?.[f] || 0;
    for (const p of face) V.set([p[0], p[1], p[2], n[0], n[1], n[2], p[0] + 0.5, p[1] + 0.5, 0, fresh, 0, 0], v++ * VERTEX_FLOATS);
    for (let j = 1; j + 1 < face.length; j++, k += 3) I.set([first, first + j, first + j + 1], k);
  });
  return [v, k];
}

/**
 * Give every stone of one gem object this cut, now. Call it as often as every frame.
 * Works on objects without a metal setting of their own (setting: 'none'); wait for object.ready first.
 * @param {import('../core/object.js').LivingObject} object
 * @param {string|{planes:number[][], faces:number[][][]}} cut a name, or the result of makeCut() or cutBetween()
 */
export function setCut(object, cut) {
  if (object.materialType !== 'gem' || !object.isReady) throw new Error('living-materials: setCut() needs a gem object that is ready (await object.ready).');
  const { gpu } = object.stage, shape = getCut(cut), named = typeof cut === 'string' ? cut : cut.of;
  let own = object._ownCut;
  if (!own || own.device !== gpu.device) { // also after a lost device
    const [planes, lamps] = shared.get(gpu.device), table = gpu.buffer(planes.resource.buffer.size, 'uniform', 'gem planes of one object');
    const lod = { vertex: gpu.buffer(VERTICES * VERTEX_FLOATS * 4, 'vertex', 'live cut'), index: gpu.buffer(INDICES * 4, 'index', 'live cut'), count: 0, source: null };
    own = object._ownCut = { device: gpu.device, table, lod, vertices: new Float32Array(VERTICES * VERTEX_FLOATS), indices: new Uint32Array(INDICES), planes: new Float32Array(PLANE_COUNT * 4), group: gpu.bind(object.resources.layout, [{ buffer: table }, lamps.resource]) };
    object.ownBuffers = [table, lod.vertex, lod.index];
  }
  const [v, k] = writeMesh(shape, own.vertices, own.indices), n = Math.min(shape.planes.length, PLANE_COUNT - HEAD);
  for (let i = 0; i < HEAD; i++) own.planes.set([HEAD, n, 0.5, 0], i * 4); // whichever cut the shader asks for, it finds this one
  for (let i = 0; i < n; i++) own.planes.set(shape.planes[i].slice(0, 4), (HEAD + i) * 4);
  const q = gpu.queue;
  q.writeBuffer(own.table, 0, own.planes, 0, (HEAD + n) * 4);
  q.writeBuffer(own.lod.vertex, 0, own.vertices, 0, v * VERTEX_FLOATS);
  q.writeBuffer(own.lod.index, 0, own.indices, 0, k);
  own.lod.count = k;
  own.lod.source = { vertices: own.vertices.subarray(0, v * VERTEX_FLOATS), indices: own.indices.subarray(0, k) }; // for the exporter
  const stones = object.parts.find((p) => p.part.name === 'stones');
  if (stones.lods[0] !== own.lod) stones.lods = [own.lod];
  object.resources = { layout: object.resources.layout, group: own.group };
  if (named && named !== object.params.cut) { // what gets saved
    object.params.cut = named;
    object._paramsDirty = true;
  }
  return object;
}

const corners = (cut) => cut.faces.flat();
const ease = (x) => x * x * (3 - 2 * x);

/**
 * The stone on its way from one cut to another: facet after facet of the new cut is ground into the old stone (girdle, pavilion, crown, table),
 * then what is left, a little smaller, is brought back to full size. A real stone at every moment: t = 0 is \`from\`, t = 1 is \`to\`.
 * @param {string|object} from @param {string|object} to @param {number} t 0..1
 */
export function cutBetween(from, to, t) {
  const A = getCut(from), B = getCut(to);
  if (t <= 0) return A;
  if (t >= 1) return B;
  let plan = A._to?.get(B);
  if (!plan) { // how large the new stone can be inside the old one, and from where each of its facets starts
    const a = corners(A), b = corners(B), fit = Math.min(1, ...A.planes.map((p) => p[3] / Math.max(1e-6, ...b.map((v) => dot(p, v))))) * 0.985;
    const start = B.planes.map((p) => Math.max(...a.map((v) => dot(p, v))) * 1.0005), last = B.planes.findIndex((p) => p[2] > 0.999);
    const wait = B.planes.map((p, i) => {
      const turn = (Math.atan2(p[1], p[0]) / (Math.PI * 2) + 1) % 1, kind = i === last ? 0.86 : Math.abs(p[2]) < 0.05 ? 0 : p[2] < 0 ? 0.24 : 0.56;
      return kind + 0.13 * ((turn * 2) % 1) + 0.08 * Math.abs(p[2]) * (i === last ? 0 : 1);
    });
    plan = { fit, start, wait };
    if (!A._to) Object.defineProperty(A, '_to', { value: new Map() });
    A._to.set(B, plan);
  }
  const { fit, start, wait } = plan, grind = Math.min(1, t / 0.86), swell = ease(Math.max(0, (t - 0.72) / 0.28)), size = fit + (1 - fit) * swell, planes = [], fresh = [];
  B.planes.forEach((p, i) => {
    const k = Math.min(1, Math.max(0, (grind * 1.14 - wait[i]) / 0.15)), e = ease(k);
    if (k <= 0) return;
    planes.push([p[0], p[1], p[2], (start[i] + (p[3] * fit - start[i]) * e) * (size / fit)]);
    fresh.push(Math.max(0, 0.75 * (1 - Math.max(0, (grind * 1.14 - wait[i] - 0.15) / 0.10))) * Math.min(1, k * 8));
  });
  if (grind < 1) A.planes.forEach((p) => {
    planes.push([p[0], p[1], p[2], p[3] * (size / fit)]);
    fresh.push(0);
  });
  const s = solve(planes);
  return { name: 'between', label: B.label, of: null, planes: s.planes, faces: s.faces, fresh: s.kept.map((i) => fresh[i]) };
}
