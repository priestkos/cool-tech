// Where a form has a sharp or tight edge, a unit that sits next to it may want to know: wings fold round it instead of reaching over.
// Kept in one word of the anchor (`crease`): direction in the lower half, distance in the upper one (0 = no edge near, see CREASE_FAR).
import { ANCHOR_WORDS } from './anchors.js';

/** Distances are stored as a share of this part of the form's bounding radius. */
export const CREASE_FAR = 0.2;

/** @param {Float32Array} anchors @param {number} count @param {number} spacing @param {number} radius bounding radius of the form */
export function findCreases(anchors, count, spacing, radius) {
  const W = ANCHOR_WORDS, words = new Uint32Array(anchors.buffer, anchors.byteOffset, anchors.length), reach = Math.min(spacing * 2.6, radius * CREASE_FAR), bits = Math.ceil(Math.log2(count * 2 + 16)), mask = (1 << bits) - 1, head = new Int32Array(mask + 1).fill(-1), next = new Int32Array(count);
  const hash = (x, y, z) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & mask, cell = (v) => Math.floor(v / reach);
  for (let i = 0; i < count; i++) {
    const h = hash(cell(anchors[i * W]), cell(anchors[i * W + 1]), cell(anchors[i * W + 2]));
    next[i] = head[h];
    head[h] = i;
  }
  for (let i = 0; i < count; i++) {
    const o = i * W, [px, py, pz, , nx, ny, nz, , tx, ty, tz] = anchors.subarray(o, o + 11), bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    let best = Infinity, angle = 0, far = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      for (let j = head[hash(cell(px) + a, cell(py) + b, cell(pz) + c)]; j >= 0; j = next[j]) {
        if (j === i) continue;
        const q = j * W, dx = anchors[q] - px, dy = anchors[q + 1] - py, dz = anchors[q + 2] - pz, l = Math.hypot(dx, dy, dz);
        if (l > reach) continue;
        const mx = anchors[q + 4], my = anchors[q + 5], mz = anchors[q + 6], turn = mx * nx + my * ny + mz * nz, below = dx * nx + dy * ny + dz * nz;
        if (turn > 0.72 || turn < -0.6 || below > -0.04 * spacing) continue; // level ground, another sheet behind this one, or a valley
        const ex = mx - nx * turn, ey = my - ny * turn, ez = mz - nz * turn, el = Math.hypot(ex, ey, ez), d = Math.max(0, ((dx * mx + dy * my + dz * mz) * el) / (ex * mx + ey * my + ez * mz)); // where the two planes meet
        const side = Math.sqrt(Math.max(0, l * l - (l * Math.abs((dx * ex + dy * ey + dz * ez) / (l * el))) ** 2)), score = d + 0.35 * side + 0.25 * spacing * Math.max(0, turn);
        if (score < best) {
          best = score;
          far = d;
          angle = Math.atan2((ex * tx + ey * ty + ez * tz) / el, (ex * bx + ey * by + ez * bz) / el); // 0 = sideways (X), a quarter turn = the tip (Y)
        }
      }
    }
    if (best === Infinity) continue;
    words[o + 19] = (Math.round(((angle / (Math.PI * 2) + 1) % 1) * 65535) | ((1 + Math.round(Math.min(1, far / (radius * CREASE_FAR)) * 65534)) << 16)) >>> 0;
  }
}
