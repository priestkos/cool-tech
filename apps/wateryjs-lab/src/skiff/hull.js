// Analytic planing-skiff hull form in boat coordinates (metres):
// s along the boat (−length/2 at the transom, +length/2 at the stem),
// x to starboard, y up with 0 at the design waterline. In a Three.js
// object the bow points along −Z, so z_local = −s.
// One description feeds buoyancy sampling, the dry-interior mask, the
// shadow footprint and the demo's mesh, so they cannot drift apart.

const clamp01 = v => Math.min(1, Math.max(0, v))

export function createHullForm({ length = 4.3, beam = 1.66, depth = 0.6, draft = 0.15, deadrise = 0.1,
  bowRise = 0.2, transom = 0.86, widest = 0.42, entry = 2.1, fullness = 0.62, forefoot = 0.6,
  stations = 8, lanes = 4 } = {}) {
  if (![length, beam, depth, draft].every(v => v > 0) || draft >= depth) throw new RangeError('Invalid hull')
  const half = length / 2
  const t = s => (s + half) / length
  /** Half-breadth at the sheer. */
  function breadth(s) {
    const u = t(s)
    if (u < 0 || u > 1) return 0
    if (u <= widest) { const v = (widest - u) / widest; return beam / 2 * (1 - (1 - transom) * v * v) }
    const v = (u - widest) / (1 - widest)
    return beam / 2 * Math.pow(Math.max(0, 1 - Math.pow(v, entry)), fullness)
  }
  function sheer(s) { return depth - draft + bowRise * Math.pow(clamp01(t(s)), 2.4) }
  function keel(s) {
    const v = Math.max(0, (clamp01(t(s)) - forefoot) / (1 - forefoot))
    return -draft + (sheer(half) - 0.05 + draft) * Math.pow(v, 2.2)
  }
  function chine(s) {
    const k = keel(s)
    return { x: 0.8 * breadth(s), y: Math.min(k + deadrise, sheer(s) - 0.06) }
  }
  /** Height of the outer skin at lateral offset x (|x| ≤ breadth). */
  function bottom(s, x) {
    const b = breadth(s), c = chine(s), k = keel(s), a = Math.abs(x)
    if (a <= c.x) return k + (c.y - k) * (c.x > 0 ? a / c.x : 0)
    return c.y + (sheer(s) - c.y) * Math.min(1, (a - c.x) / Math.max(1e-6, b - c.x))
  }
  /** Half-width of the outer skin at height y. */
  function halfWidthAt(s, y) {
    const b = breadth(s), c = chine(s), k = keel(s), h = sheer(s)
    if (b <= 0 || y <= k || y > h) return 0
    if (y <= c.y) return c.x * (y - k) / Math.max(1e-6, c.y - k)
    return c.x + (b - c.x) * (y - c.y) / Math.max(1e-6, h - c.y)
  }
  // Buoyancy lanes: plan cells with their skin height and column limit.
  const points = []
  const ds = length / stations
  for (let i = 0; i < stations; i++) {
    const s = -half + (i + 0.5) * ds
    const b = breadth(s)
    for (let j = 0; j < lanes; j++) {
      const x = (j + 0.5) / lanes * b
      for (const side of [-1, 1]) {
        const y = bottom(s, x)
        points.push({ s, x: side * x, y, area: ds * b / lanes, top: sheer(s) - y })
      }
    }
  }
  let volume = 0, moment = 0
  for (const p of points) { const d = Math.max(0, -p.y); volume += d * p.area; moment += d * p.area * p.s }
  const centre = moment / volume
  const plane = points.reduce((a, p) => a + p.area, 0)

  const f = v => String(+v.toPrecision(7)).replace(/^(-?)\./, '$10.')
  /** Dialect functions hullBreadth(s) and hullInside(q) (> 0 inside the skin, metres). */
  function shader() {
    return `
float hullBreadth(float s) {
  float u = (s + ${f(half)}) / ${f(length)};
  float va = clamp((${f(widest)} - u) / ${f(widest)}, 0.0, 1.0);
  float vb = clamp((u - ${f(widest)}) / ${f(1 - widest)}, 0.0, 1.0);
  float aft = ${f(beam / 2)} * (1.0 - ${f(1 - transom)} * va * va);
  float fore = ${f(beam / 2)} * pow(max(1.0 - pow(vb, ${f(entry)}), 0.0), ${f(fullness)});
  return select(-1.0, select(aft, fore, u > ${f(widest)}), u >= 0.0 && u <= 1.0);
}
float hullSheer(float s) {
  return ${f(depth - draft)} + ${f(bowRise)} * pow(clamp((s + ${f(half)}) / ${f(length)}, 0.0, 1.0), 2.4);
}
float hullKeel(float s) {
  float v = max((clamp((s + ${f(half)}) / ${f(length)}, 0.0, 1.0) - ${f(forefoot)}) / ${f(1 - forefoot)}, 0.0);
  return ${f(-draft)} + ${f(sheer(half) - 0.05 + draft)} * pow(v, 2.2);
}
float hullInside(vec3 q) {
  float s = -q.z;
  float b = hullBreadth(s);
  float k = hullKeel(s);
  float h = hullSheer(s);
  float cy = min(k + ${f(deadrise)}, h - 0.06);
  float cx = 0.8 * b;
  float lower = cx * (q.y - k) / max(cy - k, 0.000001);
  float upper = cx + (b - cx) * (q.y - cy) / max(h - cy, 0.000001);
  float w = select(lower, upper, q.y > cy);
  float span = min(s + ${f(half)}, ${f(half)} - s);
  return min(min(w - abs(q.x), span), min(q.y - k, h - q.y));
}
`
  }
  return Object.freeze({ length, beam, depth, draft, deadrise, half, breadth, sheer, keel, chine, bottom, halfWidthAt,
    points: Object.freeze(points), volume, centre, plane, shader })
}
