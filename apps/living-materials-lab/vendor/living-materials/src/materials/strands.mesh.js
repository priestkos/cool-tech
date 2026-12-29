// Meshes for strands. Every vertex only says where it belongs on a strand; the vertex shader bends the strand and puts it there.
//   pos  tube: (cos, sin, 0) of the angle around   · tip: point of the lathed tip, in tip radii
//   nor  normal in the same frame
//   uv   (hair, s)   hair: 0 for the main strand, 1.. for its companions in a tuft · s: 0 root .. 1 end
//   aux  (kind, t0, azimuth, length)   kind: 0 strand, 1 tip of a strand, 2 branch, 3 tip of a branch · t0..length: where a branch leaves, which way, how long
import { combine } from '../core/unitmesh.js';

export const TIPS = ['taper', 'round', 'ball', 'drop', 'cup', 'cap'];

/** Outline of each tip: [radius, height] in tip radii, from the strand upwards. */
const arc = (from, to, n, f) => Array.from({ length: n + 1 }, (_, i) => f(from + ((to - from) * i) / n));
const OUTLINES = {
  round: (n) => arc(0, Math.PI / 2, Math.max(1, n >> 1), (a) => [Math.cos(a), Math.sin(a)]),
  ball: (n) => arc(-1.32, Math.PI / 2, n, (a) => [Math.cos(a), Math.sin(a) + 0.85]),
  drop: (n) => arc(0, 1, n, (k) => [Math.sin(Math.PI * Math.min(1, k * 0.96 + 0.04) ** 0.72) ** 0.9 * (1 - 0.35 * k), k * 3.1]),
  cup: (n) => [[0.42, -0.5], [0.5, 0], [0.82, 0.55], [1.12, 1], [1.2, 1.16], [1.04, 1.18], [0.72, 0.8], [0.4, 0.45], [0, 0.32]].filter((_, i, a) => n > 4 || i % 2 === 0 || i === a.length - 1),
  cap: (n) => [[0.36, -0.42], [0.42, -0.1], [1.05, -0.24], [1.3, -0.06], [1.24, 0.22], [0.9, 0.52], [0.46, 0.68], [0, 0.73]].filter((_, i, a) => n > 4 || i % 2 === 0 || i === a.length - 1),
};

/** Join rows of vertices (12 numbers each) to a tube; all rows have the same number of points. */
function sew(rows, sides) {
  const vertices = new Float32Array(rows.flat(2)), indices = [];
  for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k < sides; k++) {
    const a = r * (sides + 1) + k, b = a + sides + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return { vertices, indices: new Uint32Array(indices) };
}

function tube(sides, stations, { kind = 0, hair = 0, t0 = 0, azimuth = 0, length = 1 } = {}) {
  return sew(stations.map((s) => Array.from({ length: sides + 1 }, (_, k) => {
    const a = (k / sides) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
    return [c, n, 0, c, n, 0, hair, s, kind, t0, azimuth, length];
  })), sides);
}

function lathe(sides, tip, detail, { kind = 1, hair = 0, t0 = 0, azimuth = 0, length = 1 } = {}) {
  const line = OUTLINES[tip](detail), normal = line.map((_, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], r = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(r, z) || 1;
    return i === line.length - 1 ? [0, 1] : [r / l, z / l];
  });
  return sew(line.map(([r, z], i) => Array.from({ length: sides + 1 }, (_, k) => {
    const a = (k / sides) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
    return [r * c, r * n, z, normal[i][0] * c, normal[i][0] * n, normal[i][1], hair, 1, kind, t0, azimuth, length];
  })), sides);
}

/** Where branches leave the strand, which way they go and how long they are. */
function branchPlan({ branches, layout }) {
  return Array.from({ length: branches }, (_, i) => {
    const k = (i + 0.5) / branches;
    if (layout === 'crown') return { t0: 0.985, azimuth: i * 2.39996, length: 0.82 + 0.18 * Math.sin(i * 5.3) };
    if (layout === 'fan') return { t0: 0.16 + 0.8 * k, azimuth: (i % 2) * Math.PI, length: Math.sin(Math.PI * (0.22 + 0.74 * k)) * (1 - 0.3 * k) };
    return { t0: 0.24 + 0.68 * k, azimuth: i * 2.39996, length: (1 - 0.55 * k) * (0.8 + 0.2 * Math.sin(i * 7.1)) };
  });
}

/** Three levels of detail for the current parameters. */
export function strandMeshes(p, quality) {
  const fine = quality === 'ultra' ? 1.4 : quality === 'low' ? 0.7 : 1, many = p.tuft > 1 ? 0.75 : 1, plan = p.branches ? branchPlan(p) : [];
  const levels = [
    { sides: 8, segs: 13, detail: 8, around: 18, bs: 4, bn: 4 },
    { sides: 5, segs: 8, detail: 5, around: 8, bs: 3, bn: 2 },
    { sides: 3, segs: 4, detail: 2, around: 4, bs: 3, bn: 1 },
  ];
  return levels.map((L, level) => {
    const sides = Math.max(3, Math.round(L.sides * (p.tuft > 1 && level === 0 ? 0.7 : p.thickness > 0.4 ? 1.6 : 1))), extra = Math.max(p.coils * [11, 7, 4][level], p.beads * [5, 4, 2][level]) * (quality === 'low' ? 0.7 : 1);
    const segs = Math.min(72, Math.round(Math.max(L.segs * fine * many * (p.thickness > 0.6 ? 1.8 : 1), extra))), at = Array.from({ length: segs + 1 }, (_, i) => i / segs), out = [];
    for (let hair = 0; hair < p.tuft; hair++) {
      out.push(tube(sides, at, { hair }));
      if (p.tip !== 'taper') out.push(lathe(Math.max(sides, p.tip === 'round' ? sides : p.tuft > 1 ? Math.round(L.around * 0.6) : L.around), p.tip, L.detail, { hair }));
    }
    const bs = plan.length && plan.length < 9 && level < 2 ? L.bs + 4 - level * 2 : L.bs, step = level === 2 && plan.length > 9 ? 2 : 1, line = Array.from({ length: L.bn + 1 }, (_, i) => i / L.bn);
    plan.forEach((b, i) => {
      if (i % step) return;
      out.push(tube(bs, line, { kind: 2, ...b }));
      if (p.tip !== 'taper' && p.branchTips) out.push(lathe(Math.max(3, L.around - 3), p.tip, level === 0 ? 4 : 2, { kind: 3, ...b }));
    });
    return combine(out);
  });
}
