// Shapes with a name: distance functions that can be saved, shared and built in the worker, because a scene only has to remember their numbers.
//   forms.sdf('flower', { petals: 9 })   or as plain data   { type: 'sdf', shape: 'flower', petals: 9 }
// Each entry gives the distance function and the box it lives in. Numbers have defaults, so every one may be left out.
const { abs, atan2, cos, exp, hypot, max, min, PI, sign, sin, sqrt } = Math, TAU = PI * 2;

/** Smooth union of two distances. */
const melt = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
const box = (x, y, z) => [[-x, -y, -z], [x, y, z]];

export const SHAPES = {
  /** Petals round a heart, open towards the viewer. cup: how far they bend forward. */
  flower({ petals = 9, reach = 1.1, core = 0.3, thickness = 0.14, point = 1.3, cup = 0.22, phase = 0.2 }) {
    return {
      flow: 'out', bounds: [[-reach * 1.2, -reach * 1.2, -0.45], [reach * 1.2, reach * 1.2, 0.5 + cup * reach * reach]], res: 96,
      fn: (x, y, z) => {
        const r = hypot(x, y), a = atan2(y, x) + phase, edge = core + (reach - core) * abs(cos((a * petals) / 2)) ** point, q = r / edge;
        return (hypot(q, (z - cup * r * r) / (thickness * (1 - 0.45 * min(1, q)))) - 1) * 0.16;
      },
    };
  },

  /** Ribs from pole to pole with a dimple at each end: an orange, a pumpkin, a melon, an urchin's shell. */
  fruit({ segments = 8, ribs = 0.17, height = 0.82, dimple = 0.2, round = 0.7 }) {
    return {
      bounds: box(1.25, max(0.6, height + 0.35), 1.25), res: 96,
      fn: (x, y, z) => {
        const a = atan2(z, x), r = hypot(x, z), wide = 0.97 - ribs + ribs * abs(cos((a * segments) / 2 + 0.5)) ** round;
        return (hypot(r / wide, (y + dimple * exp(-r * r * 7) * sign(y)) / height) - 1) * 0.6;
      },
    };
  },

  /** A round cushion, thin at its edge, that faces you. */
  lens({ width = 1.1, thickness = 0.5 }) {
    return { flow: 'out', bounds: box(width * 1.15, width * 1.15, thickness * 1.25), res: 90, fn: (x, y, z) => (hypot(x / width, y / width, z / thickness) - 1) * thickness };
  },

  /** A star with soft or sharp points. */
  star({ points = 5, reach = 1.1, waist = 0.5, thickness = 0.34, soft = 0.08 }) {
    return {
      bounds: box(reach * 1.15, reach * 1.15, thickness + 0.2), res: 100,
      fn: (x, y, z) => {
        // one half of one point, mirrored round; the thickness falls from the middle to the edge
        const sector = PI / points, a = atan2(x, y), k = abs(((((a + sector) % (2 * sector)) + 2 * sector) % (2 * sector)) - sector), r = hypot(x, y), px = r * sin(k), py = r * cos(k);
        const ax = reach * waist * sin(sector), ay = reach * waist * cos(sector), ex = ax, ey = ay - reach, l = hypot(ex, ey), side = ((px * -ey) + ((py - reach) * ex)) / -l;
        const t = max(0, min(1, (px * ex + (py - reach) * ey) / (l * l))), away = hypot(px - ex * t, py - reach - ey * t), d = side > 0 ? -away : away, slope = thickness / (reach * waist * cos(sector / 2));
        return ((sqrt(z * z + soft * soft) + d * slope) / sqrt(1 + slope * slope) - soft * 0.7) * 0.9; // the root rounds the rim
      },
    };
  },

  /** A falling drop. */
  drop({ height = 1.25, width = 0.72, point = 1.6 }) {
    return {
      bounds: box(width + 0.2, height + 0.15, width + 0.2), res: 96,
      fn: (x, y, z) => {
        const k = max(0, min(1, (y + height) / (2 * height))), r = width * 1.54 * sqrt(max(k, 0)) * (1 - k) ** (point * 0.62), q = hypot(x, z);
        return max(min(q - r, 0.4) * 0.55, abs(y) - height);
      },
    };
  },

  /** A crescent. */
  moon({ radius = 1.05, bite = 0.86, shift = 0.5, thickness = 0.36, soft = 0.12 }) {
    return {
      bounds: box(radius + 0.15, radius + 0.15, thickness + 0.2), res: 100,
      fn: (x, y, z) => {
        const outer = hypot(x, y) - radius, inner = radius * bite - hypot(x - shift * radius, y - 0.12 * radius), k = 0.09, h = max(k - abs(outer - inner), 0) / k, d = max(outer, inner) + h * h * k * 0.25;
        const w = [d + thickness * soft + thickness * 0.55, abs(z) - thickness * 0.08];
        return (hypot(max(w[0], 0), max(w[1], 0)) + min(max(...w), 0) - thickness * 0.55) * 0.9;
      },
    };
  },

  /** Billows that sit on a level base. */
  cloud({ puffs = 7, width = 1.15, height = 0.62, seed = 3 }) {
    let s = seed * 7919 + 13;
    const dice = () => (s = (s * 16807) % 2147483647) / 2147483647, balls = Array.from({ length: Math.round(puffs) }, (_, i) => {
      const u = puffs > 1 ? (i / (puffs - 1)) * 2 - 1 : 0, r = height * (0.42 + 0.34 * (1 - u * u) + 0.16 * dice());
      return [u * (width - r * 0.7), -height * 0.55 + r * (0.62 + 0.5 * dice() * (1 - u * u)), (dice() - 0.5) * 0.36, r];
    });
    return {
      bounds: [[-width - 0.3, -height - 0.1, -height - 0.35], [width + 0.3, height + 0.45, height + 0.35]], res: 96,
      fn: (x, y, z) => {
        let d = 9;
        for (const [a, b, c, r] of balls) d = melt(d, hypot(x - a, y - b, z - c) - r, 0.11);
        const floor = -height * 0.78 - y, h = max(0.2 - abs(d - floor), 0) / 0.2;
        return max(d, floor) + h * h * 0.05;
      },
    };
  },

  /** Two arched wings of a leaf with a ridge down the middle. */
  leaf({ length = 1.25, width = 0.62, thickness = 0.1, curl = 0.35, fold = 0.25 }) {
    return {
      flow: 'down', bounds: [[-width - 0.2, -length - 0.1, -0.6], [width + 0.2, length + 0.1, 0.9]], res: 100,
      fn: (x, y, z) => {
        const u = y / length, k = max(0, 1 - u * u), w = max(1e-3, width * k ** 0.8 * (1 - 0.35 * u)), bend = curl * u * u * 0.9 + fold * abs(x);
        return (hypot(x / w, (z - bend) / (thickness * (0.25 + 0.75 * sqrt(k)))) - 1) * min(w, thickness) * 0.7;
      },
    };
  },
};

/** The distance function behind a spec, with everything the mesher wants. A function of your own passes through. */
export function readShape(o) {
  if (typeof o.shape !== 'string') return o;
  const make = SHAPES[o.shape];
  if (!make) throw new Error(`living-materials: unknown shape "${o.shape}". One of ${Object.keys(SHAPES).join(', ')}, or a function (x, y, z) => distance.`);
  return { ...make(o), ...(o.res ? { res: o.res } : {}), ...(o.bounds ? { bounds: o.bounds } : {}) };
}
