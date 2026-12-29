// Jewellery out of a few ordinary objects: places for stones, and the metal that holds them. Everything returned is a list of plain
// specs for stage.add(), so a ring can be saved, changed and exported like anything else.
import { getCut } from './gem-cuts.js';

const TAU = Math.PI * 2;

/** The girdle of a cut, \`grow\` wider on all sides, as equally spaced points: [{ p: [x, z], out: [x, z] }]. */
export function outline(cut, { size = 1, grow = 0, count = 48, phase = 0 } = {}) {
  const sides = getCut(cut).planes.filter((p) => Math.abs(p[2]) < 0.02), n = 720, dense = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), r = Math.min(...sides.map((p) => (p[3] * size + grow) / Math.max(1e-6, p[0] * c + p[1] * s)));
    dense.push([c * r, s * r]);
  }
  const way = [0];
  for (let i = 1; i <= n; i++) way.push(way[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const at = (d) => {
    const w = ((d % way[n]) + way[n]) % way[n], i = Math.max(1, way.findIndex((x) => x >= w)), k = (w - way[i - 1]) / Math.max(1e-9, way[i] - way[i - 1]);
    return [0, 1].map((c) => dense[i - 1][c] + (dense[i][c] - dense[i - 1][c]) * k);
  };
  return Array.from({ length: count }, (_, i) => {
    const d = ((i + phase) / count) * way[n], p = at(d), a = at(d - 0.02), b = at(d + 0.02), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { p, out: [(b[1] - a[1]) / l, (a[0] - b[0]) / l], length: way[n] };
  });
}

/** Places around a stone that lies face up at \`at\`; the row follows the outline of its cut. */
export function halo({ cut = 'brilliant', around = 1, count = 24, gap = 0.1, at = [0, 0, 0], size = null, tilt = 0.25, phase = 0 } = {}) {
  const row = outline(cut, { size: around, grow: gap, count, phase });
  return row.map(({ p, out, length }) => ({ at: [at[0] + p[0], at[1], at[2] - p[1]], normal: [out[0] * Math.sin(tilt), Math.cos(tilt), -out[1] * Math.sin(tilt)], up: [out[1], 0, out[0]], size: size ?? (length / count) * 0.94 }));
}

/** Places along the upper part of a finger ring that stands upright; its axis is z. */
export function shank({ count = 9, radius = 1, at = [0, -1, 0], size = 0.16, from = 0.32, to = 1.25 } = {}) {
  const out = [];
  for (const side of [1, -1]) for (let i = 0; i < count; i++) {
    const a = side * (from + ((to - from) * i) / Math.max(1, count - 1)), s = Math.sin(a), c = Math.cos(a);
    out.push({ at: [at[0] + s * radius, at[1] + c * radius, at[2]], normal: [s, c, 0], up: [c, -s, 0], size: size * (1 - (0.2 * i) / count) });
  }
  return out;
}

/** A skin through copies of an outline: profile = [[grow, height], ...] from the inside bottom to the inside top. */
function loft(cut, size, profile, n = 120) {
  const positions = [], indices = [];
  for (const [grow, y] of profile) for (const { p } of outline(cut, { size, grow, count: n })) positions.push(+p[0].toFixed(4), +y.toFixed(4), +(-p[1]).toFixed(4));
  for (let r = 0; r + 1 < profile.length; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n;
    indices.push(a, b, c, b, d, c);
  }
  return { type: 'mesh', positions, indices };
}

/**
 * A ring: one centre stone, two haloes and a pavé band, \`stones\` small stones in all, in metal. It stands on y = -2.3.
 * @param {{cut?:string, center?:object|string, accent?:object|string, metal?:string, stones?:number, position?:number[], name?:string}} [o]
 *   center, accent: a gem preset name or gem parameters
 */
export function gemRing({ cut = 'cushion', center = 'diamond', accent = 'diamond', metal = '#ffc36b', stones = 60, position = [0, 0, 0], name = 'ring' } = {}) {
  const gem = (x) => (typeof x === 'string' ? { preset: x } : x), S = 1.16, R = 1.08, hub = -0.2 - R;
  const band = Math.max(1, Math.round(stones * 0.15)), upper = Math.max(8, Math.round((stones - band * 2) * 0.48)), lower = Math.max(8, stones - band * 2 - upper);
  const plain = { type: 'gem', turn: 0, lean: 0, variation: 0, raise: 0 }, held = { bed: false, metal };
  const points = [...halo({ cut, around: S, count: upper, gap: 0.105, at: [0, 0.015, 0], tilt: 0.22 }), ...halo({ cut, around: S, count: lower, gap: 0.216, at: [0, -0.112, 0], tilt: 1.12, phase: 0.5 }), ...shank({ count: band, radius: R + 0.075, at: [0, hub, 0], size: 0.165, from: 0.8, to: 1.75 })];
  const head = [[-0.42, -0.4], [-0.2, -0.37], [0.02, -0.29], [0.15, -0.2], [0.178, -0.19], [0.206, -0.15], [0.214, -0.1], [0.208, -0.05], [0.19, -0.02], [0.165, 0.004], [0.1, 0.012], [0.04, 0.016], [0.0, 0.004], [-0.02, -0.06], [-0.12, -0.2], [-0.42, -0.34]];
  const n = 72, hoop = Array.from({ length: n }, (_, i) => [+(Math.sin((i / n) * TAU) * R).toFixed(4), +(Math.cos((i / n) * TAU) * R + hub).toFixed(4), 0]);
  const solid = (part, form) => ({ name: `${name} ${part}`, form, material: { type: 'solid', color: metal, metal: 1, roughness: 0.2 }, position: [...position] });
  return [
    solid('head', loft(cut, S, head)), solid('band', { type: 'tube', points: hoop, radius: 0.082, closed: true }),
    { name: `${name} centre stone`, form: { type: 'points', points: [{ at: [0, 0.14, 0], normal: [0, 1, 0], up: [0, 0, -1], size: S }] }, material: { ...plain, ...gem(center), ...held, cut, turn: 0, setting: 'prongs' }, position: [...position] },
    { name: `${name} small stones`, form: { type: 'points', points }, material: { ...plain, ...gem(accent), ...held, cut: 'brilliant', turn: 0, setting: 'beads' }, position: [...position] },
  ];
}
