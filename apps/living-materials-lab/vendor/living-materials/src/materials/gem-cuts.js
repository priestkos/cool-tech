// Cut stones as plain geometry: a stone is the space inside a list of planes. The renderer, the mesh, the exporter and tracePath()
// all read the same planes, so the light you compute here is the light you see.
// Units: the girdle is about 1 wide, z points out of the table, y along the longer side.
import { rng } from '../core/math.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const along = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
const TAU = Math.PI * 2;

/** Plane [nx, ny, nz, w] with n.x <= w inside; the origin is always inside a stone. */
const plane = (n, p) => {
  const u = unit(n), w = dot(u, p);
  return w < 0 ? [-u[0], -u[1], -u[2], -w] : [...u, w];
};
const through = (a, b, c) => plane(cross(sub(b, a), sub(c, a)), a);

/** The point on the line where two planes meet, at height z. */
function meet(a, b, z) {
  const d = a[0] * b[1] - a[1] * b[0], u = a[3] - a[2] * z, v = b[3] - b[2] * z;
  return [(u * b[1] - a[1] * v) / d, (a[0] * v - u * b[0]) / d, z];
}

/**
 * The brilliant pattern (table, 8 stars, 8 kites, 16 upper halves, girdle, 16 lower halves, 8 mains) on any convex outline.
 * outline(t) runs once around for t = 0..1 and gives { p: [x, y], tangent: [x, y] }.
 */
function brilliant(outline, { table = 0.57, crown = 0.148, star = 0.315, pavilion = 0.43, lower = 0.78, girdle = 0.016, sides = 32, apex = [0, 0], simple = false }) {
  const N = 8, at = (t) => outline(((t % 1) + 1) % 1), G = [], M = [], top = girdle + crown, foot = [apex[0], apex[1], -girdle - pavilion], out = [[0, 0, 1, top]];
  for (let k = 0; k < N; k++) {
    G.push(at(k / N));
    M.push(at((k + 0.5) / N));
  }
  const up = (q) => [...q.p, girdle], down = (q) => [...q.p, -girdle], T = G.map((q) => [apex[0] + (q.p[0] - apex[0]) * table, apex[1] + (q.p[1] - apex[1]) * table, top]);
  const kites = G.map((q, k) => plane(cross([...q.tangent, 0], sub(T[k], up(q))), T[k])), mains = G.map((q) => plane(cross([...q.tangent, 0], sub(foot, down(q))), foot));
  out.push(...kites);
  if (!simple) for (let k = 0; k < N; k++) {
    const j = (k + 1) % N, S = meet(kites[k], kites[j], top - crown * star);
    out.push(through(T[k], T[j], S), through(S, up(G[k]), up(M[k])), through(S, up(M[k]), up(G[j])));
  }
  // the simple stone has no girdle: crown and pavilion meet in a sharp edge, a third of the triangles for stones a few pixels wide
  if (!simple) for (let i = 0; i < sides; i++) {
    const a = at(i / sides).p, b = at((i + 1) / sides).p;
    out.push(plane([b[1] - a[1], a[0] - b[0], 0], [...a, 0]));
  }
  out.push(...mains);
  if (!simple) for (let k = 0; k < N; k++) {
    const j = (k + 1) % N, L = meet(mains[k], mains[j], -girdle - pavilion * lower);
    out.push(through(L, down(G[k]), down(M[k])), through(L, down(M[k]), down(G[j])));
  }
  return out;
}

/** Outline from a function of the angle, with a numeric tangent. */
const curve = (fn) => (t) => {
  const e = 1e-4, a = fn(t - e), b = fn(t + e);
  return { p: fn(t), tangent: [b[0] - a[0], b[1] - a[1]] };
};
const ellipse = (a, b) => curve((t) => [a * Math.sin(t * TAU), b * Math.cos(t * TAU)]);
const squircle = (a, b, n) => curve((t) => {
  const s = Math.sin(t * TAU), c = Math.cos(t * TAU), r = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n);
  return [a * r * s, b * r * c];
});
/** A half circle below, two long arcs that meet in a point above. */
const drop = (a, tip) => {
  const yc = a - 0.5, H = tip - yc, R = (a * a + H * H) / (2 * a), sweep = Math.asin(H / R);
  const right = (t) => (t < 0.27 ? [R * Math.cos(sweep * (1 - t / 0.27)) - (R - a), yc + R * Math.sin(sweep * (1 - t / 0.27))] : [a * Math.cos(((t - 0.27) / 0.23) * Math.PI / 2), yc - a * Math.sin(((t - 0.27) / 0.23) * Math.PI / 2)]);
  const point = (t) => {
    const u = ((t % 1) + 1) % 1;
    if (u <= 0.5) return right(u);
    const q = right(1 - u);
    return [-q[0], q[1]];
  };
  return (t) => (t < 1e-6 ? { p: point(0), tangent: [1, 0] } : curve(point)(t));
};
const lens = (a, b) => {
  const R = (a * a + b * b) / (2 * a), sweep = Math.asin(b / R);
  const point = (t) => {
    const u = ((t % 1) + 1) % 1, side = u <= 0.5 ? 1 : -1, v = u <= 0.5 ? u : 1 - u, h = sweep * (1 - v * 4);
    return [side * (R * Math.cos(h) - (R - a)), R * Math.sin(h)];
  };
  return (t) => (t < 1e-6 || Math.abs(t - 0.5) < 1e-6 ? { p: point(t), tangent: [t < 0.1 ? 1 : -1, 0] } : curve(point)(t));
};

/** Steps like a staircase around a rectangle with cut corners. steps: [inset, height] from the girdle inwards. */
function stepped({ half, corner, crown, pavilion, girdle }) {
  const [w, l] = half, s = Math.SQRT1_2, sides = [[1, 0, w], [-1, 0, w], [0, 1, l], [0, -1, l], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => [x * s, y * s, (w + l - corner) * s])], out = [[0, 0, 1, girdle + crown.at(-1)[1]]];
  for (const [x, y, d] of sides) {
    out.push([x, y, 0, d]);
    for (const [steps, sign] of [[crown, 1], [pavilion, -1]]) {
      let [i0, z0] = [0, 0];
      for (const [i1, z1] of steps) {
        out.push(plane([x * (z1 - z0), y * (z1 - z0), sign * (i1 - i0)], [x * (d - i0), y * (d - i0), sign * (girdle + z0)]));
        [i0, z0] = [i1, z1];
      }
    }
  }
  return out;
}

/** Square stone whose pavilion facets fan out from the corners. */
function princess(simple) {
  const h = 0.455, g = 0.014, top = g + 0.115, t = 0.315, depth = -g - 0.5, out = [[0, 0, 1, top]], foot = [0, 0, depth];
  const profile = simple ? [] : [[0.33, -g - 0.225], [0.17, -g - 0.4]];
  for (let k = 0; k < 4; k++) {
    const turn = ([x, y, z]) => [[x, y, z], [-y, x, z], [-x, -y, z], [y, -x, z]][k];
    const c0 = turn([h, -h, g]), c1 = turn([h, h, g]), t0 = turn([t, -t, top]), t1 = turn([t, t, top]), X = turn([0.395, 0, g + 0.078]);
    out.push(plane(turn([1, 0, 0]), c0));
    if (simple) out.push(through(c0, c1, t0));
    else out.push(through(t0, t1, X), through(X, c0, t0), through(X, c1, t1), through(X, c0, c1));
    const d0 = turn([h, -h, -g]), d1 = turn([h, h, -g]), Y = [turn([h, 0, -g]), ...profile.map(([x, z]) => turn([x, 0, z])), foot];
    if (simple) out.push(through(d0, d1, foot));
    else for (let i = 0; i + 1 < Y.length; i++) out.push(through(d0, Y[i], Y[i + 1]), through(d1, Y[i], Y[i + 1]));
  }
  // the fans of neighbouring sides share planes only at the girdle; drop doubles
  return out.filter((p, i) => out.findIndex((q) => Math.abs(dot(p, q) - 1) < 1e-7 && Math.abs(p[3] - q[3]) < 1e-6) === i);
}

/** A grown prism with six faces and an uneven point. The root sits just under z = 0. */
function hexagonal() {
  const random = rng(31), out = [[0, 0, -1, 0.35]], tilt = 51.8 * Math.PI / 180;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.26, x = Math.cos(a), y = Math.sin(a), r = 0.36 * (0.9 + 0.22 * random());
    out.push([x, y, 0, r], plane([x * Math.sin(tilt), y * Math.sin(tilt), Math.cos(tilt)], [x * r, y * r, 1.48 + 0.34 * random()]));
  }
  return out;
}

/** A broken, water-worn piece: many uneven faces. */
function rough() {
  const random = rng(5), out = [], n = 26;
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + (random() - 0.5) * 0.9, r = Math.sqrt(1 - z * z), d = unit([Math.cos(a) * r + (random() - 0.5) * 0.35, Math.sin(a) * r + (random() - 0.5) * 0.35, z + (random() - 0.5) * 0.35]);
    out.push([...d, 0.4 + 0.1 * random()]);
  }
  return out;
}

const CUTS = {
  brilliant: { label: 'Round brilliant', make: (simple) => brilliant(ellipse(0.5, 0.5), { simple }) },
  oval: { label: 'Oval', make: (simple) => brilliant(ellipse(0.37, 0.5), { table: 0.56, crown: 0.135, pavilion: 0.36, simple }) },
  pear: { label: 'Pear', make: (simple) => brilliant(drop(0.335, 0.5), { table: 0.55, crown: 0.13, pavilion: 0.335, apex: [0, -0.12], simple }) },
  cushion: { label: 'Cushion', make: (simple) => brilliant(squircle(0.455, 0.48, 3.4), { table: 0.55, crown: 0.155, pavilion: 0.44, lower: 0.62, simple }) },
  marquise: { label: 'Marquise', make: (simple) => brilliant(lens(0.255, 0.5), { table: 0.55, crown: 0.115, pavilion: 0.265, simple }) },
  emerald: {
    label: 'Emerald', make: (simple) => stepped({
      half: [0.37, 0.5], corner: 0.12, girdle: 0.016,
      crown: simple ? [[0.13, 0.13]] : [[0.045, 0.062], [0.09, 0.108], [0.135, 0.135]], pavilion: simple ? [[0.37, 0.385]] : [[0.12, 0.155], [0.245, 0.292], [0.37, 0.395]],
    }),
  },
  princess: { label: 'Princess', make: princess },
  hex: { label: 'Hex crystal', make: hexagonal, single: true },
  raw: { label: 'Raw', make: rough, single: true },
};

export const cutNames = Object.keys(CUTS);
const built = new Map();

/**
 * One cut: { name, label, planes, faces, vertices }. planes are [nx, ny, nz, w]; faces[i] lists the corners of plane i in order.
 * \`simple\` is the reduced version used for stones a few pixels wide.
 * @param {string} name one of cutNames
 */
export function getCut(name, simple = false) {
  if (typeof name === 'object') return name;
  if (!CUTS[name]) throw new Error(`living-materials: unknown cut "${name}". One of ${cutNames.join(', ')}.`);
  const key = name + (simple && !CUTS[name].single ? '/simple' : '');
  if (!built.has(key)) built.set(key, { name, label: CUTS[name].label, ...solve(CUTS[name].make(simple && !CUTS[name].single)) });
  return built.get(key);
}

/** A stone of your own from planes [nx, ny, nz, w]; the origin must be inside. */
export const makeCut = (planes, name = 'custom') => ({ name, label: name, ...solve(planes.map((p) => {
  const l = Math.hypot(p[0], p[1], p[2]);
  return p.map((x) => x / l);
})) });

/** Clip every plane by all others. Planes that end up without a face are dropped, which also makes tracing cheaper; `kept` says which stayed. */
export function solve(planes) {
  const keep = [], faces = [], kept = [];
  for (let i = 0; i < planes.length; i++) {
    const n = planes[i], x = unit(cross(Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], n)), y = cross(n, x), c = [n[0] * n[3], n[1] * n[3], n[2] * n[3]];
    let face = [[-8, -8], [8, -8], [8, 8], [-8, 8]].map(([a, b]) => along(along(c, x, a), y, b));
    for (let j = 0; j < planes.length && face.length; j++) {
      if (j === i) continue;
      const q = planes[j], next = [];
      if (dot(q, n) > 1 - 1e-9 && Math.abs(q[3] - n[3]) < 1e-9) {
        if (j < i) face = [];
        continue;
      }
      for (let k = 0; k < face.length; k++) {
        const a = face[k], b = face[(k + 1) % face.length], da = dot(q, a) - q[3], db = dot(q, b) - q[3];
        if (da <= 1e-9) next.push(a);
        if ((da < -1e-9 && db > 1e-9) || (da > 1e-9 && db < -1e-9)) next.push(along(a, sub(b, a), da / (da - db)));
      }
      face = next;
    }
    face = face.filter((a, k) => Math.hypot(...sub(a, face[(k + 1) % face.length])) > 1e-6);
    if (face.length > 2 && area(face) > 1e-6) {
      keep.push(n);
      faces.push(face);
      kept.push(i);
    }
  }
  return { planes: keep, faces, kept };
}

function area(face) {
  let s = [0, 0, 0];
  for (let k = 1; k + 1 < face.length; k++) s = along(s, cross(sub(face[k], face[0]), sub(face[k + 1], face[0])), 0.5);
  return Math.hypot(...s);
}

// ---- light

/** Refractive index of real stones and their dispersion (difference between violet 431 nm and red 687 nm). */
export const STONES = {
  diamond: { ior: 2.417, dispersion: 0.044 }, moissanite: { ior: 2.65, dispersion: 0.104 }, zircon: { ior: 1.95, dispersion: 0.039 }, sapphire: { ior: 1.766, dispersion: 0.018 }, ruby: { ior: 1.766, dispersion: 0.018 },
  emerald: { ior: 1.577, dispersion: 0.014 }, topaz: { ior: 1.62, dispersion: 0.014 }, tourmaline: { ior: 1.63, dispersion: 0.017 }, garnet: { ior: 1.79, dispersion: 0.027 }, quartz: { ior: 1.545, dispersion: 0.013 }, glass: { ior: 1.52, dispersion: 0.016 },
};

/** Index at a wavelength in nanometres (Cauchy's law fitted to ior at 589 nm and the dispersion above). */
export function iorAt(ior, dispersion, nm) {
  const f = (x) => 1 / (x * x);
  return ior + dispersion * (f(nm) - f(589.3)) / (f(430.8) - f(686.7));
}

/** Share of unpolarised light a facet reflects; 1 = total reflection. \`eta\` = index before / index after. */
export function fresnel(cosine, eta) {
  const s2 = eta * eta * (1 - cosine * cosine);
  if (s2 >= 1) return 1;
  const t = Math.sqrt(1 - s2), a = (eta * cosine - t) / (eta * cosine + t), b = (cosine - eta * t) / (cosine + eta * t);
  return (a * a + b * b) / 2;
}

const refract = (d, n, eta, cosine) => { // n against the ray, cosine = -d.n > 0
  const t = Math.sqrt(Math.max(0, 1 - eta * eta * (1 - cosine * cosine)));
  return unit([0, 1, 2].map((c) => eta * d[c] + (eta * cosine - t) * n[c]));
};

/**
 * Follow a ray of light through a stone: refraction in, reflections inside, refraction out. Exact for flat facets.
 * The ray leaves at the first facet that does not reflect totally; light that leaks out on the way is listed in \`leaks\`.
 *
 * @param {string|object} cut a name from cutNames, or makeCut(planes)
 * @param {{origin:number[], direction:number[]}} ray in the stone's own space: table towards +z, girdle about 1 wide
 * @param {number|string|{ior:number, dispersion?:number, wavelength?:number}} ior a number, or a stone name from STONES
 * @param {{bounces?:number, reach?:number, follow?:'light'|'inside'}} [options] 'inside' keeps following the reflected part to the last bounce
 * @returns {{hit:boolean, points:number[][], events:object[], leaks:object[], reflection:object|null, exit:object|null, length:number, bounces:number, ior:number}}
 *   points: the polyline from the start of the ray to \`reach\` beyond its exit.
 *   events: { type:'enter'|'total'|'reflect'|'exit', point, normal, facet, angleIn, angleOut, reflectance, power } with angles in degrees.
 */
export function tracePath(cut, ray, ior = 1.5, { bounces = 16, reach = 1, follow = 'light' } = {}) {
  const { planes } = getCut(cut), stone = typeof ior === 'string' ? STONES[ior] : null;
  if (typeof ior === 'string' && !stone) throw new Error(`living-materials: unknown stone "${ior}". One of ${Object.keys(STONES).join(', ')}, or a number.`);
  const o = stone || (typeof ior === 'object' ? ior : { ior }), index = typeof ior === 'object' && ior.wavelength ? iorAt(o.ior, o.dispersion || 0, ior.wavelength) : o.ior;
  let p = [...ray.origin], d = unit(ray.direction), near = -Infinity, far = Infinity, facet = -1;
  const miss = { hit: false, points: [p, along(p, d, reach + 1)], events: [], leaks: [], reflection: null, exit: null, length: 0, bounces: 0, ior: index };
  for (let i = 0; i < planes.length; i++) {
    const den = dot(planes[i], d), t = (planes[i][3] - dot(planes[i], p)) / den;
    if (Math.abs(den) < 1e-12) {
      if (dot(planes[i], p) > planes[i][3]) return miss;
    } else if (den < 0) {
      if (t > near) [near, facet] = [t, i];
    } else far = Math.min(far, t);
  }
  if (near >= far || far < 0) return miss;
  const inside = near < 0, points = [p], events = [], leaks = [], deg = (c) => Math.acos(Math.min(1, Math.max(-1, c))) * 180 / Math.PI;
  let power = 1, length = 0, count = 0, exit = null, reflection = null;
  if (!inside) {
    p = along(p, d, near);
    const n = planes[facet].slice(0, 3), c = -dot(d, n), R = fresnel(c, 1 / index), into = refract(d, n, 1 / index, c);
    reflection = { point: p, direction: unit(along(d, n, 2 * c)), power: R };
    power = 1 - R;
    events.push({ type: 'enter', point: p, normal: n, facet, angleIn: deg(c), angleOut: deg(-dot(into, n)), reflectance: R, power });
    points.push(p);
    d = into;
  }
  for (;;) {
    let t = Infinity;
    facet = -1;
    for (let i = 0; i < planes.length; i++) {
      const den = dot(planes[i], d);
      if (den <= 1e-9) continue;
      const x = Math.max(0, (planes[i][3] - dot(planes[i], p)) / den);
      if (x < t) [t, facet] = [x, i];
    }
    p = along(p, d, t);
    length += t;
    points.push(p);
    const n = planes[facet].slice(0, 3), c = dot(d, n), R = fresnel(c, index), out = R < 1 ? refract(d, n.map((x) => -x), index, c) : null, last = count >= bounces;
    if (out && (follow === 'light' || last)) {
      power *= 1 - R;
      exit = { point: p, direction: out, power, facet };
      events.push({ type: 'exit', point: p, normal: n, facet, angleIn: deg(c), angleOut: deg(dot(out, n)), reflectance: R, power });
      points.push(along(p, out, reach));
      break;
    }
    if (last) break;
    if (out) leaks.push({ point: p, direction: out, power: power * (1 - R), facet });
    power *= R;
    events.push({ type: out ? 'reflect' : 'total', point: p, normal: n, facet, angleIn: deg(c), angleOut: deg(c), reflectance: R, power });
    d = unit(along(d, n, -2 * c));
    count++;
  }
  return { hit: true, points, events, leaks, reflection, exit, length, bounces: count, ior: index };
}

/** Linear RGB of one wavelength, bright enough to draw. */
export function wavelengthColor(nm) {
  const g = (x, m, a, b) => Math.exp(-0.5 * ((x - m) / (x < m ? a : b)) ** 2);
  const X = 1.056 * g(nm, 599.8, 37.9, 31) + 0.362 * g(nm, 442, 16, 26.7) - 0.065 * g(nm, 501.1, 20.4, 26.2), Y = 0.821 * g(nm, 568.8, 46.9, 40.5) + 0.286 * g(nm, 530.9, 16.3, 31.1), Z = 1.217 * g(nm, 437, 11.8, 36) + 0.681 * g(nm, 459, 26, 13.8);
  const rgb = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z].map((v) => Math.max(0, v)), m = Math.max(...rgb, 1e-6);
  return rgb.map((v) => v / m);
}

/**
 * The same ray split into its colours: one tracePath per wavelength, each with \`wavelength\` and a drawable \`color\`.
 * @param {number|string|{ior:number, dispersion:number}} stone
 */
export function traceSpectrum(cut, ray, stone = 'diamond', { bands = 7, from = 660, to = 420, ...options } = {}) {
  const s = typeof stone === 'string' ? STONES[stone] : typeof stone === 'number' ? { ior: stone, dispersion: 0.03 } : stone;
  return Array.from({ length: bands }, (_, i) => {
    const wavelength = from + (to - from) * (bands > 1 ? i / (bands - 1) : 0.5);
    return { wavelength, color: wavelengthColor(wavelength), ...tracePath(cut, ray, { ...s, wavelength }, options) };
  });
}
