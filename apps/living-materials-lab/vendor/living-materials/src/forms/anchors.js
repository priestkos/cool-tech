// From a mesh to anchors: evenly spread places for units, in an order where every prefix is itself evenly spread.
// That order is what makes levels of detail, adaptive quality and unit-by-unit morphs work without rebuilding anything.
import { rng, v3 } from '../core/math.js';
import { weld } from './geometry.js';

/** Bytes of one anchor on the GPU; must match `struct Anchor` in core/wgsl/units.js. */
export const ANCHOR_WORDS = 20;

/**
 * Turn rough guide directions into unit tangents that flow along the form.
 * Where a guide points straight out of the surface it says nothing, so neighbours decide.
 */
export function flowTangents(mesh, rounds = 24) {
  const { positions: p, normals: n, flow, indices } = mesh, w = mesh.weld || (mesh.weld = weld(p)), count = w.count;
  const N = new Float32Array(count * 3), T = new Float32Array(count * 3), trust = new Float32Array(count);
  for (let i = 0; i < p.length / 3; i++) for (let c = 0; c < 3; c++) N[w.id[i] * 3 + c] += n[i * 3 + c];
  for (let i = 0; i < count; i++) N.set(v3.norm([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]), i * 3);
  for (let i = 0; i < p.length / 3; i++) {
    const o = w.id[i] * 3, m = [N[o], N[o + 1], N[o + 2]], f = v3.norm([flow[i * 3], flow[i * 3 + 1], flow[i * 3 + 2]]), t = v3.add(f, m, -v3.dot(f, m));
    T[o] += t[0];
    T[o + 1] += t[1];
    T[o + 2] += t[2];
  }
  for (let i = 0; i < count; i++) trust[i] = Math.min(1, Math.hypot(T[i * 3], T[i * 3 + 1], T[i * 3 + 2])) ** 2;
  const home = T.slice(), next = new Float32Array(count * 3);
  const corner = new Uint32Array(indices.length); // plain numbers from here on: this loop runs a hundred million times for a long word
  for (let i = 0; i < corner.length; i++) corner[i] = w.id[indices[i]] * 3;
  const pass = (a, b) => {
    next[a] += T[b];
    next[a + 1] += T[b + 1];
    next[a + 2] += T[b + 2];
    next[b] += T[a];
    next[b + 1] += T[a + 1];
    next[b + 2] += T[a + 2];
  };
  for (let r = 0; r < rounds; r++) {
    next.fill(0);
    for (let t = 0; t < corner.length; t += 3) {
      pass(corner[t], corner[t + 1]);
      pass(corner[t + 1], corner[t + 2]);
      pass(corner[t + 2], corner[t]);
    }
    for (let o = 0; o < count * 3; o += 3) {
      const k = 0.25 + 3 * trust[o / 3], nx = N[o], ny = N[o + 1], nz = N[o + 2];
      let x = next[o], y = next[o + 1], z = next[o + 2], l = Math.sqrt(x * x + y * y + z * z) || 1;
      x = x / l + home[o] * k;
      y = y / l + home[o + 1] * k;
      z = z / l + home[o + 2] * k;
      const d = -(x * nx + y * ny + z * nz);
      x += nx * d;
      y += ny * d;
      z += nz * d;
      l = Math.sqrt(x * x + y * y + z * z) || 1;
      T[o] = x / l;
      T[o + 1] = y / l;
      T[o + 2] = z / l;
    }
  }
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length / 3; i++) {
    const o = w.id[i] * 3, m = [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]];
    let t = [T[o], T[o + 1], T[o + 2]];
    t = v3.add(t, m, -v3.dot(t, m));
    if (v3.len(t) < 1e-3) t = v3.cross(m, Math.abs(m[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    out.set(v3.norm(t), i * 3);
  }
  return out;
}

/** Total area and the share each triangle gets, corrected for vertices that ask for smaller units. */
function areas(mesh) {
  const { positions: p, indices, size } = mesh, n = indices.length / 3, sum = new Float64Array(n);
  let area = 0, total = 0;
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [indices[t * 3] * 3, indices[t * 3 + 1] * 3, indices[t * 3 + 2] * 3];
    const x = v3.cross([p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]), s = v3.len(x) / 2;
    const q = size ? (size[a / 3] + size[b / 3] + size[c / 3]) / 3 : 1;
    area += s;
    total += s / (q * q);
    sum[t] = total;
  }
  return { area, total, sum };
}

/**
 * Spread `count` anchors over a mesh: Poisson-disk rounds with a shrinking radius over a low-discrepancy candidate set.
 * Opposite sides of thin parts do not push each other away. Same input, same anchors, always.
 */
export function sampleAnchors(mesh, count, { image = null, threshold = 0.5 } = {}) {
  const { positions: p, normals: n, uvs, indices, size, colors, joints, weights } = mesh, tangents = mesh.tangents || (mesh.tangents = flowTangents(mesh));
  const { area, total, sum } = areas(mesh), tris = sum.length, M = Math.max(400, Math.ceil(count * (image ? 10 : 8)));
  const P = new Float32Array(M * 3), N = new Float32Array(M * 3), R = new Float32Array(M), T = new Uint32Array(M), B = new Float32Array(M * 2);
  const random = rng(7919);
  let m = 0;
  for (let k = 0; k < M; k++) {
    // plain random numbers: evenly spaced sequences line up with the rows of a grid mesh and leave a lattice of holes
    const a = random(), b = random(), c = random(), want = a * total;
    let lo = 0, hi = tris - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sum[mid] < want) lo = mid + 1;
      else hi = mid;
    }
    const s = Math.sqrt(b), u = 1 - s, v = c * s, w = 1 - u - v, [i, j, l] = [indices[lo * 3], indices[lo * 3 + 1], indices[lo * 3 + 2]];
    if (image) {
      const x = uvs[i * 2] * u + uvs[j * 2] * v + uvs[l * 2] * w, y = uvs[i * 2 + 1] * u + uvs[j * 2 + 1] * v + uvs[l * 2 + 1] * w;
      if (texel(image, x, y)[3] < threshold) continue;
    }
    for (let x = 0; x < 3; x++) {
      P[m * 3 + x] = p[i * 3 + x] * u + p[j * 3 + x] * v + p[l * 3 + x] * w;
      N[m * 3 + x] = n[i * 3 + x] * u + n[j * 3 + x] * v + n[l * 3 + x] * w;
    }
    R[m] = size ? size[i] * u + size[j] * v + size[l] * w : 1;
    T[m] = lo;
    B[m * 2] = u;
    B[m * 2 + 1] = v;
    m++;
  }
  const covered = area * (m / M), picked = spread(P, N, R, m, count, Math.sqrt((0.70 * total * (m / M)) / count));
  return { ...pack(mesh, picked, { P, R, T, B }, tangents, image), area: covered, spacing: Math.sqrt(covered / picked.length) };

  function pack(mesh_, order, c, tan, img) {
    const f = new Float32Array(order.length * ANCHOR_WORDS), u32 = new Uint32Array(f.buffer);
    for (let q = 0; q < order.length; q++) {
      const k = order[q], t = c.T[k] * 3, u = c.B[k * 2], v = c.B[k * 2 + 1], w = 1 - u - v, [i, j, l] = [indices[t], indices[t + 1], indices[t + 2]], o = q * ANCHOR_WORDS;
      const blend = (a, width, x) => a[i * width + x] * u + a[j * width + x] * v + a[l * width + x] * w;
      const nn = v3.norm([blend(n, 3, 0), blend(n, 3, 1), blend(n, 3, 2)]);
      let tt = [blend(tan, 3, 0), blend(tan, 3, 1), blend(tan, 3, 2)];
      tt = v3.norm(v3.add(tt, nn, -v3.dot(tt, nn)));
      f.set([c.P[k * 3], c.P[k * 3 + 1], c.P[k * 3 + 2], c.R[k]], o);
      f.set(nn, o + 4);
      f.set(tt, o + 8);
      f[o + 12] = blend(uvs, 2, 0);
      f[o + 13] = blend(uvs, 2, 1);
      let rgba = null;
      if (img) rgba = texel(img, f[o + 12], f[o + 13]);
      else if (colors) rgba = [blend(colors, 4, 0), blend(colors, 4, 1), blend(colors, 4, 2), blend(colors, 4, 3)];
      if (rgba) u32[o + 7] = rgba.reduce((s, x, b) => (s | (Math.round(Math.min(1, Math.max(0, b < 3 ? Math.sqrt(x) : x)) * 255) << (b * 8))) >>> 0, 0);
      if (joints) {
        // the four strongest bones of the three corners: units must move exactly like the surface between them
        const share = new Map();
        for (const [vert, k2] of [[i, u], [j, v], [l, w]]) for (let s = 0; s < 4; s++) {
          const x = weights[vert * 4 + s] * k2;
          if (x > 0) share.set(joints[vert * 4 + s], (share.get(joints[vert * 4 + s]) || 0) + x);
        }
        const best = [...share].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), sumW = best.reduce((s, b) => s + b[1], 0) || 1;
        let left = 255;
        u32[o + 14] = u32[o + 15] = 0;
        for (let s = best.length - 1; s >= 0; s--) {
          const part = s ? Math.round((best[s][1] / sumW) * 255) : left;
          left -= part;
          u32[o + 14] |= best[s][0] << (8 * s);
          u32[o + 15] = (u32[o + 15] | (part << (8 * s))) >>> 0;
        }
      } else {
        u32[o + 14] = 0;
        u32[o + 15] = 255;
      }
    }
    return { anchors: f, count: order.length };
  }
}

/** Picture sample in linear light, alpha as is. */
function texel(image, u, v) {
  const x = Math.min(image.w - 1, Math.max(0, Math.floor(u * image.w))), y = Math.min(image.h - 1, Math.max(0, Math.floor(v * image.h))), o = (y * image.w + x) * 4, d = image.data;
  const l = (a) => (a / 255) ** 2.2;
  return [l(d[o]), l(d[o + 1]), l(d[o + 2]), d[o + 3] / 255];
}

/** The Poisson rounds. Returns candidate indices in progressive order. */
function spread(P, N, R, m, count, r1) {
  const want = Math.min(count, m), taken = new Uint8Array(m), blocked = new Float32Array(m).fill(1e9), out = new Uint32Array(want);
  const bits = Math.ceil(Math.log2(want * 2 + 16)), mask = (1 << bits) - 1, head = new Int32Array(mask + 1), next = new Int32Array(want);
  let got = 0, r = r1 * Math.sqrt(want / Math.min(want, 24)), largest = 1;
  for (let i = 0; i < m; i++) largest = Math.max(largest, R[i]);
  const hash = (x, y, z) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & mask;
  while (got < want) {
    const last = r < r1 * 0.32, cell = r * largest;
    head.fill(-1);
    const put = (slot) => {
      const k = out[slot] * 3, h = hash(Math.floor(P[k] / cell), Math.floor(P[k + 1] / cell), Math.floor(P[k + 2] / cell));
      next[slot] = head[h];
      head[h] = slot;
    };
    for (let s = 0; s < got; s++) put(s);
    for (let i = 0; i < m && got < want; i++) {
      if (taken[i] || (!last && blocked[i] < r * r * R[i] * R[i])) continue;
      const k = i * 3, x = P[k], y = P[k + 1], z = P[k + 2], cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      let free = true;
      if (!last) search: for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        for (let s = head[hash(cx + a, cy + b, cz + c)]; s >= 0; s = next[s]) {
          const q = out[s] * 3, dx = P[q] - x, dy = P[q + 1] - y, dz = P[q + 2] - z, d2 = dx * dx + dy * dy + dz * dz, rr = r * 0.5 * (R[i] + R[out[s]]);
          if (d2 < rr * rr && N[q] * N[k] + N[q + 1] * N[k + 1] + N[q + 2] * N[k + 2] > -0.2) {
            blocked[i] = d2 * 0.8;
            free = false;
            break search;
          }
        }
      }
      if (!free) continue;
      taken[i] = 1;
      out[got] = i;
      put(got++);
    }
    r *= r < r1 * 1.3 ? 0.9 : 0.8;
  }
  return out;
}

/**
 * Pair the units of A with the places of B so that paths stay short and do not cross: both clouds are split at their
 * medians along the same axes, then neighbours trade places while that shortens the way. Works per prefix block, so the
 * progressive order survives. Returns, for each unit of A, the index of its place in B.
 */
export function matchAnchors(A, B, count, rounds = 6) {
  const W = ANCHOR_WORDS, out = new Uint32Array(count);
  const norm = (X) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) {
      lo[c] = Math.min(lo[c], X[i * W + c]);
      hi[c] = Math.max(hi[c], X[i * W + c]);
    }
    const s = 1 / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 1e-6), Q = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) Q[i * 3 + c] = (X[i * W + c] - (lo[c] + hi[c]) / 2) * s + X[i * W + 4 + c] * 0.03;
    return Q;
  };
  const a = norm(A), b = norm(B);
  const cost = (i, j) => (a[i * 3] - b[j * 3]) ** 2 + (a[i * 3 + 1] - b[j * 3 + 1]) ** 2 + (a[i * 3 + 2] - b[j * 3 + 2]) ** 2;
  const edges = [0];
  for (let e = Math.max(256, count >> 5); e < count; e *= 2) edges.push(Math.min(count, Math.round(e)));
  edges.push(count);
  for (let s = 0; s < edges.length - 1; s++) {
    const from = edges[s], n = edges[s + 1] - from;
    if (n <= 0) continue;
    const ia = Uint32Array.from({ length: n }, (_, i) => from + i), ib = ia.slice();
    const split = (lo, hi) => {
      if (hi - lo < 2) return;
      let axis = 0, best = -1;
      for (let c = 0; c < 3; c++) {
        let p = 1e9, q = -1e9, u = 1e9, v = -1e9;
        for (let i = lo; i < hi; i++) {
          const x = a[ia[i] * 3 + c], y = b[ib[i] * 3 + c];
          p = Math.min(p, x);
          q = Math.max(q, x);
          u = Math.min(u, y);
          v = Math.max(v, y);
        }
        const w = (q - p) + (v - u);
        if (w > best) [best, axis] = [w, c];
      }
      const mid = (lo + hi) >> 1;
      select(ia, a, axis, lo, hi - 1, mid);
      select(ib, b, axis, lo, hi - 1, mid);
      split(lo, mid);
      split(mid, hi);
    };
    split(0, n);
    // neighbours in this order are neighbours in space: try trades at growing strides
    for (let r = 0; r < rounds; r++) for (const stride of [1, 2, 3, 5, 8, 13, 21, 34, 55, 89]) for (let i = 0; i + stride < n; i++) {
      const j = i + stride;
      if (cost(ia[i], ib[j]) + cost(ia[j], ib[i]) < cost(ia[i], ib[i]) + cost(ia[j], ib[j]) - 1e-9) {
        const t = ib[i];
        ib[i] = ib[j];
        ib[j] = t;
      }
    }
    for (let i = 0; i < n; i++) out[ia[i]] = ib[i];
  }
  return out;
}

/** Quickselect on an index list by one coordinate; ties break by index so the result is always the same. */
function select(ids, X, axis, lo, hi, k) {
  const less = (i, j) => {
    const d = X[i * 3 + axis] - X[j * 3 + axis];
    return d < 0 || (d === 0 && i < j);
  };
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    let p = ids[mid];
    if (less(ids[hi], ids[lo])) [ids[lo], ids[hi]] = [ids[hi], ids[lo]];
    if (less(p, ids[lo])) p = ids[lo];
    else if (less(ids[hi], p)) p = ids[hi];
    let i = lo, j = hi;
    while (i <= j) {
      while (less(ids[i], p)) i++;
      while (less(p, ids[j])) j--;
      if (i <= j) {
        const t = ids[i];
        ids[i++] = ids[j];
        ids[j--] = t;
      }
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else return;
  }
}

export function reorder(anchors, order) {
  const out = new Float32Array(order.length * ANCHOR_WORDS), a = new Uint32Array(anchors.buffer, anchors.byteOffset, anchors.length), b = new Uint32Array(out.buffer);
  for (let i = 0; i < order.length; i++) for (let w = 0; w < ANCHOR_WORDS; w++) b[i * ANCHOR_WORDS + w] = a[order[i] * ANCHOR_WORDS + w];
  return out;
}
