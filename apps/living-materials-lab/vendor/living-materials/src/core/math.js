// Small vector, matrix, quaternion, colour and easing helpers. Matrices are column-major Float32Array(16), as WGSL wants them.

export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const smoothstep = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

export const v3 = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), // several times faster than Math.hypot, and forms ask for it millions of times
  norm: (a) => {
    const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mix: (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)],
};

export const quat = {
  identity: () => [0, 0, 0, 1],
  axis: (a, angle) => {
    const n = v3.norm(a), s = Math.sin(angle / 2);
    return [n[0] * s, n[1] * s, n[2] * s, Math.cos(angle / 2)];
  },
  mul: (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  rotate: (q, v) => {
    const u = [q[0], q[1], q[2]], t = v3.mul(v3.cross(u, v), 2);
    return v3.add(v3.add(v, t, q[3]), v3.cross(u, t));
  },
  inverse: (q) => [-q[0], -q[1], -q[2], q[3]],
  norm: (q) => {
    const l = Math.hypot(...q) || 1;
    return q.map((x) => x / l);
  },
  slerp: (a, b, k) => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const s = d < 0 ? -1 : 1;
    d = Math.min(1, Math.abs(d));
    const t = Math.acos(d);
    if (t < 1e-4) return quat.norm(a.map((x, i) => mix(x, b[i] * s, k)));
    const p = Math.sin((1 - k) * t) / Math.sin(t), q = s * Math.sin(k * t) / Math.sin(t);
    return a.map((x, i) => x * p + b[i] * q);
  },
  /** Euler angles in radians, applied X then Y then Z (the usual "XYZ" order: q = X * Y * Z). */
  euler: (r) => quat.mul(quat.mul(quat.axis([1, 0, 0], r[0]), quat.axis([0, 1, 0], r[1])), quat.axis([0, 0, 1], r[2])),
};

export const m4 = {
  identity: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul: (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  compose: (p, q, s) => {
    const [x, y, z, w] = q, [a, b, c] = typeof s === 'number' ? [s, s, s] : s;
    return new Float32Array([
      (1 - 2 * (y * y + z * z)) * a, 2 * (x * y + w * z) * a, 2 * (x * z - w * y) * a, 0,
      2 * (x * y - w * z) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + w * x) * b, 0,
      2 * (x * z + w * y) * c, 2 * (y * z - w * x) * c, (1 - 2 * (x * x + y * y)) * c, 0,
      p[0], p[1], p[2], 1]);
  },
  /** Inverse of an affine matrix. */
  invert: (m) => {
    const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
    const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / ((a * A + b * B + c * C) || 1e-20);
    const r = [A * k, B * k, C * k, (c * h - b * i) * k, (a * i - c * g) * k, (b * g - a * h) * k, (b * f - c * e) * k, (c * d - a * f) * k, (a * e - b * d) * k];
    const [x, y, z] = [m[12], m[13], m[14]];
    return new Float32Array([r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0,
      -(r[0] * x + r[3] * y + r[6] * z), -(r[1] * x + r[4] * y + r[7] * z), -(r[2] * x + r[5] * y + r[8] * z), 1]);
  },
  point: (m, p) => [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
  dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
};

// ---- random numbers: every random choice in the toolkit comes from a seed

/** Deterministic random generator (mulberry32). */
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Low-discrepancy sequence for jitter. */
export const halton = (i, base) => {
  let f = 1, r = 0;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
};

// ---- colour: people write sRGB, shaders work in linear light, palettes blend in OKLab so that midpoints stay vivid

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSRGB = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const NAMED = { white: '#ffffff', black: '#000000', red: '#ff0000', green: '#008000', blue: '#0000ff', orange: '#ffa500', yellow: '#ffff00', pink: '#ffc0cb', gold: '#ffd700', teal: '#008080', coral: '#ff7f50', transparent: '#000000' };

/** '#rgb', '#rrggbb', 'rgb(r,g,b)', a few names, 0xrrggbb, or an array that is already linear light. */
export function color(c) {
  if (Array.isArray(c) || ArrayBuffer.isView(c)) return [c[0], c[1], c[2]];
  if (typeof c === 'number') return [16, 8, 0].map((s) => toLinear(((c >> s) & 255) / 255));
  let s = String(c).trim().toLowerCase();
  s = NAMED[s] || s;
  if (s[0] === '#') {
    s = s.slice(1);
    if (s.length < 6) s = [...s.slice(0, 3)].map((x) => x + x).join('');
    const n = parseInt(s.slice(0, 6), 16);
    if (Number.isFinite(n)) return [16, 8, 0].map((k) => toLinear(((n >> k) & 255) / 255));
  }
  const m = s.match(/^rgba?\(([^)]+)\)/);
  if (m) return m[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map((x) => toLinear(x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x) / 255));
  throw new Error(`living-materials: cannot read the colour "${c}". Use '#rrggbb'.`);
}

/** Linear light to '#rrggbb'. */
export const hex = (c) => '#' + c.map((v) => Math.round(clamp(toSRGB(clamp(v))) * 255).toString(16).padStart(2, '0')).join('');

export function toOKLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

export function fromOKLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

// ---- easing

const pow = (n) => ({ in: (x) => x ** n, out: (x) => 1 - (1 - x) ** n, inOut: (x) => (x < 0.5 ? 0.5 * (2 * x) ** n : 1 - 0.5 * (2 - 2 * x) ** n) });
const P2 = pow(2), P3 = pow(3), P4 = pow(4), P5 = pow(5);

export const eases = {
  linear: (x) => x,
  inQuad: P2.in, outQuad: P2.out, inOutQuad: P2.inOut,
  inCubic: P3.in, outCubic: P3.out, inOutCubic: P3.inOut,
  inQuart: P4.in, outQuart: P4.out, inOutQuart: P4.inOut,
  inQuint: P5.in, outQuint: P5.out, inOutQuint: P5.inOut,
  inOutSine: (x) => 0.5 - 0.5 * Math.cos(Math.PI * x),
  outSine: (x) => Math.sin(x * Math.PI / 2),
  inSine: (x) => 1 - Math.cos(x * Math.PI / 2),
  outExpo: (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)),
  outBack: (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2,
  outElastic: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-9 * x) * Math.sin((x * 8 - 0.75) * 2.0944) + 1),
  smooth: (x) => x * x * x * (x * (6 * x - 15) + 10),
};

export const ease = (name) => {
  if (typeof name === 'function') return name;
  if (!name) return eases.inOutCubic;
  if (!eases[name]) throw new Error(`living-materials: unknown ease "${name}". One of ${Object.keys(eases).join(', ')}.`);
  return eases[name];
};

// ---- plain objects by path: 'colors.0', 'fields.grow.progress'

export function getPath(o, path) {
  return path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);
}

export function setPath(o, path, value) {
  const keys = path.split('.'), last = keys.pop();
  let at = o;
  for (const k of keys) {
    if (at[k] == null) at[k] = {};
    at = at[k];
  }
  at[last] = value;
}

export const clone = (o) => {
  if (Array.isArray(o)) return o.map(clone);
  if (o && typeof o === 'object' && Object.getPrototypeOf(o) === Object.prototype) return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, clone(v)]));
  return o;
};
