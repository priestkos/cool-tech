// Mesh builders. A mesh is { positions, normals, uvs, indices, flow?, size?, colors?, joints?, weights?, parts?, open? }:
//   flow   one guide direction per vertex; unit tips point along it (made smooth and tangent later)
//   size   relative unit size per vertex (1 = the average); small features ask for smaller units
//   parts  meshes whose solids overlap; the volume takes the union of them
//   open   a sheet without an inside
import { mix, v3 } from '../core/math.js';

const TAU = Math.PI * 2;

/** A surface from fn(u, v) -> { p, flow? }, u and v in 0..1. Seams are duplicated vertices, so uvs stay clean. */
export function parametric(nu, nv, fn, { flip = false } = {}) {
  const W = nu + 1, n = W * (nv + 1);
  const positions = new Float32Array(n * 3), uvs = new Float32Array(n * 2), flow = new Float32Array(n * 3), indices = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * W + i, u = i / nu, v = j / nv, r = fn(u, v);
    positions.set(r.p, k * 3);
    uvs.set([u, v], k * 2);
    if (r.flow) flow.set(r.flow, k * 3);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    if (flip) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  }
  const mesh = clean({ positions, uvs, flow, indices: new Uint32Array(indices) });
  mesh.normals = smoothNormals(mesh);
  return mesh;
}

/** Drop triangles without area (poles, caps). */
export function clean(mesh) {
  const { positions: p, indices } = mesh, keep = [];
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const n = v3.cross([p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]);
    if (v3.dot(n, n) > 1e-18) keep.push(indices[i], indices[i + 1], indices[i + 2]);
  }
  mesh.indices = new Uint32Array(keep);
  return mesh;
}

/** One id per distinct position: seams and hard edges share neighbours again. */
export function weld(positions, eps = 1e-5) {
  const n = positions.length / 3, id = new Uint32Array(n), seen = new Map();
  let count = 0;
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(positions[i * 3] / eps)},${Math.round(positions[i * 3 + 1] / eps)},${Math.round(positions[i * 3 + 2] / eps)}`;
    let k = seen.get(key);
    if (k === undefined) seen.set(key, k = count++);
    id[i] = k;
  }
  return { id, count };
}

/** Angle-weighted normals across welded vertices. `crease` (radians) keeps sharper edges hard; it needs split vertices there. */
export function smoothNormals(mesh) {
  const { positions: p, indices } = mesh, w = mesh.weld || (mesh.weld = weld(p)), acc = new Float32Array(w.count * 3);
  const at = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
  for (let t = 0; t < indices.length; t += 3) {
    const id = [indices[t], indices[t + 1], indices[t + 2]], P = id.map(at);
    const n = v3.norm(v3.cross(v3.sub(P[1], P[0]), v3.sub(P[2], P[0])));
    for (let k = 0; k < 3; k++) {
      const a = v3.norm(v3.sub(P[(k + 1) % 3], P[k])), b = v3.norm(v3.sub(P[(k + 2) % 3], P[k]));
      const angle = Math.acos(Math.min(1, Math.max(-1, v3.dot(a, b)))), o = w.id[id[k]] * 3;
      acc[o] += n[0] * angle;
      acc[o + 1] += n[1] * angle;
      acc[o + 2] += n[2] * angle;
    }
  }
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length / 3; i++) {
    const o = w.id[i] * 3;
    out.set(v3.norm([acc[o], acc[o + 1], acc[o + 2]]), i * 3);
  }
  return out;
}

export function sphere({ radius = 1, squash = 1, detail = 1 } = {}) {
  const nv = Math.round(40 * detail);
  return parametric(nv * 2, nv, (u, v) => {
    const a = u * TAU, t = v * Math.PI, s = Math.sin(t);
    return { p: [Math.sin(a) * s * radius, Math.cos(t) * radius * squash, Math.cos(a) * s * radius], flow: [Math.sin(a) * Math.cos(t), -s, Math.cos(a) * Math.cos(t)] };
  }, { flip: true });
}

export function torus({ radius = 0.8, tube = 0.32, detail = 1 } = {}) {
  return parametric(Math.round(96 * detail), Math.round(36 * detail), (u, v) => {
    const a = u * TAU, b = v * TAU, c = Math.cos(b), r = radius + tube * c;
    return { p: [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * tube], flow: [-Math.sin(a), Math.cos(a), 0] };
  });
}

/** A flat band, like a jewellery ring standing upright. */
export function ring({ radius = 0.9, width = 0.34, thickness = 0.12, detail = 1 } = {}) {
  const r0 = Math.min(width, thickness) * 0.45;
  const outline = roundedRect(thickness / 2, width / 2, r0, 6);
  const m = outline.length;
  return parametric(Math.round(120 * detail), m, (u, v) => {
    const a = u * TAU, q = outline[Math.round(v * m) % m], r = radius + q[0];
    return { p: [Math.cos(a) * r, Math.sin(a) * r, q[1]], flow: [-Math.sin(a), Math.cos(a), 0] };
  });
}

function roundedRect(hx, hy, r, n) {
  const o = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * Math.PI / 2;
      o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  const side = (a, b, k) => {
    for (let i = 1; i < k; i++) o.push([mix(a[0], b[0], i / k), mix(a[1], b[1], i / k)]);
  };
  corner(hx - r, hy - r, 0);
  side([hx - r, hy], [-hx + r, hy], 3);
  corner(-hx + r, hy - r, Math.PI / 2);
  side([-hx, hy - r], [-hx, -hy + r], 5);
  corner(-hx + r, -hy + r, Math.PI);
  side([-hx + r, -hy], [hx - r, -hy], 3);
  corner(hx - r, -hy + r, Math.PI * 1.5);
  side([hx, -hy + r], [hx, hy - r], 5);
  return o;
}

export function box({ size = [1.4, 1.4, 1.4], round = 0.14, detail = 1 } = {}) {
  const s = typeof size === 'number' ? [size, size, size] : size, h = s.map((x) => x / 2), r = Math.min(round, ...h) || 1e-4;
  const n = Math.round(16 * detail), positions = [], uvs = [], flow = [], indices = [];
  const faces = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
  // the first and last four steps go round the edge in equal angles, the rest cross the flat middle
  const line = (k, half) => {
    const flat = half - r;
    if (k <= 4) return -flat - r * Math.tan(((4 - k) / 4) * Math.PI / 4);
    if (k >= n - 4) return flat + r * Math.tan(((k - n + 4) / 4) * Math.PI / 4);
    return mix(-flat, flat, (k - 4) / (n - 8));
  };
  for (const [ax, ay, az, sign] of faces) {
    const base = positions.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const q = [0, 0, 0];
      q[ax] = line(i, h[ax]);
      q[ay] = line(j, h[ay]);
      q[az] = h[az] * sign;
      // pull the point onto the rounded box: clamp to the inner box, then step out by r
      const inner = q.map((x, k) => Math.min(h[k] - r, Math.max(-h[k] + r, x))), d = v3.norm(v3.sub(q, inner));
      positions.push(...v3.add(inner, d, r));
      uvs.push(i / n, j / n);
      flow.push(0, -1, 0);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      if (sign > 0) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }
  const mesh = clean({ positions: new Float32Array(positions), uvs: new Float32Array(uvs), flow: new Float32Array(flow), indices: new Uint32Array(indices) });
  mesh.normals = smoothNormals(mesh);
  return mesh;
}

// ---- curves and tubes

/** Catmull-Rom through points, evenly spaced along the length. */
export function curve(points, count, closed = false) {
  const n = points.length, at = (i) => (closed ? points[((i % n) + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  const fine = [], steps = 24, spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) for (let k = 0; k < steps; k++) {
    const t = k / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    fine.push(a.map((_, x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t)));
  }
  fine.push(closed ? fine[0] : points[n - 1]);
  const along = [0];
  for (let i = 1; i < fine.length; i++) along.push(along[i - 1] + Math.hypot(...fine[i].map((x, k) => x - fine[i - 1][k])));
  const out = [], total = along.at(-1);
  for (let i = 0, j = 0; i <= count; i++) {
    const s = (i / count) * total;
    while (j < along.length - 2 && along[j + 1] < s) j++;
    const k = (s - along[j]) / (along[j + 1] - along[j] || 1);
    out.push(fine[j].map((x, c) => mix(x, fine[j + 1][c], k)));
  }
  return out;
}

/** A round tube along evenly spaced centre points, with frames that do not twist. `radius` is a number or fn(0..1). */
export function sweep(centre, radius, { closed = false, sides = 28 } = {}) {
  const n = centre.length - 1, T = [], N = [];
  for (let i = 0; i <= n; i++) {
    const a = centre[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = centre[closed ? (i + 1) % n : Math.min(n, i + 1)];
    T.push(v3.norm(v3.sub(b, a)));
  }
  let side = v3.norm(v3.cross(T[0], Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  for (let i = 0; i <= n; i++) {
    side = v3.norm(v3.add(side, T[i], -v3.dot(side, T[i])));
    N.push(side);
  }
  if (closed) { // spread the leftover twist over the whole loop, so that the ends meet
    const e = N[n], s = N[0], angle = Math.atan2(v3.dot(v3.cross(e, s), T[0]), v3.dot(e, s));
    for (let i = 0; i <= n; i++) {
      const a = (angle * i) / n, b = v3.cross(T[i], N[i]);
      N[i] = v3.norm(v3.add(v3.mul(N[i], Math.cos(a)), b, Math.sin(a)));
    }
  }
  const r = typeof radius === 'function' ? radius : () => radius;
  const caps = closed ? 0 : 6, rows = n + caps * 2;
  return parametric(rows, sides, (u, v) => {
    const row = Math.round(u * rows), i = Math.min(n, Math.max(0, row - caps));
    let rr = r(i / n), push = 0;
    if (!closed && row < caps) {
      const a = (row / caps) * Math.PI / 2;
      push = -Math.cos(a) * rr;
      rr *= Math.sin(a);
    } else if (!closed && row > n + caps) {
      const a = ((rows - row) / caps) * Math.PI / 2;
      push = Math.cos(a) * rr;
      rr *= Math.sin(a);
    }
    const a = v * TAU, b = v3.cross(T[i], N[i]), e = v3.add(v3.mul(N[i], Math.cos(a)), b, Math.sin(a));
    return { p: v3.add(v3.add(centre[i], T[i], push), e, rr), flow: T[i] };
  }, { flip: true });
}

export function torusKnot({ p = 2, q = 3, radius = 0.72, tube = 0.26, detail = 1 } = {}) {
  const pts = [], m = 400;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU, r = radius * (1 + 0.42 * Math.cos(q * a));
    pts.push([r * Math.cos(p * a), r * Math.sin(p * a), radius * 0.52 * Math.sin(q * a)]);
  }
  return sweep(curve(pts, Math.round(360 * detail), true), tube, { closed: true, sides: Math.round(32 * detail) });
}

export function tube({ points = [[-1, -0.4, 0], [-0.4, 0.5, 0.3], [0.4, -0.5, -0.3], [1, 0.4, 0]], radius = 0.16, taper = 0, closed = false, detail = 1 } = {}) {
  const flat = Array.isArray(radius) ? radius : null;
  const r = flat ? (u) => {
    const x = u * (flat.length - 1), i = Math.min(flat.length - 2, Math.floor(x));
    return mix(flat[i], flat[i + 1] ?? flat[i], x - i);
  } : (u) => radius * (1 - taper * u);
  return sweep(curve(points, Math.round(Math.max(60, points.length * 24) * detail), closed), r, { closed, sides: Math.round(26 * detail) });
}

/** Turned shape from a profile of [radius, height] points, bottom to top. */
export function revolve({ profile = [[0, -1], [0.55, -0.95], [0.75, -0.4], [0.35, 0.25], [0.42, 0.7], [0.6, 0.95]], detail = 1, smooth = true } = {}) {
  const line = smooth ? curve(profile, Math.round(80 * detail)) : profile;
  const closedTop = Math.abs(line.at(-1)[0]) < 1e-4, closedBottom = Math.abs(line[0][0]) < 1e-4;
  const pts = [...line.map(([r, y]) => [Math.max(0, r), y])];
  if (!closedTop) pts.push(...[0.66, 0.33, 0].map((k) => [line.at(-1)[0] * k, line.at(-1)[1]]));
  if (!closedBottom) pts.unshift(...[0, 0.33, 0.66].map((k) => [line[0][0] * k, line[0][1]]));
  const m = pts.length - 1;
  return parametric(Math.round(96 * detail), m, (u, v) => {
    const i = Math.round(v * m), [r, y] = pts[i], a = u * TAU, d = v3.sub([...pts[Math.max(0, i - 1)], 0], [...pts[Math.min(m, i + 1)], 0]);
    return { p: [Math.sin(a) * r, y, Math.cos(a) * r], flow: [Math.sin(a) * d[0], d[1], Math.cos(a) * d[0]] };
  });
}

// ---- ground

const fract = (x) => x - Math.floor(x);
const hash2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10);
  return mix(mix(hash2(i, j), hash2(i + 1, j), u), mix(hash2(i, j + 1), hash2(i + 1, j + 1), u), v) * 2 - 1;
}
const fbm2 = (x, y, n = 5) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < n; i++) {
    s += a * noise2(x, y);
    [x, y] = [x * 1.62 - y * 1.18 + 7.3, x * 1.18 + y * 1.62 + 3.1];
    a *= 0.5;
  }
  return s;
};

export const TERRAINS = {
  flat: () => 0,
  hills: (x, z) => fbm2(x * 0.32, z * 0.32, 5) * 1.1,
  dunes: (x, z) => {
    const w = x * 0.55 + z * 0.16 + fbm2(x * 0.22, z * 0.22, 3) * 1.8, f = fract(w), s = f < 0.72 ? f / 0.72 : 1 - (f - 0.72) / 0.28;
    return (s * s * (3 - 2 * s)) * 0.42 + fbm2(x * 0.12 + 5, z * 0.12, 3) * 0.7;
  },
  ridges: (x, z) => (1 - Math.abs(fbm2(x * 0.28, z * 0.28, 5)) * 2.2) * 0.8 - 0.4,
  waves: (x, z) => 0.16 * Math.sin(x * 1.1 + 0.6 * Math.sin(z * 0.7)) + 0.09 * Math.sin(z * 1.7 + x * 0.6),
};

/** A sheet facing +Y. `height` is a preset name or fn(x, z). */
export function plane({ size = [4, 4], height = 'flat', amount = 1, detail = 1, facing = 'up' } = {}) {
  const [sx, sz] = typeof size === 'number' ? [size, size] : size, fn = typeof height === 'function' ? height : TERRAINS[height];
  if (!fn) throw new Error(`living-materials: unknown terrain "${height}". One of ${Object.keys(TERRAINS).join(', ')}, or a function (x, z) => y.`);
  const n = Math.round((height === 'flat' ? 48 : 160) * detail);
  const mesh = parametric(n, n, (u, v) => {
    const x = (u - 0.5) * sx, z = (v - 0.5) * sz, y = fn(x, z) * amount;
    return facing === 'front' ? { p: [x, -z, y], flow: [0, -1, 0] } : { p: [x, y, z], flow: [0, 0, 1] };
  }, { flip: true });
  mesh.open = true;
  return mesh;
}

/** Move and scale a mesh in place. */
export function transform(mesh, { position = [0, 0, 0], rotate = null, scale = 1 }) {
  const { positions: p, normals: n, flow: f } = mesh;
  for (let i = 0; i < p.length; i += 3) {
    let a = [p[i] * scale, p[i + 1] * scale, p[i + 2] * scale];
    if (rotate) {
      a = rotate(a);
      n.set(rotate([n[i], n[i + 1], n[i + 2]]), i);
      if (f) f.set(rotate([f[i], f[i + 1], f[i + 2]]), i);
    }
    p.set(v3.add(a, position), i);
  }
  mesh.weld = null;
  return mesh;
}

/** Several meshes as one. Overlapping solids are remembered as parts, so that the volume is their union. */
export function merge(list) {
  const sum = (k) => list.reduce((s, m) => s + m[k].length, 0), verts = sum('positions') / 3;
  const out = { positions: new Float32Array(verts * 3), normals: new Float32Array(verts * 3), uvs: new Float32Array(verts * 2), flow: new Float32Array(verts * 3), indices: new Uint32Array(sum('indices')) };
  const extra = { size: [1, 1], colors: [4, 0], joints: [4, 0], weights: [4, 0] };
  for (const [k, [w, fill]] of Object.entries(extra)) if (list.some((m) => m[k])) out[k] = new (k === 'joints' ? Uint8Array : Float32Array)(verts * w).fill(fill);
  let v = 0, t = 0;
  for (const m of list) {
    out.positions.set(m.positions, v * 3);
    out.normals.set(m.normals, v * 3);
    if (m.uvs) out.uvs.set(m.uvs, v * 2);
    if (m.flow) out.flow.set(m.flow, v * 3);
    for (const [k, [w]] of Object.entries(extra)) if (m[k]) out[k].set(m[k], v * w);
    for (let i = 0; i < m.indices.length; i++) out.indices[t + i] = m.indices[i] + v;
    v += m.positions.length / 3;
    t += m.indices.length;
  }
  out.parts = list.flatMap((m) => m.parts || [m]);
  out.open = list.every((m) => m.open);
  return out;
}
