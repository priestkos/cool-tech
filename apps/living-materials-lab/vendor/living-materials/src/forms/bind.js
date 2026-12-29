// What the surface under the units and the units themselves need to know about each other: which units carry which piece of
// the surface, and how thick the form is where a unit stands.
import { ANCHOR_WORDS } from './anchors.js';
import { weld } from './geometry.js';

const W = ANCHOR_WORDS;

/** Positions in a hash grid: `each(x, y, z, ring, fn)` visits everything in the cells of one ring round a place. */
class Grid {
  constructor(points, stride, count, cell) {
    const bits = Math.ceil(Math.log2(count * 2 + 16));
    this.cell = cell;
    this.mask = (1 << bits) - 1;
    this.head = new Int32Array(this.mask + 1).fill(-1);
    this.next = new Int32Array(count);
    this.cells = new Int32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const c = [0, 1, 2].map((k) => Math.floor(points[i * stride + k] / cell)), h = this.hash(c[0], c[1], c[2]);
      this.cells.set(c, i * 3);
      this.next[i] = this.head[h];
      this.head[h] = i;
    }
  }

  hash(x, y, z) {
    return ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & this.mask;
  }

  each(px, py, pz, ring, fn) {
    const cx = Math.floor(px / this.cell), cy = Math.floor(py / this.cell), cz = Math.floor(pz / this.cell), { cells, next } = this;
    for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) for (let c = -ring; c <= ring; c++) {
      if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== ring) continue; // the inner rings have been visited
      for (let i = this.head[this.hash(cx + a, cy + b, cz + c)]; i >= 0; i = next[i]) {
        if (cells[i * 3] === cx + a && cells[i * 3 + 1] === cy + b && cells[i * 3 + 2] === cz + c) fn(i); // another cell may share the slot
      }
    }
  }
}

/**
 * For every vertex the four nearest units on the same side of the form, with weights that fade to nothing where a fifth one
 * would take over. The surface moves, grows and lights up with exactly those units, so it stays under them whatever fields do.
 * @returns {{units:Uint32Array, weights:Uint8Array}}
 */
export function bindSurface(mesh, anchors, count, spacing) {
  const { positions: p, normals: n } = mesh, total = p.length / 3, units = new Uint32Array(total * 4), weights = new Uint8Array(total * 4);
  const seams = mesh.weld || weld(p), side = new Float32Array(seams.count * 3), first = new Int32Array(seams.count).fill(-1), grid = new Grid(anchors, W, count, spacing * 1.5);
  for (let i = 0; i < total; i++) for (let c = 0; c < 3; c++) side[seams.id[i] * 3 + c] += n[i * 3 + c]; // both sides of a hard edge must move as one, or it would open
  const ids = new Int32Array(5), dist = new Float64Array(5);
  for (let v = 0; v < total; v++) {
    const s = seams.id[v];
    if (first[s] >= 0) {
      units.copyWithin(v * 4, first[s] * 4, first[s] * 4 + 4);
      weights.copyWithin(v * 4, first[s] * 4, first[s] * 4 + 4);
      continue;
    }
    first[s] = v;
    const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2], [nx, ny, nz] = side.subarray(s * 3, s * 3 + 3);
    let found = 0;
    dist.fill(Infinity);
    const offer = (i) => {
      const a = i * W, d = (anchors[a] - x) ** 2 + (anchors[a + 1] - y) ** 2 + (anchors[a + 2] - z) ** 2;
      if (d >= dist[4] || anchors[a + 4] * nx + anchors[a + 5] * ny + anchors[a + 6] * nz < 0) return;
      let k = 4;
      for (; k > 0 && dist[k - 1] > d; k--) {
        dist[k] = dist[k - 1];
        ids[k] = ids[k - 1];
      }
      dist[k] = d;
      ids[k] = i;
      found++;
    };
    for (let ring = 0; ring < 7 && (found < 5 || ring < 2 || Math.sqrt(dist[4]) > (ring - 1) * grid.cell); ring++) grid.each(x, y, z, ring, offer);
    if (!found) continue; // nothing near: this piece stays where the form is
    const many = Math.min(found, 4), edge = Math.sqrt(found > 4 ? dist[4] : dist[many - 1] * 1.7) + 1e-9, w = [0, 0, 0, 0];
    let sum = 0;
    for (let k = 0; k < many; k++) sum += w[k] = (1 - Math.sqrt(dist[k]) / edge) ** 2 + 1e-4;
    let left = 255;
    for (let k = many - 1; k >= 0; k--) {
      const share = k ? Math.round((w[k] / sum) * 255) : left;
      units[v * 4 + k] = ids[k];
      weights[v * 4 + k] = share;
      left -= share;
    }
  }
  return { units, weights };
}

/**
 * Three neighbours for every unit, spread round it. How they are shifted against each other tells a unit how the surface under it tilts,
 * so that feathers lie on a wave instead of diving into it.
 */
export function findNeighbours(anchors, count, spacing) {
  const words = new Uint32Array(anchors.buffer, anchors.byteOffset, anchors.length), grid = new Grid(anchors, W, count, spacing * 1.7);
  for (let i = 0; i < count; i++) {
    const a = i * W, list = [], [x, y, z] = anchors.subarray(a, a + 3), [nx, ny, nz] = anchors.subarray(a + 4, a + 7), [tx, ty, tz] = anchors.subarray(a + 8, a + 11), bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    for (let ring = 0; ring < 4 && (ring < 2 || list.length < 3); ring++) grid.each(x, y, z, ring, (j) => {
      const q = j * W, dx = anchors[q] - x, dy = anchors[q + 1] - y, dz = anchors[q + 2] - z;
      if (j !== i && anchors[q + 4] * nx + anchors[q + 5] * ny + anchors[q + 6] * nz > 0.3) list.push([j, Math.hypot(dx, dy, dz), Math.atan2(dx * bx + dy * by + dz * bz, dx * tx + dy * ty + dz * tz)]);
    });
    words.fill(i, a + 16, a + 19);
    if (!list.length) continue;
    const first = list.reduce((s, c) => (c[1] < s[1] ? c : s));
    words[a + 16] = first[0];
    for (const [k, turn] of [[17, 1], [18, -1]]) { // the best ones a third of a circle to either side
      let best = Infinity;
      for (const [j, d, angle] of list) {
        const off = Math.abs(Math.atan2(Math.sin(angle - first[2] - turn * 2.094), Math.cos(angle - first[2] - turn * 2.094))), score = d / spacing + off * 0.9;
        if (off < 1.2 && score < best) [best, words[a + k]] = [score, j];
      }
    }
  }
}

/** Bits of a half float; enough for lengths between 0.0001 and 60000. */
export function half(x) {
  if (!(x > 6.1e-5)) return 0;
  const e = Math.min(15, Math.floor(Math.log2(x))), m = Math.min(1023, Math.round((x / 2 ** e - 1) * 1024));
  return ((e + 15) << 10) | m;
}

/**
 * How thick the form is where each unit stands: the radius of the largest ball that fits inside and touches the surface there, evened
 * out over the neighbourhood. A crystal on the stroke of a letter may only be as long as the stroke is wide.
 * Stored beside the room of the unit, as two half floats in one word (see `space` in struct Anchor).
 */
export function measureGirth(anchors, count, most) {
  const words = new Uint32Array(anchors.buffer, anchors.byteOffset, anchors.length), n = Math.min(count, 2400), raw = new Float32Array(n), even = new Float32Array(n);
  for (let i = 0; i < n; i++) { // every prefix of the anchors is evenly spread, so a few thousand describe the form
    const a = i * W, x = anchors[a], y = anchors[a + 1], z = anchors[a + 2], nx = anchors[a + 4], ny = anchors[a + 5], nz = anchors[a + 6];
    let r = most;
    for (let q = 0; q < n * W; q += W) {
      if (anchors[q + 4] * nx + anchors[q + 5] * ny + anchors[q + 6] * nz > -0.45) continue; // only walls that face the other way: an edge does not make a block thin
      const dx = anchors[q] - x, dy = anchors[q + 1] - y, dz = anchors[q + 2] - z, down = -(dx * nx + dy * ny + dz * nz);
      if (down > 1e-6) r = Math.min(r, (dx * dx + dy * dy + dz * dz) / (2 * down));
    }
    raw[i] = r;
  }
  for (let i = 0; i < n; i++) {
    const a = i * W, reach = raw[i] * 1.2;
    let sum = 0, w = 0;
    for (let j = 0; j < n; j++) {
      const q = j * W, dx = anchors[q] - anchors[a], dy = anchors[q + 1] - anchors[a + 1], dz = anchors[q + 2] - anchors[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d >= reach && j !== i) continue;
      const k = 1 - d / (reach + 1e-9);
      sum += k / raw[j]; // the thin places count for more
      w += k;
    }
    even[i] = w / sum;
  }
  const cell = Math.sqrt((most * most * 6) / n) + 1e-6, grid = new Grid(anchors, W, n, cell);
  for (let i = 0; i < count; i++) {
    const a = i * W;
    let sum = 0, w = 0;
    for (let ring = 0; ring < 5 && (ring < 2 || !w); ring++) grid.each(anchors[a], anchors[a + 1], anchors[a + 2], ring, (j) => {
      const q = j * W, k = 1 / ((anchors[q] - anchors[a]) ** 2 + (anchors[q + 1] - anchors[a + 1]) ** 2 + (anchors[q + 2] - anchors[a + 2]) ** 2 + 1e-7);
      sum += even[j] * k * k;
      w += k * k;
    });
    words[a + 11] = (half(anchors[a + 11]) | (half(w ? sum / w : most) << 16)) >>> 0;
  }
}
