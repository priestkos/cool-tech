// Gem: cut stones. Light is refracted in, reflected inside facet by facet, split into colours and absorbed on its way, exactly,
// because a cut stone is nothing but a list of planes (gem-cuts.js).
import { color } from '../core/math.js';
import { combine, fromPoints, rings } from '../core/unitmesh.js';
import { cutNames, getCut } from './gem-cuts.js';
import { keepResources } from './gem-live.js';
import { GEM_TRACE, PLANE_COUNT, planeTable } from './gem-trace.js';

const palette = (label, colors, help) => ({ type: 'palette', default: colors, label, group: 'Colour', help });
const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });
const isGrown = (name) => name === 'hex' || name === 'raw';

// ---- meshes

/** The stone itself, flat facets. Corners computed from different planes are snapped together so that no crack can open. */
function stoneMesh(name, simple) {
  const points = [], index = [], corners = [];
  const snap = (p) => corners.find((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 3e-4) || (corners.push(p), p);
  for (const [i, face] of getCut(name, simple).faces.entries()) {
    const at = points.length, n = getCut(name, simple).planes[i].slice(0, 3);
    face.forEach((p) => points.push({ p: snap(p), n, uv: [p[0] + 0.5, p[1] + 0.5], aux: [simple ? 1 : 0, 0, 0, 0] }));
    for (let k = 1; k + 1 < face.length; k++) index.push(at, at + k, at + k + 1);
  }
  return fromPoints(points, index);
}

/** Distance from the axis to the girdle in a direction. */
const girdleAt = (name, a) => Math.min(...getCut(name).planes.filter((p) => Math.abs(p[2]) < 0.02).map((p) => p[3] / Math.max(1e-6, p[0] * Math.cos(a) + p[1] * Math.sin(a))));

/** Metal: claws, beads or a collar that follows the outline. aux.w = 1 marks it. */
function mountMesh(name, setting, fine) {
  const metal = (p, u = 0) => ({ p, uv: [0, u], aux: [0, 0, 0, 1] }), out = [];
  if (setting === 'bezel') {
    const n = fine ? 48 : 16, profile = [[-0.02, -0.34], [0.062, -0.06], [0.066, 0.045], [0.034, 0.075], [-0.012, 0.056], [-0.02, 0.0]];
    out.push(rings([profile.map(([r, z]) => Array.from({ length: n }, (_, k) => {
      const a = -(k / n) * Math.PI * 2, R = girdleAt(name, a) * (z < -0.2 ? 0.55 : 1) + r;
      return metal([R * Math.cos(a), R * Math.sin(a), z], z);
    })).reverse()]));
    return out;
  }
  const claws = name === 'pear' ? [90, 205, 335, 150, 30] : name === 'marquise' || name === 'oval' ? [55, 125, 235, 305, ...(name === 'marquise' ? [90, 270] : [])] : [45, 135, 225, 315];
  const sides = fine ? 10 : 5, beads = setting === 'beads';
  for (const angle of claws) {
    const a = angle * Math.PI / 180, R = girdleAt(name, a), c = [Math.cos(a), Math.sin(a)];
    const line = beads ? [[R + 0.05, -0.06, 0.05], [R + 0.045, 0.0, 0.062], [R + 0.03, 0.045, 0.05], [R + 0.02, 0.068, 0.02]] : [[R * 0.42, -0.5, 0.026], [R * 0.78, -0.24, 0.03], [R + 0.03, -0.03, 0.036], [R + 0.03, 0.035, 0.042], [R - 0.005, 0.078, 0.044], [R - 0.05, 0.098, 0.03]];
    const rows = line.map(([r, z, w], i) => {
      const p = line[Math.max(0, i - 1)], q = line[Math.min(line.length - 1, i + 1)], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d), t = beads ? [0, 1] : [d[0] / l, d[1] / l];
      return Array.from({ length: sides }, (_, k) => {
        const b = (k / sides) * Math.PI * 2, x = Math.cos(b) * w, y = Math.sin(b) * w; // x across the way in the r-z plane, y sideways
        return metal([(r + x * t[1]) * c[0] - y * c[1], (r + x * t[1]) * c[1] + y * c[0], z - x * t[0]], z);
      });
    });
    const [r, z] = line.at(-1);
    rows.push([metal([(r - (beads ? 0.01 : 0.028)) * c[0], (r - (beads ? 0.01 : 0.028)) * c[1], z + 0.012], z)]);
    out.push(rings([rows]));
  }
  return out;
}

function meshes(p) {
  const mount = p.setting !== 'none' && !isGrown(p.cut);
  return [combine([stoneMesh(p.cut, false), ...(mount ? mountMesh(p.cut, p.setting, true) : [])]), combine([stoneMesh(p.cut, false), ...(mount ? mountMesh(p.cut, p.setting, false) : [])]), combine([stoneMesh(p.cut, true), ...(mount && p.setting !== 'bezel' ? mountMesh(p.cut, 'beads', false) : [])])];
}

// ---- lamps: the small, hard lights of a jeweller's window. Without them a stone has nothing to sparkle with.

const LAMPS = /* wgsl */`
@group(0) @binding(0) var out: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(1) var<storage, read> lamps: array<vec4f>; // direction, size | colour, strength
fn cubeDir(face: u32, uv: vec2f) -> vec3f { let q = uv * 2.0 - 1.0;
  switch face { case 0u: { return normalize(vec3f(1.0, -q.y, -q.x)); } case 1u: { return normalize(vec3f(-1.0, -q.y, q.x)); } case 2u: { return normalize(vec3f(q.x, 1.0, q.y)); } case 3u: { return normalize(vec3f(q.x, -1.0, -q.y)); } case 4u: { return normalize(vec3f(q.x, -q.y, 1.0)); } default: { return normalize(vec3f(-q.x, -q.y, -1.0)); } } }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec2f(textureDimensions(out)); let d = cubeDir(id.z, (vec2f(id.xy) + 0.5) / n); var c = vec3f(0.0); let texel = 1.2 / n.x;
  for (var i = 0u; i < arrayLength(&lamps) / 2u; i++) { // every blur level is the exact blur of the lamps, not of the level before
    let L = lamps[i * 2u]; let C = lamps[i * 2u + 1u]; let s2 = L.w * L.w + texel * texel; c += C.rgb * C.w * (L.w * L.w / s2) * exp(-(1.0 - dot(d, L.xyz)) * 2.0 / s2 * 1.4);
  }
  textureStore(out, id.xy, id.z, vec4f(c, 1.0));
}`;

async function resources({ device, gpu, rng }) {
  const table = planeTable(), planes = gpu.buffer(table, 'uniform', 'gem planes'), random = rng(97), lamps = [], N = 64, MIPS = 7;
  for (let i = 0; i < N; i++) { // three rings of lamps overhead, a few low ones for the flashes at the edge
    const y = i < 40 ? 0.25 + 0.72 * ((i + 0.5) / 40) : -0.35 + 0.6 * ((i - 40) / 24), a = i * 2.39996 + random() * 0.8, r = Math.sqrt(1 - y * y), s = random(), warm = random();
    lamps.push(r * Math.cos(a), y, r * Math.sin(a), 0.022 + 0.05 * s * s, ...(warm < 0.45 ? [1, 0.86, 0.66] : warm < 0.8 ? [1, 0.98, 0.95] : [0.72, 0.86, 1]), (i < 40 ? 20 : 11) * (0.5 + random()) * (1.25 - s));
  }
  const size = 256, cube = gpu.texture('rgba16float', [size, size, 6], { usage: 'bind store', mips: MIPS, label: 'gem lamps' }), list = gpu.buffer(new Float32Array(lamps), 'storage'), pipe = await gpu.compute(LAMPS, 'gem lamps'), e = device.createCommandEncoder(), p = e.beginComputePass(), temp = [list];
  p.setPipeline(pipe);
  for (let m = 0; m < MIPS; m++) {
    p.setBindGroup(0, gpu.bind(pipe, [cube.createView({ dimension: '2d-array', baseMipLevel: m, mipLevelCount: 1 }), list]));
    p.dispatchWorkgroups(Math.ceil((size >> m) / 8), Math.ceil((size >> m) / 8), 6);
  }
  p.end();
  device.queue.submit([e.finish()]);
  device.queue.onSubmittedWorkDone().then(() => gpu.free(temp), () => {});
  return keepResources(device, [{ name: 'gemPlanes', kind: 'uniform', type: `array<vec4f, ${PLANE_COUNT}>`, resource: { buffer: planes } }, { name: 'gemLamps', kind: 'texture_cube', resource: cube.createView({ dimension: 'cube' }) }]);
}

/** 0.25 for strongly coloured stones to 0.8 for white ones. */
function exportClear(p) {
  const c = [p.colors].flat().slice(0, 3).map(color), strong = c.reduce((s, x) => s + (Math.max(...x) - Math.min(...x)) / Math.max(1e-3, ...x), 0) / c.length;
  return 0.8 - 0.55 * Math.min(1, strong * 1.4);
}

export default {
  type: 'gem',
  label: 'Gem',
  description: 'Cut stones with exact light paths: sparkle, fire and depth come from real refraction inside every facet.',
  count: 1600,
  motion: { bend: 26, bendDamping: 0.3, drag: 0.6, turn: 20 },
  params: {
    cut: { type: 'select', options: cutNames, default: 'brilliant', label: 'Cut', group: 'Stone', help: 'Shape of the stone. Hex crystal and raw are uncut.', rebuild: true },
    ior: { type: 'number', min: 1.2, max: 3, step: 0.001, default: 2.417, label: 'Light bending', group: 'Stone', help: 'Refractive index: glass 1.52, emerald 1.58, sapphire 1.77, diamond 2.42.' },
    fire: { type: 'number', min: 0, max: 0.4, step: 0.001, default: 0.1, label: 'Fire', group: 'Stone', help: 'How strongly white light splits into colours. Real diamond: 0.044.' },
    frost: amount('Frost', 'Stone', 0, 1, 'Unpolished, sugary surface.'),
    flaws: amount('Inclusions', 'Stone', 0, 1, 'Clouds, veils and gardens inside the stone.'),
    colors: palette('Stone colours', ['#ffffff'], 'Colour of light that has crossed the stone. Several colours spread over the form.'),
    pattern: { type: 'select', options: ['height', 'clouds', 'bands', 'random', 'around'], default: 'clouds', label: 'Pattern', group: 'Colour', help: 'How the colours are laid over the form.' },
    patternScale: amount('Pattern size', 'Colour', 1, 4, 'Higher: finer patches.', { min: 0.1 }),
    colorVariation: amount('Colour variety', 'Colour', 0.15, 1, 'How much neighbours differ.'),
    zoning: amount('Colour zoning', 'Colour', 0, 1, 'The colour changes from root to tip inside each stone.'),
    density: amount('Colour depth', 'Colour', 1, 5, 'Low: a hint of colour. High: dark and saturated.'),
    fluorescence: amount('Inner light', 'Colour', 0.15, 3, 'The stone answers light with its own, like ruby.'),
    painted: amount('Light in files', 'Light', 0, 1, 'For .glb files: how much of the light inside the stone is painted on its facets, as seen from the front. 0: plain coloured glass.', { hidden: true }),
    sparkle: amount('Sparkle', 'Light', 1, 3, 'Strength of the small lamps that flash in the facets.'),
    brilliance: amount('Brilliance', 'Light', 1.1, 3, 'How brightly the surroundings shine through the stone.'),
    glass: amount('Clearness', 'Light', 0.7, 1, 'How much of the real background is seen through the stone.'),
    iridescence: amount('Coating', 'Light', 0, 1, 'A thin film with colours that shift, as on mystic topaz.'),
    glow: { type: 'color', default: '#ffd9a0', label: 'Glow colour', group: 'Light', help: 'Light inside the stone when fields excite it.' },
    glowAmount: amount('Glow', 'Light', 1, 4, 'Strength of that light.'),
    setting: { type: 'select', options: ['none', 'prongs', 'beads', 'bezel'], default: 'none', label: 'Setting', group: 'Metal', help: 'Metal that holds each stone. Cut stones only.', rebuild: true },
    bed: { type: 'bool', default: true, label: 'Metal bed', group: 'Metal', help: 'Covers the form with metal between the stones.' },
    metal: { type: 'color', default: '#ffc36b', label: 'Metal colour', group: 'Metal', help: 'Gold, rose gold, platinum.' },
    metalRoughness: amount('Metal roughness', 'Metal', 0.2, 1, '0 mirror, 1 matte.', { min: 0.05 }),
    raise: amount('Height', 'Shape', 0.05, 1, 'How far the stones stand out of the form.', { min: -0.5 }),
    turn: amount('Turn variety', 'Shape', 0.12, 1, 'Random rotation of each stone.'),
    lean: amount('Lean', 'Shape', 0.03, 1, 'Random tilt, in radians.'),
    stretch: amount('Length', 'Shape', 1, 3, 'Longer or flatter stones.', { min: 0.3 }),
    irregular: amount('Irregularity', 'Shape', 0, 1, 'How much the proportions of the stones differ.'),
    fit: amount('Fit to space', 'Shape', 1, 1, 'Each stone is as wide as the space it has, like hand-set pavé. 0: all the same size.'),
    size: { type: 'number', min: 0.2, max: 4, step: 0.01, default: 1.04, label: 'Size', group: 'Shape', help: 'Size of one stone compared with the space it has.' },
    groups: { type: 'number', min: 0, max: 1, step: 0.01, default: 0, label: 'Large and small regions', group: 'Shape', help: 'Stones grow larger together in some places.' },
    variation: { type: 'number', min: 0, max: 0.9, step: 0.01, default: 0, label: 'Size variety', group: 'Shape', help: 'How much sizes differ.' },
  },
  presets: {
    diamond: { label: 'Diamond', description: 'Colourless brilliants with fire, in yellow gold.', params: {} },
    pigeonBlood: { label: 'Pigeon blood', description: 'Cushion rubies that glow from inside.', params: { cut: 'cushion', ior: 1.766, fire: 0.06, colors: ['#c4001c', '#ee0f30', '#dc0c44'], density: 1.1, fluorescence: 0.45, brilliance: 1.5, sparkle: 1.3, setting: 'beads', metal: '#ffc978', glow: '#ff5a3a', turn: 0.3, size: 1.08 } },
    kashmir: { label: 'Kashmir', description: 'Velvet blue ovals, cornflower to royal.', params: { cut: 'oval', ior: 1.766, fire: 0.06, colors: ['#0b2fe0', '#2066f0', '#4a96f5'], density: 0.95, fluorescence: 0.4, brilliance: 1.6, sparkle: 1.3, setting: 'beads', metal: '#efe9e2', glow: '#7fd4ff', turn: 1, size: 1.2 } },
    muzo: { label: 'Muzo', description: 'Emerald cut, deep green, with a garden inside.', params: { cut: 'emerald', ior: 1.577, fire: 0.035, colors: ['#008a3c', '#0cb45c', '#3ec46a'], density: 1.1, flaws: 0.4, fluorescence: 0.45, brilliance: 1.4, sparkle: 1.2, metal: '#ffc36b', glow: '#d8ff6a', turn: 0.05, size: 1.16 } },
    paraiba: { label: 'Paraiba', description: 'Neon lagoon drops.', params: { cut: 'pear', ior: 1.63, fire: 0.07, colors: ['#00c2b0', '#10d2ea', '#30e2a0'], density: 0.75, fluorescence: 1.2, brilliance: 1.5, sparkle: 1.3, metal: '#ffb9a0', glow: '#fff27a', turn: 0.25, size: 1.25 } },
    sunset: { label: 'Sunset', description: 'Princess squares from peach to hot pink.', params: { cut: 'princess', ior: 1.766, fire: 0.08, colors: ['#e01060', '#f2553e', '#f7a84e'], pattern: 'height', density: 0.7, fluorescence: 0.5, brilliance: 1.5, sparkle: 1.3, metal: '#f2a58a', glow: '#ffe08a', turn: 0.04, size: 1.12 } },
    mystic: { label: 'Mystic', description: 'Coated brilliants: green, magenta and gold that change as you move.', params: { ior: 1.8, fire: 0.09, colors: ['#8ef0d0', '#f7a8ff', '#ffe08a'], pattern: 'random', colorVariation: 0.5, density: 0.7, iridescence: 0.9, brilliance: 1.3, metal: '#4a4650', metalRoughness: 0.3, glow: '#ff8af0' } },
    carnival: { label: 'Carnival', description: 'Every colour of sapphire, sorted around the form.', params: { ior: 1.766, fire: 0.07, colors: ['#e8123c', '#f27a10', '#f2d21e', '#14b85a', '#0f8ff0', '#6a30f0', '#ee2f9c'], pattern: 'around', colorVariation: 0.08, density: 0.9, fluorescence: 0.55, brilliance: 1.5, sparkle: 1.3, setting: 'beads', metal: '#ffcf87', glow: '#ffffff' } },
    tourmaline: { label: 'Tourmaline rods', description: 'Tourmaline rods, green at the root and pink at the tip.', params: { fit: 0.3, cut: 'hex', ior: 1.63, fire: 0.06, colors: ['#16c264', '#ffd9a8', '#ff3f86'], zoning: 1, density: 0.36, fluorescence: 2.4, brilliance: 1.5, metal: '#8a4a3a', metalRoughness: 0.55, lean: 0.35, irregular: 0.55, variation: 0.45, size: 1.15, raise: -0.1, glow: '#ffd36b' } },
    goldenPoints: { label: 'Honey quartz', description: 'Clear golden points with burnt roots.', params: { fit: 0.3, cut: 'hex', ior: 1.545, fire: 0.06, colors: ['#b04a08', '#f2a01c', '#fff0b8'], zoning: 0.85, density: 0.5, fluorescence: 1.8, brilliance: 1.5, metal: '#8a4a20', metalRoughness: 0.6, lean: 0.5, irregular: 0.7, variation: 0.6, size: 1.25, stretch: 0.8, raise: -0.1, glow: '#ff7a2e' } },
    seaGlass: { label: 'Sea glass', description: 'Frosted, wave-worn pieces in bottle green, aqua and amber.', params: { fit: 0.3, cut: 'raw', ior: 1.52, fire: 0.02, frost: 0.75, colors: ['#1fae7a', '#6fe3dc', '#f4a63a', '#e9fff4'], pattern: 'random', colorVariation: 0.4, density: 1.0, fluorescence: 0.9, sparkle: 0.5, metal: '#e8d3ac', metalRoughness: 0.8, stretch: 0.7, irregular: 0.6, variation: 0.4, size: 1.15, glow: '#c8fff0' } },
    lavaGarnet: { label: 'Lava garnet', description: 'Raw garnet, black in the shade and burning orange against the light.', params: { fit: 0.3, cut: 'raw', ior: 1.79, fire: 0.06, colors: ['#a00c06', '#e03206', '#f88a12'], pattern: 'random', colorVariation: 0.3, density: 1.0, fluorescence: 1.0, brilliance: 1.8, sparkle: 1.6, metal: '#3a1c1c', metalRoughness: 0.5, irregular: 0.5, variation: 0.5, size: 1.25, glow: '#ffb02e', glowAmount: 2 } },
  },
  resources,

  common: /* wgsl */`
const GEM_HEX = 7.0; const GEM_RAW = 8.0;
/** The place of the stone in its unit space: turn, size along its axes, height above the form. */
struct GemPose { turn: vec4f, stretch: vec3f, lift: f32 }
fn gem_pose(u: UnitInfo) -> GemPose {
  var o: GemPose; let g = lm_sat(u.phase); let grown = P.cut > GEM_HEX - 0.5; let r = u.rnd * 2.0 - 1.0; let over = 1.0 + 0.3 * max(u.phase - 1.0, 0.0);
  // a stone starts as a small flat seed, comes up, and widens last
  let wide = smoothstep(0.0, 0.85, g) * over; let tall = smoothstep(0.08, 1.0, g) * over; let vary = 1.0 + P.irregular * 0.55 * vec3f(r.y, r.z, r.w + select(0.0, 0.35, grown));
  o.stretch = max(vec3f(wide, wide, mix(wide * 0.6, tall, select(0.5, 1.0, grown)) * P.stretch) * vary, vec3f(0.02)) * mix(1.0, u.room, P.fit);
  let spin = select(r.x * P.turn * PI, u.rnd.x * TAU, grown); let axis = normalize(vec3f(r.y, r.z, 0.0) + vec3f(1e-3, 0.0, 0.0)); let lean = P.lean * (0.4 + 0.6 * abs(r.w)) * select(1.0, 1.0 + 0.6 * u.seed, grown);
  // stones are stiff: movement rocks them in their seat
  let rock = vec3f(-u.bend.y, u.bend.x, 0.0) * 0.35; let a = min(length(rock), 0.6);
  o.turn = lm_qmul(lm_qaxis(select(vec3f(1.0, 0.0, 0.0), rock / max(a, 1e-5), a > 1e-4), a), lm_qmul(lm_qaxis(axis, lean), lm_qaxis(vec3f(0.0, 0.0, 1.0), spin))); o.lift = P.raise + 0.22 * lm_sat(u.heat) * select(1.0, 0.0, P.setting > 0.5); return o;
}
/** Position in the palette, from root (x) to tip (y). */
fn gem_tint(u: UnitInfo) -> vec2f {
  let q = u.home * P.patternScale; let height = u.rest.y * 0.5 + 0.5; let clouds = smoothstep(0.28, 0.72, lm_noiseTex(q * 0.36 + 0.31).x); var t = height;
  if (P.pattern > 3.5) { t = fract(atan2(u.rest.x, u.rest.y) / TAU * max(round(P.patternScale), 1.0) + 0.5); t = 1.0 - abs(t * 2.0 - 1.0); } else if (P.pattern > 2.5) { t = u.seed; } else if (P.pattern > 1.5) { t = 0.5 + 0.5 * sin((height * 8.0 + clouds * 2.0) * P.patternScale); } else if (P.pattern > 0.5) { t = clouds * 0.75 + height * 0.25; }
  t += (u.rnd.w - 0.5) * P.colorVariation + u.tint; return mix(vec2f(t), vec2f(0.0, 1.0) + (t - 0.5) * 0.3, P.zoning);
}
fn gem_color(t: f32, u: UnitInfo) -> vec3f { return mix(colorsAt(clamp(t, 0.0, 1.0)), u.color.rgb, u.color.a); }
`,
  /**
   * For .glb files: glass with the index, dispersion (KHR: 20 / Abbe number) and coating of the stone. Programs that rasterise have no
   * reflections inside, so a fully clear stone would only show the dark behind it: coloured stones keep most of their colour on the surface instead.
   * `painted` goes further: the real paths of light are followed once, for an eye in front of the stone, and stay on its facets as a picture.
   */
  pbr: (p) => ({ transmission: exportClear(p) * (1 - p.frost * 0.3) * (1 - (p.painted || 0)), ior: p.ior, dispersion: (p.fire / Math.max(0.05, p.ior - 1)) * 11.4, thickness: 0.6, film: p.iridescence, filmDepth: 430 }),
  parts: [
    {
      name: 'stones',
      kind: 'units',
      pass: 'refractive',
      cull: 'back',
      reach: 2.6,
      lodPixels: [260, 150],
      shadowLod: 2,
      meshes,
      wgsl: {
        common: GEM_TRACE + /* wgsl */`
var<private> gem_q: vec4f; var<private> gem_blur: f32; var<private> gem_at: vec3f; var<private> gem_scale: f32; var<private> gem_view: vec3f; var<private> gem_lit: f32; var<private> gem_metal: vec3f; var<private> gem_lamp: vec3f; var<private> gem_mounted: f32;
/** The surroundings with more contrast: a stone lives from it. Dim parts are pushed down, lamps stay. */
fn gem_sky(w: vec3f) -> vec3f { let c = lm_reflect(w, gem_blur); let l = lm_luma(c); return c * 1.25 * l * l / (l * l + 1.4) * 4.0 / (3.0 + l); }
fn gem_exit(d: vec3f, facet: vec3f, p: vec3f, bounce: u32) -> vec3f {
  let w = lm_rotate(gem_q, d); var c = gem_sky(w) * P.brilliance;
  // small lamps, and the key light as the disc it is
  c += textureSampleLevel(gemLamps, lm_linear, w, gem_blur * 6.0).rgb * gem_lamp; let s2 = lm_pow2(F.keyDir.w * 0.7 + gem_blur * 0.6); c += F.keyColor.rgb * gem_lit * P.sparkle * 16.0 * (lm_pow2(F.keyDir.w * 0.7) / s2) * exp(-(1.0 - dot(w, F.keyDir.xyz)) * 2.8 / s2);
  if (bounce < 4u) { for (var i = 0u; i < u32(F.lightInfo.x); i++) { let L = F.lights[i * 2u]; let v = L.xyz - gem_at; let d2 = dot(v, v); let fade = lm_pow2(lm_sat(1.0 - lm_pow2(d2 / (L.w * L.w)))); if (fade > 0.0) { c += F.lights[i * 2u + 1u].rgb * fade / (d2 + 0.05) * 5.0 * exp(-(1.0 - dot(w, v / sqrt(d2))) * 2.8 / (0.006 + gem_blur * gem_blur * 0.4)); } } }
  // whoever looks at a stone stands in its light: this is where the dark arrows of a brilliant come from
  c *= 1.0 - 0.82 * smoothstep(0.9, 0.985, dot(w, gem_view));
  // light that leaves through the back meets the metal, or what really stands behind
  let back = gem_mounted * select(smoothstep(-0.05, -0.35, facet.z), smoothstep(0.3, 0.0, p.z), P.cut > GEM_HEX - 0.5); if (back > 0.0) { c = mix(c, gem_metal * (0.12 + 0.6 * lm_irradiance(vec3f(0.0, 1.0, 0.0))), back * 0.9); }
  let through = P.glass * (1.0 - back) * smoothstep(0.15, 0.6, -dot(w, gem_view));
  if (through > 0.0) { let q = lm_screen(gem_at + lm_rotate(gem_q, p) * gem_scale + w * gem_scale * 1.2); let e = min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)); if (e > 0.0) { c = mix(c, textureSampleLevel(lm_scene, lm_linear, q.xy, 1.0 + gem_blur * 8.0).rgb, through * smoothstep(0.0, 0.08, e)); } }
  return min(c, vec3f(40.0));
}
`,
        vertex: /* wgsl */`
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  let g = gem_pose(u); v.pos = lm_rotate(g.turn, v.pos * g.stretch) + vec3f(0.0, 0.0, g.lift); v.nor = lm_rotate(g.turn, normalize(v.nor / g.stretch)); v.tan = lm_rotate(g.turn, v.tan);
}`,
        // half of the light goes through a stone: its shadow is a screen that the soft shadow filter blurs into grey
        coverage: /* wgsl */`
fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { if (F.jitter.w < 0.5 || s.aux.w > 0.5) { return 1.0; } return step(0.42, lm_noiseTex(s.local * 2.3 + u.rnd.xyz).w); }`,
        surface: /* wgsl */`
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  if (s.aux.w > 0.5) { s.color = P.metal; s.metal = 1.0; s.roughness = P.metalRoughness; s.cavity = mix(0.35, 1.0, smoothstep(-0.12, 0.04, s.uv.y)); s.scatter = 0.2; return; }
  let g = gem_pose(u);
  if (s.pixel <= 0.0) { // export: other programs refract at the surface only; they get the colour of the stone, polished faces, and light and dark from facet to facet as the reflections inside would give
    let T = gem_tint(u); let t = mix(T.x, T.y, lm_sat(s.local.z / 1.9)); let facet = lm_unrotate(lm_qmul(u.quat, g.turn), s.geo);
    let play = fract(sin(dot(round(facet * 64.0), vec3f(12.9898, 78.233, 37.719))) * 43758.547); let table = smoothstep(0.98, 1.0, facet.z); let grown = select(1.0, 0.45, P.cut > GEM_HEX - 0.5);
    s.color = min(pow(gem_color(t, u), vec3f(mix(0.75, 1.0, play * grown) * P.density + 0.2)) * mix(1.0, mix(0.3, 1.5, max(play, table * 0.55)), grown), vec3f(1.0)); s.roughness = 0.02 + 0.5 * P.frost; s.emissive = P.glow * P.glowAmount * u.heat * 0.4;
    if (P.painted > 0.0) {
      let turn = lm_qmul(u.quat, g.turn); let simple = u32(s.aux.x + 0.5); let head = gemPlanes[u32(P.cut + 0.5) * 2u + simple]; let cut = vec2u(vec2f(head.xy) + 0.5); let p = lm_unrotate(g.turn, s.local - vec3f(0.0, 0.0, g.lift)); let eye = normalize(vec3f(0.0, 0.0, 1.0) + facet * 1.6 * (1.0 - smoothstep(0.1, 0.5, facet.z)));
      let rootC = gem_color(T.x, u); let tipC = gem_color(T.y, u); let k = P.density * 1.15; let own = P.fluorescence * (lm_irradiance(vec3f(0.0, 1.0, 0.0)) * 0.16 + F.keyColor.rgb * 0.045); let bands = gem_bands(0.5);
      gem_q = turn; gem_blur = 0.03 + P.frost * 0.55; gem_at = u.pos; gem_scale = u.scale; gem_view = lm_rotate(turn, eye); gem_lit = 1.0; gem_metal = mix(P.metal, rootC, 0.5); gem_mounted = 1.0; gem_lamp = P.sparkle * vec3f(lm_luma(F.keyColor.rgb)) * 0.5;
      let light = gem_trace(cut, p, -eye, facet, g.stretch, vec3f(P.ior) + P.fire * bands[1], gem_weights(bands[0]), -log(clamp(rootC, vec3f(0.012), vec3f(1.0))) * k, -log(clamp(tipC, vec3f(0.012), vec3f(1.0))) * k, vec2f(-0.4 * g.stretch.z, 1.9 / g.stretch.z), rootC * own, tipC * own, 7u).color;
      let l = max(lm_luma(light), 1e-4); s.color = mix(s.color, min(light * 1.25 / (1.0 + 0.22 * l), vec3f(1.0)), P.painted); s.emissive += min(light * 0.22, vec3f(0.9)) * P.painted;
    }
    return; }
  let q = lm_qmul(u.quat, g.turn); let simple = u32(s.aux.x + 0.5); let head = gemPlanes[u32(P.cut + 0.5) * 2u + simple]; let cut = vec2u(vec2f(head.xy) + 0.5);
  // the camera ray in the space of the stone; facets are flat, so the normal of the mesh is the exact one
  let p = lm_unrotate(g.turn, s.local - vec3f(0.0, 0.0, g.lift)); let d = lm_unrotate(q, -s.view); let flat_n = lm_unrotate(q, s.geo); let pixels = 1.0 / max(s.pixel, 1e-5);
  let young = 1.0 - smoothstep(0.5, 1.0, u.phase); let frost = lm_sat(max(max(P.frost, young * 0.85), s.aux.y)); /* aux.y: a facet that was ground this moment and is not polished yet, see gem-live.js */ let noise = lm_ign(lm_screen(s.pos).xy * F.size.xy, F.jitter.z);
  var n = flat_n; let grain = lm_noiseTex(p * 2.7 + u.rnd.xyz * 7.0); let relief = select(0.0, 0.035, P.cut > GEM_HEX - 0.5) + 0.22 * frost;
  if (relief > 0.0) { // grown faces are gently uneven; frosted ones have a skin like sugar
    let soft = lm_noiseTex(p * vec3f(0.55, 0.55, 1.2) + u.rnd.zxy * 5.0); n = normalize(n + mix(vec3f(soft.x, soft.z, soft.x + soft.z - 0.5) - 0.5, vec3f(grain.x, grain.z, lm_noiseTex(p.zxy * 2.1 + 3.0).z) - 0.5, frost) * relief * smoothstep(0.3, 0.03, s.pixel * 6.0)); if (dot(n, d) > -0.02) { n = flat_n; } }
  let T = gem_tint(u); let rootColor = gem_color(T.x, u); let tipColor = gem_color(T.y, u); let k = P.density * 1.15; let thinA = -log(clamp(rootColor, vec3f(0.012), vec3f(1.0))) * k; let thinB = -log(clamp(tipColor, vec3f(0.012), vec3f(1.0))) * k;
  gem_q = q; gem_blur = lm_sat(s.pixel * 0.9 + frost * 0.55); gem_at = u.pos; gem_scale = u.scale; gem_view = s.view; gem_lit = 1.0; gem_metal = select(P.metal, mix(P.metal, sqrt(rootColor) * 1.3, 0.8), P.cut > GEM_HEX - 0.5); gem_mounted = select(0.0, 1.0, P.setting > 0.5 || P.bed > 0.5) * lm_sat(1.0 - u.free * 2.0); gem_lamp = P.sparkle * mix(vec3f(lm_luma(F.keyColor.rgb)), F.keyColor.rgb, 0.4) * 0.5;
  gem_lit = lm_shadow(s.pos, s.geo, noise * vec2f(97.0, 131.0));
  let bands = gem_bands(noise); let height = select(vec2f(-0.4, 1.9), vec2f(0.0, 0.62), P.cut > GEM_HEX - 0.5 && P.cut < GEM_RAW - 0.5); let mean = mix(rootColor, tipColor, 0.5);
  let own = P.fluorescence * (lm_irradiance(vec3f(0.0, 1.0, 0.0)) * 0.16 + F.keyColor.rgb * 0.045); let hot = P.glow * P.glowAmount * u.heat * 1.1; let bounces = select(select(select(3u, 4u, pixels > 14.0), 6u, pixels > 40.0), 9u, pixels > 130.0) - select(0u, 1u, LM_SAMPLES == 1); let one = pixels < select(26.0, 60.0, LM_SAMPLES == 1);
  let zone = vec2f(height.x * g.stretch.z, height.y / g.stretch.z); var light: vec3f;
  if (one) { light = gem_trace_small(cut, p, d, n, g.stretch, P.ior, thinA, thinB, zone, rootColor * own + hot, tipColor * own + hot, bounces); }
  else { light = gem_trace(cut, p, d, n, g.stretch, vec3f(P.ior) + P.fire * bands[1], gem_weights(bands[0]), thinA, thinB, zone, rootColor * own + hot, tipColor * own + hot, bounces).color; }
  if (P.flaws > 0.0) { // veils that catch light: brighter where lit, hazier behind
    let f = lm_noiseTex((p + d * 0.18) * vec3f(0.9, 0.9, 0.5) + u.rnd.yzw * 5.0); let h = lm_noiseTex((p + d * 0.42) * 1.7 + u.rnd.xyz * 9.0); let veil = lm_sat(0.55 * smoothstep(0.5, 0.85, f.x) + pow(1.0 - abs(h.x * 2.0 - 1.0), 14.0) * 0.45 * smoothstep(0.4, 0.7, f.z) + 0.7 * smoothstep(0.62, 0.85, h.x)) * P.flaws;
    light = mix(light, (mean * 0.75 + 0.06) * (lm_irradiance(normalize(s.nor + F.keyDir.xyz)) + F.keyColor.rgb * 0.16 * gem_lit), veil * 0.7);
  }
  // facet edges are never perfectly sharp: a fine worn line
  var line = 0.0; if (s.pixel < 0.02) { line = smoothstep(0.005 + s.pixel, 0.0, gem_edge(cut, p / g.stretch, normalize(flat_n * g.stretch))) * smoothstep(0.02, 0.004, s.pixel) * 0.16; }
  s.nor = lm_rotate(q, n); s.geo = lm_rotate(q, flat_n); s.color = mean * 0.55 * frost * frost; s.roughness = mix(0.1, 0.6, frost); s.scatter = 0.1;
  // the mirror on top is computed here: the engine widens highlights where normals change inside a pixel, which would fray every facet edge
  let c = lm_sat(dot(s.nor, s.view)); var mirror = gem_fresnel(vec3f(c), vec3f(1.0 / P.ior)); if (P.iridescence > 0.0) { mirror = mix(mirror, lm_pow2(1.15 - 0.3 * c) * 0.55 * lm_vivid(lm_film(c, 330.0 + 60.0 * grain.x + 190.0 * u.rnd.y), 1.35), P.iridescence); }
  let r = reflect(-s.view, s.nor); var top = mix(gem_sky(r), lm_reflect(r, gem_blur), 0.12) * 0.36 + textureSampleLevel(gemLamps, lm_linear, r, gem_blur * 6.0).rgb * gem_lamp * 0.6; let k2 = lm_pow2(F.keyDir.w + gem_blur * 0.6); top += F.keyColor.rgb * gem_lit * 30.0 * (lm_pow2(F.keyDir.w) / k2) * exp(-(1.0 - dot(r, F.keyDir.xyz)) * 2.8 / k2);
  s.specular = 0.0; s.cavity = 1.0; s.emissive = min(light * mix(1.0, 0.8, frost) + min(top * mix(1.0, 0.4, frost), vec3f(30.0)) * mirror + line * (0.4 + mean) * lm_irradiance(s.nor), vec3f(14.0));
}`,
      },
    },
    {
      name: 'bed',
      kind: 'surface',
      cull: 'back',
      when: (p, object) => p.bed && object.formNow?.mesh.indices.length > 0,
      wgsl: {
        coverage: 'fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { return 1.0 - step(0.04 + 0.2 * lm_noiseTex(s.local * 1.1).x, u.free); }',
        surface: /* wgsl */`
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let q = s.local / max(O.info2.y, 1e-4); let fine = smoothstep(0.35, 0.08, s.pixel / max(O.info2.y, 1e-4)); let a = lm_noiseTex(q * 0.31).x; let b = lm_noiseTex(q * 0.23 + 0.5).z;
  s.color = P.metal * (0.75 + 0.25 * a); s.metal = 1.0; s.roughness = lm_sat(P.metalRoughness + 0.12 * b); s.nor = normalize(s.nor + (vec3f(a, b, lm_noiseTex(q.zxy * 0.27).x) - 0.5) * 0.35 * fine); s.cavity = 0.55; s.scatter = 0.4; s.emissive = P.glow * u.heat * P.glowAmount * 0.15;
}`,
      },
    },
  ],
};
