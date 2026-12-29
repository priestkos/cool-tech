// Parameter schemas. A material or field describes its parameters once; this file turns the schema into defaults, checks,
// a WGSL struct and the bytes behind it. The studio, the docs and the presets read the same schema.
//
//   size:   { type: 'number', min: 0.2, max: 4, step: 0.01, default: 1, label: 'Size', group: 'Shape', help: '...' }
//   types:  number, bool, select (options: [...]), color, vec3, palette (default: ['#..', ...], up to 8), vec4s (hidden data)
import { clone, color, fromOKLab, toOKLab } from './math.js';

export const PALETTE_MAX = 8;

/** Values a schema starts with. */
export function defaults(schema) {
  return Object.fromEntries(Object.entries(schema).filter(([, s]) => !s.hidden).map(([k, s]) => [k, clone(s.default)]));
}

/** Check one value against its schema entry and return what will be stored. Wrong values are named, not silently kept. */
export function check(schema, key, value, owner = '') {
  const s = schema[key];
  const where = owner ? `${owner}.${key}` : key;
  if (!s) throw new Error(`living-materials: "${where}" is not a parameter. Known: ${Object.keys(schema).filter((k) => !schema[k].hidden).join(', ')}.`);
  switch (s.type) {
    case 'number': {
      const n = Number(value);
      if (!Number.isFinite(n)) throw new Error(`living-materials: ${where} must be a number, got ${JSON.stringify(value)}.`);
      return n;
    }
    case 'bool': return !!value;
    case 'select':
      if (!s.options.includes(value)) throw new Error(`living-materials: ${where} must be one of ${s.options.join(', ')}.`);
      return value;
    case 'color': color(value); return Array.isArray(value) ? [...value] : value;
    case 'vec3':
      if (!value || value.length !== 3) throw new Error(`living-materials: ${where} must be [x, y, z].`);
      return [+value[0], +value[1], +value[2]];
    case 'palette':
      if (!Array.isArray(value) || !value.length) throw new Error(`living-materials: ${where} must be a list of 1 to ${PALETTE_MAX} colours.`);
      value.forEach(color);
      return value.slice(0, PALETTE_MAX);
    default: return value;
  }
}

const SIZE = { number: [4, 4, 'f32'], bool: [4, 4, 'f32'], select: [4, 4, 'f32'], color: [12, 16, 'vec3f'], vec3: [12, 16, 'vec3f'] };

// Names WGSL keeps for itself. A parameter may still be called so; in shaders it carries a trailing underscore: P.smooth_
const RESERVED = new Set(('alias break case const continue default diagnostic discard else enable false fn for if let loop override requires return struct switch true var while ' +
  'NULL Self abstract active alignas alignof as asm async attribute auto await become cast catch class coherent compile concept constexpr consteval constinit crate delete demote do dynamic_cast enum explicit export extends extern external fallthrough filter final finally friend from fxgroup get goto groupshared highp impl implements import inline instanceof interface layout lowp macro match mediump meta mod module move mut mutable namespace new nil noexcept noinline nointerpolation non_coherent noncoherent noperspective null nullptr of operator package packoffset pass patch pixelfragment precise precision premerge priv protected pub public readonly ref regardless register reinterpret_cast require resource restrict self set shared sizeof smooth snorm static static_assert static_cast std subroutine super target template this thread_local throw trait try type typedef typeid typename typeof union unless unorm unsafe unsized use using varying virtual volatile wgsl where with writeonly yield').split(' '));
export const wgslName = (key) => (RESERVED.has(key) ? key + '_' : key);

/**
 * Byte layout and WGSL struct for a schema.
 * Colours arrive linear. A palette `colors` becomes `colors: array<vec4f, 8>` (OKLab) plus `colorsCount: f32`,
 * and a function `colorsAt(t: f32) -> vec3f` that blends along it.
 */
export function layout(schema, name) {
  let at = 0;
  const entries = [], lines = [];
  const place = (key, type, size, align, wgsl) => {
    at = Math.ceil(at / align) * align;
    entries.push({ key, type, offset: at / 4 });
    lines.push(`  ${wgslName(key)}: ${wgsl},`);
    at += size;
  };
  // big things first keeps the struct tight and the scalars together
  const order = Object.entries(schema).sort((a, b) => rank(a[1]) - rank(b[1]));
  for (const [key, s] of order) {
    if (s.type === 'palette') place(key, 'palette', 16 * PALETTE_MAX, 16, `array<vec4f, ${PALETTE_MAX}>`);
    else if (s.type === 'vec4s') place(key, 'vec4s', 16 * s.length, 16, `array<vec4f, ${s.length}>`);
    else {
      const [size, align, wgsl] = SIZE[s.type];
      place(key, s.type, size, align, wgsl);
    }
  }
  for (const [key, s] of order) if (s.type === 'palette') place(key + 'Count', 'count', 4, 4, 'f32');
  if (!entries.length) place('unused', 'none', 4, 4, 'f32');
  const bytes = Math.ceil(at / 16) * 16;
  return { name, entries, bytes, words: bytes / 4, wgsl: `struct ${name} {\n${lines.join('\n')}\n}\n` };
}

const rank = (s) => (s.type === 'palette' || s.type === 'vec4s' ? 0 : s.type === 'color' || s.type === 'vec3' ? 1 : 2);

/** WGSL helpers for the palettes in a schema. `at` is the expression that reaches the struct, e.g. 'P'. */
export function paletteCode(schema, at = 'P', prefix = '') {
  return Object.entries(schema).filter(([, s]) => s.type === 'palette').map(([key]) => `
fn ${prefix}${key}At(t: f32) -> vec3f {
  let n = max(${at}.${key}Count, 1.0);
  let x = clamp(t, 0.0, 1.0) * (n - 1.0);
  let i = u32(min(floor(x), max(n - 2.0, 0.0)));
  let j = min(i + 1u, u32(n) - 1u);
  return lm_oklab(mix(${at}.${key}[i].xyz, ${at}.${key}[j].xyz, smoothstep(0.0, 1.0, x - f32(i))));
}
fn ${prefix}${key}Pick(i: u32) -> vec3f { return lm_oklab(${at}.${key}[i % u32(max(${at}.${key}Count, 1.0))].xyz); }
`).join('');
}

/** Write values into `out` (Float32Array) starting at word `base`. */
export function write(plan, schema, values, out, base = 0) {
  for (const e of plan.entries) {
    const o = base + e.offset;
    if (e.type === 'none') continue;
    if (e.type === 'count') {
      out[o] = values[e.key.slice(0, -5)].length;
      continue;
    }
    const v = values[e.key] ?? schema[e.key].default;
    if (e.type === 'number') out[o] = v;
    else if (e.type === 'bool') out[o] = v ? 1 : 0;
    else if (e.type === 'select') out[o] = schema[e.key].options.indexOf(v);
    else if (e.type === 'vec3') out.set(v, o);
    else if (e.type === 'color') out.set(color(v), o);
    else if (e.type === 'palette') v.forEach((c, i) => out.set(toOKLab(color(c)), o + i * 4));
    else if (e.type === 'vec4s' && v) out.set(v, o);
  }
}

/** Can a value of this type be animated between two states? */
export function lerpValue(type, a, b, k) {
  if (type === 'number') return a + (b - a) * k;
  if (type === 'vec3') return a.map((x, i) => x + (b[i] - x) * k);
  if (type === 'color') {
    const p = toOKLab(color(a)), q = toOKLab(color(b));
    return k >= 1 ? b : fromOKLab(p.map((x, i) => x + (q[i] - x) * k)).map((x) => Math.max(0, x));
  }
  if (type === 'palette') return b.map((c, i) => lerpValue('color', a[Math.min(i, a.length - 1)], c, k));
  return k < 1 ? a : b;
}
