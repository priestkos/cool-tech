// Small meshes for units. A vertex is 12 floats: position 3, normal 3, uv 2, aux 4 (aux is the material's own).
// Unit space: Z out of the surface, Y towards the tip, X sideways; 1 = the distance between neighbours.
import { VERTEX_FLOATS } from './program.js';

/**
 * A mesh from rings of points: rings[i] is a list of { p:[x,y,z], uv:[u,v], aux:[..4] }; neighbouring rings are joined.
 * A ring with one point is a cap. Normals are smooth inside a ring group; start a new group (nested array) for a hard edge.
 */
export function rings(groups, { closed = true } = {}) {
  const list = Array.isArray(groups[0]?.[0]) ? groups : [groups];
  return combine(list.map((rows) => {
    const points = rows.flat(), start = [], index = [];
    let at = 0;
    for (const r of rows) {
      start.push(at);
      at += r.length;
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i], b = rows[i + 1], n = Math.max(a.length, b.length), A = (k) => start[i] + (a.length === 1 ? 0 : k % a.length), B = (k) => start[i + 1] + (b.length === 1 ? 0 : k % b.length);
      for (let k = 0; k < (closed ? n : n - 1); k++) {
        if (a.length > 1) index.push(A(k), A(k + 1), B(k));
        if (b.length > 1) index.push(A(k + 1), B(k + 1), B(k));
      }
    }
    return fromPoints(points, index);
  }));
}

/** Points and triangles to a packed mesh; normals are area-weighted unless points carry their own (n). */
export function fromPoints(points, indices) {
  const normals = points.map(() => [0, 0, 0]);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => points[indices[i + k]].p), u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let k = 0; k < 3; k++) n.forEach((x, c2) => { normals[indices[i + k]][c2] += x; });
  }
  const vertices = new Float32Array(points.length * VERTEX_FLOATS);
  points.forEach((q, i) => {
    const n = q.n || normals[i], l = Math.hypot(...n) || 1;
    vertices.set([...q.p, n[0] / l, n[1] / l, n[2] / l, ...(q.uv || [0, 0]), ...(q.aux || [0, 0, 0, 0])], i * VERTEX_FLOATS);
  });
  return { vertices, indices: new Uint32Array(indices) };
}

/** Several packed meshes as one. */
export function combine(meshes) {
  const vertices = new Float32Array(meshes.reduce((s, m) => s + m.vertices.length, 0)), indices = new Uint32Array(meshes.reduce((s, m) => s + m.indices.length, 0));
  let v = 0, i = 0;
  for (const m of meshes) {
    vertices.set(m.vertices, v);
    indices.set(m.indices.map((k) => k + v / VERTEX_FLOATS), i);
    v += m.vertices.length;
    i += m.indices.length;
  }
  return { vertices, indices };
}
