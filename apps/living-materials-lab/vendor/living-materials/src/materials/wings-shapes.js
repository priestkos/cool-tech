// Outlines and meshes of everything that flies: butterflies, moths, petals, leaves, paper birds, fish.
// Unit space as everywhere: Z is the back, Y the head (or tip), X sideways. Wings are flat here; the vertex shader folds and beats them.
import { combine, fromPoints, rings } from '../core/unitmesh.js';

export const KINDS = ['butterfly', 'moth', 'petal', 'leaf', 'bird', 'fish'];
export const OUTLINES = ['classic', 'tailed', 'broad', 'long'];

/** What a triangle belongs to, in aux.x. The shaders read the same numbers. */
export const PART = { fore: 0, hind: 1, body: 2, thread: 3, leg: 4, blade: 5, bird: 6, birdWing: 7, fish: 8, fin: 9, eye: 10 };

// ---- outlines, right-hand side: from the root along the leading edge, round the tip, back to the root
const FORE = {
  classic: [[0.02, 0.17], [0.22, 0.34], [0.48, 0.54], [0.74, 0.69], [0.93, 0.74], [1.01, 0.67], [0.985, 0.52], [0.915, 0.37], [0.875, 0.22], [0.85, 0.08], [0.76, -0.03], [0.5, 0], [0.25, 0.02], [0.03, 0.02]],
  tailed: [[0.02, 0.17], [0.25, 0.4], [0.55, 0.63], [0.85, 0.82], [1.0, 0.82], [1.0, 0.68], [0.93, 0.5], [0.86, 0.32], [0.79, 0.13], [0.67, -0.02], [0.45, -0.04], [0.22, 0], [0.02, 0.02]],
  broad: [[0.02, 0.17], [0.25, 0.38], [0.52, 0.58], [0.8, 0.71], [1.0, 0.71], [1.08, 0.58], [1.05, 0.4], [1.0, 0.22], [0.94, 0.05], [0.82, -0.08], [0.55, -0.06], [0.25, 0], [0.02, 0.02]],
  long: [[0.02, 0.15], [0.3, 0.33], [0.6, 0.46], [0.9, 0.53], [1.12, 0.49], [1.17, 0.37], [1.08, 0.24], [0.92, 0.11], [0.72, 0], [0.48, -0.05], [0.24, -0.02], [0.02, 0.02]],
  emperor: [[0.02, 0.15], [0.3, 0.34], [0.6, 0.49], [0.88, 0.56], [1.05, 0.48], [1.03, 0.33], [0.94, 0.17], [0.9, -0.02], [0.84, -0.18], [0.6, -0.2], [0.3, -0.1], [0.02, 0]],
  luna: [[0.02, 0.15], [0.28, 0.35], [0.56, 0.5], [0.82, 0.57], [0.98, 0.5], [0.95, 0.35], [0.86, 0.19], [0.8, 0.02], [0.72, -0.12], [0.5, -0.14], [0.25, -0.08], [0.02, 0]],
};
const HIND = {
  classic: [[0.02, 0.11], [0.26, 0.09], [0.54, 0.07], [0.75, -0.03], [0.84, -0.19], [0.83, -0.36], [0.74, -0.53], [0.62, -0.66], [0.52, -0.78], [0.41, -0.74], [0.28, -0.62], [0.17, -0.42], [0.08, -0.2], [0.02, -0.04]],
  tailed: [[0.02, 0.1], [0.26, 0.06], [0.5, 0], [0.68, -0.12], [0.75, -0.28], [0.72, -0.42], [0.67, -0.53], [0.6, -0.63], [0.585, -0.76], [0.61, -0.93], [0.585, -1.06], [0.515, -1.05], [0.49, -0.9], [0.465, -0.76], [0.4, -0.72], [0.3, -0.66], [0.18, -0.5], [0.09, -0.25], [0.02, -0.04]],
  broad: [[0.02, 0.11], [0.3, 0.08], [0.6, 0.02], [0.82, -0.1], [0.92, -0.28], [0.9, -0.48], [0.8, -0.66], [0.66, -0.78], [0.5, -0.84], [0.34, -0.76], [0.2, -0.54], [0.1, -0.28], [0.02, -0.04]],
  long: [[0.02, 0.1], [0.28, 0.06], [0.52, 0], [0.68, -0.12], [0.72, -0.26], [0.66, -0.4], [0.54, -0.5], [0.4, -0.54], [0.26, -0.46], [0.14, -0.3], [0.06, -0.14], [0.02, -0.04]],
  emperor: [[0.02, 0.06], [0.3, -0.02], [0.56, -0.1], [0.72, -0.24], [0.74, -0.42], [0.64, -0.6], [0.46, -0.68], [0.28, -0.6], [0.14, -0.38], [0.05, -0.16], [0.02, -0.06]],
  luna: [[0.02, 0.06], [0.28, 0], [0.5, -0.1], [0.62, -0.25], [0.62, -0.42], [0.55, -0.62], [0.5, -0.82], [0.52, -1.05], [0.59, -1.28], [0.57, -1.44], [0.47, -1.46], [0.4, -1.28], [0.37, -1.02], [0.33, -0.78], [0.24, -0.58], [0.13, -0.36], [0.05, -0.16], [0.02, -0.06]],
};
// petals and leaves: the right half, from the stalk to the tip; the left half mirrors it
const PETAL = {
  classic: [[0.05, -0.34], [0.2, -0.16], [0.46, 0.16], [0.64, 0.52], [0.64, 0.86], [0.46, 1.12], [0.2, 1.2], [0.07, 1.13], [0, 1.0]],
  tailed: [[0.05, -0.34], [0.22, -0.14], [0.44, 0.16], [0.55, 0.48], [0.5, 0.82], [0.32, 1.12], [0.13, 1.33], [0, 1.44]],
  broad: [[0.06, -0.34], [0.3, -0.18], [0.62, 0.12], [0.82, 0.46], [0.83, 0.78], [0.66, 1.02], [0.38, 1.1], [0.14, 1.07], [0, 1.1]],
  long: [[0.04, -0.34], [0.15, -0.14], [0.28, 0.2], [0.37, 0.6], [0.36, 0.98], [0.26, 1.27], [0.11, 1.43], [0, 1.46]],
};
const LEAF = {
  classic: [[0.03, -0.42], [0.04, -0.2], [0.26, -0.1], [0.47, 0.12], [0.57, 0.4], [0.53, 0.7], [0.37, 0.98], [0.16, 1.2], [0, 1.42]],
  tailed: [[0.03, -0.45], [0.05, -0.16], [0.36, -0.3], [0.33, -0.08], [0.74, 0.06], [0.62, 0.2], [0.84, 0.5], [0.56, 0.45], [0.58, 0.62], [0.34, 0.5], [0.3, 0.86], [0.2, 0.84], [0, 1.24]],
  broad: [[0.03, -0.5], [0.05, -0.22], [0.36, 0.06], [0.72, 0.28], [0.9, 0.5], [0.8, 0.74], [0.55, 0.9], [0.28, 0.97], [0.08, 0.88], [0, 0.62]],
  long: [[0.025, -0.4], [0.05, -0.2], [0.17, 0.04], [0.26, 0.4], [0.25, 0.78], [0.16, 1.14], [0.07, 1.4], [0, 1.56]],
};
const SHARP = { leaf: { tailed: true } }; // maple: straight cuts between the lobes

/** Catmull-Rom through the points, n steps each. */
export function curve(P, n) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  out.push([...P.at(-1)]);
  return out;
}

const straight = (P, n) => P.slice(0, -1).flatMap((a, i) => Array.from({ length: n }, (_, k) => a.map((x, j) => x + (P[i + 1][j] - x) * (k / n)))).concat([[...P.at(-1)]]);

/** Every picture in the atlas: name of the layer, its outline, and how its veins run. */
export const LAYERS = [
  ...OUTLINES.flatMap((o) => [{ id: `butterfly/${o}/fore`, half: FORE[o], veins: 'fore' }, { id: `butterfly/${o}/hind`, half: HIND[o], veins: 'hind' }]),
  ...['emperor', 'luna'].flatMap((o) => [{ id: `moth/${o}/fore`, half: FORE[o], veins: 'fore' }, { id: `moth/${o}/hind`, half: HIND[o], veins: 'hind' }]),
  ...OUTLINES.map((o) => ({ id: `petal/${o}`, half: PETAL[o], veins: 'fan', mirror: true })),
  ...OUTLINES.map((o) => ({ id: `leaf/${o}`, half: LEAF[o], veins: { tailed: 'palm', broad: 'ginkgo' }[o] || 'feather', mirror: true, sharp: SHARP.leaf[o] })),
].map((l) => {
  const outline = (l.sharp ? straight : curve)(l.half, 8), xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]), pad = 0.03;
  const lo = [Math.min(0, ...xs) - pad, Math.min(...ys) - pad], hi = [Math.max(...xs) + pad, Math.max(...ys) + pad];
  return { ...l, outline, lo, size: [hi[0] - lo[0], hi[1] - lo[1]] };
});

export const layerOf = (id) => LAYERS.findIndex((l) => l.id === id);
export const mothOutline = (o) => (o === 'tailed' || o === 'long' ? 'luna' : 'emperor');

/** Drop the points that matter least until n are left; corners and tails survive. */
function simplify(P, n) {
  const Q = P.map((p) => [...p]);
  const cost = (i) => {
    const [a, b, c] = [Q[i - 1], Q[i], Q[i + 1]];
    return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  };
  while (Q.length > n) {
    let best = 1;
    for (let i = 2; i < Q.length - 1; i++) if (cost(i) < cost(best)) best = i;
    Q.splice(best, 1);
  }
  return Q;
}

/** A flat, slightly arched sheet from its root to an outline. uv = place on the flat wing, x always positive. aux = part, side, share of the way out, atlas layer. */
function sheet(outline, root, side, rows, { part, layer, arch }) {
  const points = [], index = [], n = outline.length, flip = side > 0;
  const put = (p, r) => {
    points.push({ p: [p[0] * side, p[1], arch(p, r)], uv: [p[0], p[1]], aux: [part, side, r, layer] });
    return points.length - 1;
  };
  let last = [put(root, 0)];
  for (const r of rows) {
    const row = outline.map((p) => put([root[0] + (p[0] - root[0]) * r, root[1] + (p[1] - root[1]) * r], r));
    for (let i = 0; i < n - 1; i++) {
      const a = row[i], b = row[i + 1], c = last.length > 1 ? last[i] : last[0], d = last.length > 1 ? last[i + 1] : last[0];
      index.push(...(flip ? [c, b, a] : [c, a, b]));
      if (last.length > 1) index.push(...(flip ? [c, d, b] : [c, b, d]));
    }
    last = row;
  }
  return fromPoints(points, index);
}

/** A closed body along Y from circles. profile(t) -> [half width, half height, y, z]. */
function lathe(rows, around, profile, part) {
  const list = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, [w, h, y, z] = profile(t);
    if (i === 0 || i === rows) list.push([{ p: [0, y, z], uv: [0, t], aux: [part, 0, t, -1] }]);
    else list.push(Array.from({ length: around }, (_, j) => {
      const a = (j / around) * Math.PI * 2;
      return { p: [Math.cos(a) * w, y, z + Math.sin(a) * h], uv: [Math.cos(a), t], aux: [part, 0, t, -1] };
    }));
  }
  return rings([list]);
}

/** A thread through the points: a flat ribbon that narrows or thickens. */
function thread(points, width, part, side) {
  const P = [], I = [];
  points.forEach((p, i) => {
    const w = width(i / (points.length - 1));
    P.push({ p: [p[0] - w, p[1], p[2]], n: [0, 0, 1], uv: [0, i / (points.length - 1)], aux: [part, side, i / (points.length - 1), -1] }, { p: [p[0] + w, p[1], p[2]], n: [0, 0, 1], uv: [1, i / (points.length - 1)], aux: [part, side, i / (points.length - 1), -1] });
    if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  });
  return fromPoints(P, I);
}

function insect(outline, moth, level) {
  const name = moth ? `moth/${mothOutline(outline)}` : `butterfly/${outline}`, parts = [];
  const [edge, rows] = [[30, [0.3, 0.64, 1]], [12, [0.55, 1]], [6, [1]]][level];
  for (const [w, wing] of ['fore', 'hind'].entries()) {
    const layer = layerOf(`${name}/${wing}`), full = LAYERS[layer].outline, line = simplify(full, edge + (wing === 'hind' && /tailed|luna/.test(name) ? [4, 3, 2][level] : 0)), root = [0.02, w ? 0.03 : 0.09];
    for (const side of [1, -1]) parts.push(sheet(line, root, side, rows, { part: w ? PART.hind : PART.fore, layer, arch: (p, r) => 0.05 * Math.sin(Math.PI * Math.min(1, r)) * (w ? 0.8 : 1) - (w ? 0.022 : 0) }));
  }
  const fat = moth ? 1.6 : 1;
  const body = (t) => { // head, neck, thorax, waist, tapering abdomen
    const y = 0.32 - t * 0.86;
    const r = t < 0.17 ? 0.045 * Math.sqrt(Math.max(0, 1 - ((t - 0.085) / 0.088) ** 2)) + 0.004 : t < 0.42 ? 0.03 + 0.045 * Math.sin(((t - 0.15) / 0.28) * Math.PI) : 0.042 * Math.sqrt(Math.max(0, 1 - ((t - 0.52) / 0.485) ** 2)) + 0.003;
    return [r * fat, r * fat * 0.95, y, 0.012 - 0.03 * Math.max(0, t - 0.5)];
  };
  if (level === 0) {
    parts.push(lathe(15, 8, body, PART.body));
    for (const s of [1, -1]) {
      parts.push(lathe(4, 6, (t) => [0.02 * Math.sin(Math.PI * t) + 0.002, 0.022 * Math.sin(Math.PI * t) + 0.002, 0.272 - 0.04 * t, 0.022], PART.eye));
      const eye = parts.at(-1).vertices;
      for (let i = 0; i < eye.length; i += 12) eye[i] += 0.034 * s * fat;
      const feeler = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return [(0.018 + 0.16 * t + 0.07 * t * t) * s, 0.3 + 0.36 * t - 0.05 * t * t, 0.03 + 0.12 * t - 0.05 * t * t];
      });
      // butterflies carry small clubs, moths carry combs
      parts.push(thread(feeler, moth ? (t) => 0.004 + 0.034 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7 : (t) => (t > 0.8 ? 0.011 : 0.0042), PART.thread, s));
      for (const [k, y] of [0.12, 0.05, -0.02].entries()) parts.push(thread([[0.03 * s, y, -0.02], [(0.13 + 0.02 * k) * s, y + 0.07 - 0.07 * k, -0.07], [(0.17 + 0.02 * k) * s, y + 0.1 - 0.12 * k, -0.2]], (t) => 0.0052 - 0.002 * t, PART.leg, s));
    }
  } else if (level === 1) parts.push(lathe(6, 5, body, PART.body));
  else parts.push(thread([[0, 0.31, 0.07], [0, 0.08, 0.08], [0, -0.52, 0.03]], (t) => (0.022 + 0.04 * Math.sin(Math.PI * t)) * fat, PART.body, 0));
  return combine(parts);
}

/** Petals and leaves: one cupped sheet. */
function blade(kind, outline, level, curl) {
  const layer = layerOf(`${kind}/${outline}`), half = LAYERS[layer].outline, rows = [[0.25, 0.5, 0.75, 1], [0.5, 1], [1]][level], line = simplify(half, [LAYERS[layer].sharp ? 24 : 18, LAYERS[layer].sharp ? 13 : 8, LAYERS[layer].sharp ? 9 : 5][level]);
  const top = Math.max(...half.map((p) => p[1])), mid = [0, kind === 'leaf' ? 0.42 : 0.4];
  const arch = (p) => {
    const y = (p[1] + 0.34) / (top + 0.34), x = p[0];
    return kind === 'petal' ? curl * (0.42 * x * x - 0.24 * Math.sin(Math.PI * Math.min(1, y) * 0.9) + 0.2 * y ** 4) : curl * (0.3 * Math.abs(x) - 0.16 * y * y + 0.05 * Math.sin(p[1] * 7 + x * 5) * x);
  };
  return combine([1, -1].map((side) => sheet(line, mid, side, rows, { part: PART.blade, layer, arch })));
}

/** An origami crane. Every face has its own points, so folds stay sharp. */
function crane(outline, level) {
  const long = { classic: 1, tailed: 1, broad: 0.94, long: 1.18 }[outline], wide = { classic: 1, tailed: 0.85, broad: 1.3, long: 0.72 }[outline], tail = outline === 'tailed' ? 1.35 : 1;
  const points = [], index = [];
  const face = (part, side, ps, uvs, out = null) => { // `out`: a point the face must look away from
    const at = points.length, sub = (a, b) => a.map((x, i) => x - b[i]), [u, v] = [sub(ps[1], ps[0]), sub(ps[2], ps[0])], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const toward = out ? sub(ps[0], out) : [0, 0, 1], flip = n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] < 0;
    ps.forEach((p, i) => points.push({ p, uv: uvs[i], aux: [part, side, 0, -1] }));
    for (let i = 1; i < ps.length - 1; i++) index.push(at, ...(flip ? [at + i + 1, at + i] : [at + i, at + i + 1]));
  };
  for (const s of [1, -1]) {
    const x = 0.1 * s, tip = long * s, W = PART.birdWing;
    const A = [x, 0.27 * wide, 0.1], B = [x, 0.02, 0.15], C = [x, -0.27 * wide, 0.1], D = [tip * 0.97, 0.03 * wide, 0.12], E = [tip * 1.04, -0.09 * wide, 0.15], G = [tip * 0.9, -0.17 * wide, 0.11];
    face(W, s, [A, D, E, B], [[0.1, 0.27], [0.97, 0.03], [1.04, -0.09], [0.1, 0.02]]);
    face(W, s, [B, E, G, C], [[0.1, 0.02], [1.04, -0.09], [0.9, -0.17], [0.1, -0.27]]);
    const hump = [0, 0, 0.3], side = [0.17 * s, 0, 0.1], front = [0, 0.32, 0.1], rear = [0, -0.32, 0.1], keel = [0, 0, -0.1], mid = [0, 0, 0.08];
    if (level < 2) {
      face(PART.bird, s, [hump, side, front], [[0, 0.3], [0.17, 0], [0, 0.32]], mid);
      face(PART.bird, s, [hump, rear, side], [[0, 0.3], [0, -0.32], [0.17, 0]], mid);
      face(PART.bird, s, [keel, front, side], [[0, -0.1], [0, 0.32], [0.17, 0]], mid);
      face(PART.bird, s, [keel, side, rear], [[0, -0.1], [0.17, 0], [0, -0.32]], mid);
    }
    const chest = [0.055 * s, 0.24, 0.09], under = [0, 0.3, 0.02], crown = [0, 0.74, 0.46], nape = [0.03 * s, 0.68, 0.44], beak = [0, 0.96, 0.31], rump = [0.06 * s, -0.24, 0.09], below = [0, -0.3, 0.02], end = [0, -0.92 * tail, 0.42];
    face(PART.bird, s, [chest, under, crown, nape], [[0.05, 0.24], [0, 0.3], [0, 0.74], [0.03, 0.68]], [0, 0.4, 0.3]);
    face(PART.bird, s, [nape, crown, beak], [[0.03, 0.68], [0, 0.74], [0, 0.96]], [0, 0.75, 0.35]);
    face(PART.bird, s, [rump, end, below], [[0.06, -0.24], [0, -0.92], [0, -0.3]], [0, -0.5, 0.35]);
  }
  return fromPoints(points, index);
}

const FISH = { // height, tail length, fork, fins, thickness
  classic: { h: 0.29, tail: 0.34, fork: 0.5, fin: 0.12, w: 0.36 }, tailed: { h: 0.27, tail: 0.72, fork: 0.25, fin: 0.3, w: 0.42 },
  broad: { h: 0.42, tail: 0.3, fork: 0.15, fin: 0.26, w: 0.26 }, long: { h: 0.16, tail: 0.28, fork: 0.7, fin: 0.07, w: 0.55 },
};
/** A fish on its side: X is its back, Z its flank, so that a resting shoal lies on the form like a coat of scales. */
function fish(outline, level) {
  const f = FISH[outline], [rows, around] = [[13, 12], [7, 7], [4, 4]][level], parts = [];
  parts.push(lathe(rows, around, (t) => {
    const h = f.h * Math.sin(Math.PI * Math.min(1, t ** 0.62 * 0.955)) ** 0.8 + 0.012;
    return [h, h * f.w, 0.66 - t * 1.2, 0];
  }, PART.fish));
  // rings() goes round from X to Z; keep the height for patterns
  const fin = (ps) => {
    const P = ps.map(([p, r]) => ({ p: [p[0], p[1], 0], uv: p, aux: [PART.fin, 0, r, -1] })), I = [];
    for (let i = 1; i < P.length - 1; i++) I.push(0, i, i + 1);
    return fromPoints(P, I);
  };
  const y0 = -0.5, T = f.tail, H = f.h;
  parts.push(fin([[[0, y0 + 0.02], 0], [[H * 0.45, y0 - T * 0.45], 0.55], [[H * 0.95, y0 - T], 1], [[H * 0.5, y0 - T * (1 - f.fork * 0.55)], 0.95], [[0, y0 - T * (1 - f.fork)], 0.8], [[-H * 0.5, y0 - T * (1 - f.fork * 0.55)], 0.95], [[-H * 0.95, y0 - T], 1], [[-H * 0.45, y0 - T * 0.45], 0.55]]));
  if (level < 2) {
    // a sail along the back, a smaller one below, both rounded and swept towards the tail; near ones also row with a fin on the flank
    for (const [s, from, to, k] of [[1, 0.30, -0.34, 1], [-1, -0.04, -0.36, 0.8]]) parts.push(fin([[[H * 0.35 * s, (from + to) / 2], 0], ...[0, 0.18, 0.38, 0.6, 0.82, 1].map((t) => [[(H * (0.88 - 0.45 * t * t) + f.fin * k * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.7) * s, from + (to - from) * t - 0.07 * t], t === 0 || t === 1 ? 0.3 : 1]), [[H * 0.4 * s, to + 0.04], 0]]));
    if (level === 0) {
      const flank = fin([[[0, 0.27], 0], [[-0.03, 0.17], 0.6], [[-0.09, 0.08], 1], [[-0.15, 0.09], 1], [[-0.17, 0.16], 0.9], [[-0.08, 0.26], 0.3]]), v = flank.vertices;
      for (let i = 0; i < v.length; i += 12) v[i + 2] = H * f.w * 1.02 + 0.10 * Math.max(0, 0.27 - v[i + 1]);
      parts.push(flank);
    }
  }
  return combine(parts);
}

/** Meshes near to far for one choice of kind and outline. */
export function meshes(p, quality) {
  const make = { butterfly: (l) => insect(p.outline, false, l), moth: (l) => insect(p.outline, true, l), petal: (l) => blade('petal', p.outline, l, p.curl), leaf: (l) => blade('leaf', p.outline, l, p.curl), bird: (l) => crane(p.outline, l), fish: (l) => fish(p.outline, l) }[p.kind];
  return (quality === 'low' ? [1, 1, 2] : [0, 1, 2]).map(make);
}
