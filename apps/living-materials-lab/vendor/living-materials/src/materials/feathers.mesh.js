// Meshes for feathers. A vane is made of locks: bundles of barbs that leave the shaft one above the other and end in points,
// so the serrated edge and the splits are real geometry. As with strands a vertex only says where it belongs; the vertex shader builds the feather.
//   pos  (x, s, k)     x: 0 at the shaft .. 1 at the edge along a barb, negative on the left · s: station on the shaft · k: -1..1 across the lock
//   nor  (lock, side, 0)   lock: random number of the lock
//   uv   (half width of a lock in stations, 0)
//   aux  (kind, ...)       kind: 0 vane, 1 shaft (then x is across, k is the ridge height)
import { rng } from '../core/math.js';

function vane(locks, steps, random) {
  const rows = [], indices = [], half = 0.5 / locks;
  let at = 0;
  for (const side of [-1, 1]) for (let i = 0; i < locks; i++) {
    const s = (i + 0.5) / locks, r = random();
    for (let j = 0; j <= steps; j++) {
      const x = j / steps;
      for (const k of [-1, 1]) rows.push([side * x, s, k, r, side, 0, half, 0, 0, 0, 0, 0]);
    }
    for (let j = 0; j < steps; j++) {
      const a = at + j * 2;
      if (side > 0) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      else indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    at += (steps + 1) * 2;
  }
  return { rows, indices };
}

function shaft(steps) {
  const rows = [], indices = [];
  for (let i = 0; i <= steps; i++) for (const [x, k] of [[-1, 0], [0, 1], [1, 0]]) rows.push([x, i / steps, k, 0.5, 0, 0, 0, 0, 1, 0, 0, 0]);
  for (let i = 0; i < steps; i++) for (let c = 0; c < 2; c++) {
    const a = i * 3 + c;
    indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
  }
  return { rows, indices };
}

/** Three levels of detail. Fluffy feathers get more and thinner locks. */
export function featherMeshes(p, quality) {
  const fine = quality === 'ultra' ? 1.4 : quality === 'low' ? 0.75 : 1, soft = 1 + 1.7 * p.fluff;
  return [[14, 4, 6], [7, 2, 2], [3, 1, 0]].map(([locks, steps, stem], level) => {
    const parts = [vane(Math.round(locks * (level < 2 ? fine * soft : soft)), steps, rng(level * 7 + 3))];
    if (stem) parts.push(shaft(stem));
    const vertices = new Float32Array(parts.flatMap((m) => m.rows.flat())), indices = [];
    let base = 0;
    for (const m of parts) {
      for (const i of m.indices) indices.push(i + base);
      base += m.rows.length;
    }
    return { vertices, indices: new Uint32Array(indices) };
  });
}
