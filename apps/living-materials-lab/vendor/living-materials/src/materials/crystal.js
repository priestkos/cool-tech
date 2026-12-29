// Crystal: real mineral solids with light travelling through them. Shapes come from crystal-shapes.js; here is how they
// grow, crowd each other, and what happens to a ray inside. After the shaders of Geode Heart, rebuilt for real time.
import { FIT } from './index.js';
import { fromPoints } from '../core/unitmesh.js';
import { extent, fans, LEVELS, MAX_CORNERS, MAX_FACES, pack, SPECIES, STRIDE, VARIANTS } from './crystal-shapes.js';

const KINDS = ['quartz', 'blades', 'cubes', 'needles', 'spikes', 'octahedra', 'garnets', 'stepped', 'mixed'];
const STEPS = 6; // treads of a stepped crystal

const palette = (label, colors, help) => ({ type: 'palette', default: colors, label, group: 'Colour', help });
const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });
const colour = (label, group, value, help) => ({ type: 'color', default: value, label, group, help });

let solids = null; // the packed shapes, the same for every stage
const shapes = (rng) => solids || (solids = pack(rng));

/** Farthest point of a crystal from its root, in unit space. */
const longest = (p) => 0.6 + (p.species === 'stepped' || p.species === 'cubes' || p.species === 'octahedra' || p.species === 'garnets' ? 2.6 * p.thickness : 1.25 * p.length + p.thickness * p.tip) * (1 + 1.9 * p.giants);

// Shared by the crystals and their glints.
const STONE = /* wgsl */`
/** One crystal of a unit: where it stands and which solid it is. Vertices and rays both ask here, so that they always agree. */
struct Stone { q: vec4f, root: vec3f, size: vec3f, shift: f32, base: u32, faces: u32, tops: u32, seed: u32, high: f32, thick: f32, kind: u32 }
fn stone(u: UnitInfo, piece: u32, level: u32) -> Stone {
  var o: Stone; let life = lm_state(u.id, 0u, LM_STATE); let h = lm_rand4(u.id * 8u + piece + 4096u); let h2 = lm_rand4(u.id * 8u + piece + 900001u); let main_ = piece == 0u;
  var kind = u32(P.species + 0.5); let stairs = kind == 7u;
  if (kind == 8u) { let x = fract(life.w * 7.0 + h.x * 0.35); kind = select(select(select(select(5u, 4u, x < 0.86), 2u, x < 0.68), 1u, x < 0.52), 0u, x < 0.34); }
  o.kind = kind; o.seed = lm_pcg(u.id * 8u + piece); let solid = kind * VARIANTS + (o.seed >> 8u) % VARIANTS; o.base = (solid * LEVELS + level) * STRIDE; let head = solidData[o.base]; o.faces = u32(head.x); o.tops = u32(head.y);
  // Growth of a mineral: a seed, then width, then length. All start alike; later the winners shoot up and the others stand still.
  // Each seed settles at its own moment, once there is ground under it.
  let first = mix(0.26, 0.5, h2.w); let g = max(u.phase - first, 0.0) / (1.0 - first); let rank = life.x; let late = smoothstep(0.35, 1.0, g); let r = mix(min(rank, 0.6), rank, late) * mix(1.0, 0.85, u.free);
  let wide = smoothstep(0.0, 0.16, g) * (0.4 + 0.6 * smoothstep(0.08, 0.62, g)); let tall = (0.10 + 0.90 * smoothstep(0.22, 1.0, g)) * (1.0 + 0.6 * max(g - 1.0, 0.0)); let slim = u.girth / max(P.fit, 1e-3);
  let turnover = 4.0 * u.morph * (1.0 - u.morph); // on the way between two forms the points dissolve and grow again
  var T = P.thickness * r * wide * mix(0.8, 1.2, h.y) * (1.0 - 0.12 * turnover); var L = P.length * pow(r, 1.12) * tall * mix(0.72, 1.15, h.x) * (1.0 - 0.5 * turnover); T = lm_within(T, slim * 0.8); L = lm_within(L, slim * 0.9); var lean = life.yz * P.fan + (h2.xy - 0.5) * 2.0 * P.disorder + vec2f(0.0, P.comb); var at = vec2f(0.0);
  let equant = kind == 2u || kind == 5u || kind == 6u;
  if (stairs) { // treads: each smaller and higher than the last, a little off centre like a spiral
    let k = f32(piece); let n = ${STEPS - 1}.0; T *= 1.5; let one = select(smoothstep(k / (n + 1.0), (k + 1.0) / (n + 1.0), g), 1.0, g >= 1.0); let w = T * (1.0 - 0.80 * k / n); let up = T * (0.55 + 0.30 * k) * mix(0.3, 1.0, one) * mix(0.75, 1.2, u.rnd.z); let q = lm_rand4(u.id + 77u);
    lean = life.yz * P.fan * 0.8 + (q.xy - 0.5) * 2.0 * P.disorder; at = vec2f(0.0); o.size = vec3f(w, w * mix(0.8, 1.0, q.z), max(up, 1e-4)); o.high = up; o.thick = w; let a = length(lean); let axis = vec3f(-lean.y, lean.x, 0.0) / max(a, 1e-4);
    let sway = vec2f(u.bend.x, u.bend.y) * 0.5; let b = length(sway); o.q = lm_qmul(lm_qmul(lm_qaxis(vec3f(-sway.y, sway.x, 0.0) / max(b, 1e-4), min(b, 1.0)), lm_qaxis(axis, min(a, 1.35))), lm_qaxis(vec3f(0.0, 0.0, 1.0), q.w * TAU)); o.root = lm_rotate(o.q, vec3f((q.xy - 0.5) * T * 0.5 * k / n, 0.0)) - vec3f(0.0, 0.0, T * 0.25); 
    o.root += lm_rotate(o.q, vec3f((q.zw - 0.5) * T, (k - 2.0) * T * 0.6)) * u.free; return o;
  }
  if (!main_) { let k = mix(0.30, 0.66, h.z); T *= k; L *= k * mix(0.7, 1.1, h.w); let a = f32(piece) * 2.4 + u.rnd.x * TAU; let d = vec2f(cos(a), sin(a)); at = d * (0.34 * wide + P.thickness * r * wide * 0.45); lean += d * mix(0.35, 0.85, h2.z); if (g < 0.4) { let late2 = smoothstep(0.12, 0.45, g); T *= late2; } }
  let a = length(lean); let turned = lm_qmul(lm_qaxis(vec3f(-lean.y, lean.x, 0.0) / max(a, 1e-4), min(a, 1.35)), lm_qaxis(vec3f(0.0, 0.0, 1.0), h.w * TAU));
  let sway = vec2f(u.bend.x, u.bend.y) * 0.6; let b = length(sway); o.q = lm_qmul(lm_qaxis(vec3f(-sway.y, sway.x, 0.0) / max(b, 1e-4), min(b, 1.1)), turned); T = max(T, 1e-4);
  if (equant) { let e = T * 1.28; o.size = vec3f(e); o.high = e; o.thick = e; o.root = vec3f(at, e * 0.42); }
  else if (kind == 4u) { o.size = vec3f(T, T, max(L, T)); o.high = o.size.z; o.thick = T * 0.7; o.root = vec3f(at, -0.12 * T); }
  else { let z = T * P.tip; o.size = vec3f(T, T, z); o.shift = max(L / z - 1.0, 0.12); o.high = z * (o.shift + 1.0); o.thick = T * select(1.0, 0.6, kind == 1u); o.root = vec3f(at, -0.12 * T); }
  // let go: a crystal turns around its middle, and the cluster breaks apart
  if (u.free > 0.0) { let up = lm_rotate(o.q, vec3f(0.0, 0.0, 1.0)); o.root += (-up * o.high * select(0.4, 0.0, equant) + (h2.xyz - 0.5) * vec3f(2.4, 2.4, 1.2) * select(1.0, 0.0, main_)) * smoothstep(0.0, 0.6, u.free); }
  return o;
}
fn face(st: Stone, k: u32) -> vec4f { var f = solidData[st.base + 1u + k]; if (k < st.tops) { f.w += f.z * st.shift; } return f; }

/** Height of the crowd around a crystal, in unit space. */
fn canopy() -> f32 { let k = P.species; return select(P.length * 0.62, P.thickness * 1.5, k == 2.0 || k == 5.0 || k == 6.0 || k == 7.0); }
`;

export default {
  type: 'crystal',
  label: 'Crystal',
  description: 'Mineral crystals that grow, crowd each other and carry light inside: quartz, blades, cubes, needles and more.',
  count: 14000,
  state: 1,
  motion: { bend: 26, bendDamping: 0.3, drag: 0.55, turn: 18 },
  params: {
    species: { type: 'select', options: KINDS, default: 'quartz', label: 'Species', group: 'Shape', help: 'The habit of the mineral: six-sided quartz, flat blades, cubes, fine needles, steep spikes, octahedra, garnets, stairs like bismuth, or a mix.', rebuild: true },
    fit: FIT,
    length: amount('Length', 'Shape', 2.6, 8, 'How far crystals reach out. Cubes, octahedra, garnets and stairs ignore it.', { min: 0.4 }),
    thickness: amount('Thickness', 'Shape', 0.6, 1.5, 'Radius of a crystal compared with the space it has.', { min: 0.08 }),
    tip: amount('Pointedness', 'Shape', 1, 4, 'How steeply quartz, blades and needles run to a point.', { min: 0.5 }),
    giants: amount('Giants', 'Shape', 0.6, 1, 'Some crystals win and grow far beyond their neighbours. 0: all alike.'),
    spray: amount('Spray size', 'Shape', 7, 20, 'How many crystals wide one fan is. Each fan has a centre with the tallest crystals.', { min: 2, step: 0.1 }),
    fan: amount('Fanning', 'Shape', 0.75, 2, 'How far crystals lean away from the centre of their fan.'),
    disorder: amount('Disorder', 'Shape', 0.35, 1.5, 'Random tilt.'),
    comb: amount('Lean along the form', 'Shape', 0.1, 1.2, 'Tilts all crystals the same way, along the flow of the form.'),
    cluster: { type: 'number', min: 1, max: 5, step: 1, default: 3, label: 'Crystals per cluster', group: 'Shape', help: 'Small ones grow from the foot of each crystal.', rebuild: true },
    colors: palette('Colours', ['#5a12a8', '#a13df0', '#ff6ad5', '#ffd0a0'], 'Blend across the form.'),
    pattern: { type: 'select', options: ['height', 'clouds', 'bands', 'mixed', 'sprays'], default: 'clouds', label: 'Pattern', group: 'Colour', help: 'How the colours are laid over the form. Sprays: each fan has its own.' },
    patternScale: amount('Pattern size', 'Colour', 1, 4, 'Higher: finer patches.', { min: 0.1 }),
    colorVariation: amount('Colour variety', 'Colour', 0.25, 1, 'How much neighbours differ.'),
    rootColor: colour('Root colour', 'Colour', '#ffffff', 'Colour of the stone near its foot.'),
    rootAmount: amount('Root colour amount', 'Colour', 0, 1, 'How far that colour climbs.'),
    coreColor: colour('Core colour', 'Colour', '#ff4f8b', 'Colour along the axis, as in watermelon tourmaline.'),
    coreAmount: amount('Core colour amount', 'Colour', 0, 1, 'How much of the inside has it.'),
    depth: amount('Colour depth', 'Colour', 1, 4, 'How strongly the stone colours light on its way through. Low: pale and clear.', { min: 0.05 }),
    rock: colour('Rock colour', 'Colour', '#2b1238', 'The ground the crystals stand on.'),
    brilliance: amount('Brilliance', 'Light', 1, 3, 'Brightness of the light that comes back out.'),
    dispersion: amount('Fire', 'Light', 0.45, 2, 'How far the stone splits light into colours.'),
    refraction: amount('Refraction', 'Light', 1.55, 2.4, 'How strongly light bends inside: 1.45 opal, 1.55 quartz, 2.4 diamond.', { min: 1.1 }),
    sparkle: amount('Sparkle', 'Light', 0.8, 3, 'Small lamps around the scene that flash in the facets.'),
    glints: amount('Star glints', 'Light', 0.35, 2, 'Soft stars where a tip catches the light.'),
    glow: colour('Glow colour', 'Light', '#ff9a5c', 'Light from the core of the crystals.'),
    glowAmount: amount('Glowing cores', 'Light', 0.12, 3, 'Light burning inside all the time.'),
    glowEvents: amount('Glow when excited', 'Light', 1, 4, 'How bright fields such as pulse and touch light the cores.'),
    metal: amount('Metal', 'Finish', 0, 1, 'Share of the crystals that are metal: 1 for pyrite, gold and bismuth.'),
    metalColor: colour('Metal colour', 'Finish', '#ffc861', 'Colour of the metal ones when only some are metal. At 1 the main colours are used.'),
    roughness: amount('Roughness', 'Finish', 0.07, 1, '0 polished, 1 frosted.', { min: 0.03 }),
    iridescence: amount('Iridescence', 'Finish', 0.18, 1, 'Rainbow film on the faces.'),
    milk: amount('Milkiness', 'Finish', 0.06, 1, '0 clear as glass, 1 opaque like opal and jade.'),
    bevel: amount('Worn edges', 'Finish', 0.35, 1, 'Width of the bright line along edges.'),
    striations: amount('Growth lines', 'Finish', 0.5, 2, 'Fine ridges across the faces.'),
    steps: amount('Stairs', 'Finish', 0, 1, 'Terraces that follow the outline of each face, as on fluorite and bismuth.'),
    veils: amount('Veils', 'Inside', 0.45, 1.5, 'Healed cracks with a rainbow shimmer.'),
    phantoms: amount('Phantoms', 'Inside', 0.25, 1, 'Ghosts of earlier tips: bands of colour under the point.'),
    rutile: amount('Rutile needles', 'Inside', 0, 1, 'Fine metal hairs caught in the stone.'),
    rutileColor: colour('Needle colour', 'Inside', '#ffc65c', 'Colour of those hairs.'),
    size: { type: 'number', min: 0.2, max: 4, step: 0.01, default: 1.1, label: 'Size', group: 'Shape', help: 'Size of one crystal compared with the space it has.' },
    variation: { type: 'number', min: 0, max: 0.9, step: 0.01, default: 0.2, label: 'Size variety', group: 'Shape', help: 'How much sizes differ.' },
    flex: { type: 'number', min: 0, max: 3, step: 0.01, default: 0.7, label: 'Sway', group: 'Motion', help: 'How far crystals rock at the root when something moves them.' },
  },
  presets: {
    amethyst: { label: 'Amethyst', description: 'Violet points on pale roots with a rose dawn between them.', params: { rootColor: '#ffd9ea', rootAmount: 0.45 } },
    molten: { label: 'Molten heart', description: 'Ruby and amber with fire burning in the cores.', params: { colors: ['#4a0a6e', '#b00a40', '#ea1f1c', '#ff9a1e'], pattern: 'clouds', patternScale: 1.3, rock: '#3a0a10', glow: '#ff7a1a', glowAmount: 0.6, giants: 1, veils: 0.6, rootColor: '#ffb03a', rootAmount: 0.45, iridescence: 0.08, spray: 9, length: 2.4 } },
    lagoon: { label: 'Lagoon', description: 'Aquamarine and sea glass, clear to the root, with coral lights.', params: { colors: ['#0a6be0', '#10bfe0', '#5ff5d0', '#fff0d0'], rock: '#0b3140', rootColor: '#eafff6', rootAmount: 0.6, depth: 0.7, glow: '#ff8f6b', length: 3.3, thickness: 0.5, iridescence: 0.1, sparkle: 1.2, phantoms: 0.4 } },
    emerald: { label: 'Emerald and gold', description: 'Deep green prisms, one in eight turned to gold.', params: { colors: ['#067a52', '#0fb85a', '#5fe07a', '#ffc93a'], colorVariation: 0.2, rock: '#0d2b20', metal: 0.13, glow: '#d8ff6a', depth: 1.3, milk: 0.1, rootColor: '#c8ffd8', rootAmount: 0.3, iridescence: 0.05, thickness: 0.68, length: 2.2, veils: 0.7 } },
    watermelon: { label: 'Watermelon tourmaline', description: 'Pink hearts inside green skins.', params: { colors: ['#10a868', '#52d98a', '#8fe8a8', '#ffb0c0'], pattern: 'height', coreColor: '#ff5a94', coreAmount: 0.55, rock: '#4a1c34', length: 2.3, thickness: 0.8, striations: 0.8, rootAmount: 0, depth: 1.3, glow: '#ff2468', glowAmount: 0.7, phantoms: 0.1, veils: 0.2, iridescence: 0.06 } },
    bismuth: { label: 'Bismuth', description: 'Metal stairs in oil-slick colours.', params: { species: 'stepped', colors: ['#e889b8', '#f0c070', '#6fd8c8', '#8f98f4'], pattern: 'sprays', metal: 1, iridescence: 0.72, steps: 0.8, roughness: 0.24, bevel: 0.6, rock: '#3b3550', thickness: 0.74, spray: 5, giants: 0.75, disorder: 0.45, glow: '#ffb35a', glowAmount: 0 } },
    pyrite: { label: 'Pyrite on slate', description: 'Golden cubes breaking out of blue rock.', params: { species: 'cubes', colors: ['#b8742a', '#e8b04a', '#ffdf8a', '#f0a884'], colorVariation: 0.4, metal: 1, iridescence: 0.12, steps: 0, striations: 2, roughness: 0.13, rock: '#17384e', thickness: 0.6, giants: 0.9, disorder: 0.6, glow: '#ff9c3a', glowAmount: 0, variation: 0.35 } },
    fluorite: { label: 'Fluorite', description: 'Mint, sky and violet cubes with ghosts of smaller cubes inside.', params: { species: 'cubes', colors: ['#5b2bc4', '#2f9fe0', '#3fe0a4', '#f4f08a'], pattern: 'sprays', depth: 1, steps: 0.35, phantoms: 0.8, rock: '#243048', thickness: 0.62, giants: 0.85, rootColor: '#ffffff', rootAmount: 0.15, coreColor: '#b05cff', coreAmount: 0.6, iridescence: 0.12, glow: '#8affd0', refraction: 1.44 } },
    citrine: { label: 'Honey and rutile', description: 'Golden quartz shot through with metal hairs.', params: { colors: ['#b3480e', '#f08a1a', '#ffc94d', '#fff0c0'], rutile: 1, rutileColor: '#ffd68a', rock: '#4a2414', depth: 0.75, glow: '#ff7a2a', glowAmount: 0.15, thickness: 0.72, length: 2.4, giants: 0.85, iridescence: 0.04, veils: 0.25, rootColor: '#fff6e0', rootAmount: 0.4 } },
    frost: { label: 'Frost', description: 'Needles of ice with a blue shadow and warm glints.', params: { species: 'needles', colors: ['#3f8fe8', '#a6dcff', '#ffffff', '#ffd9c8'], rock: '#1b3a66', length: 4.4, thickness: 0.26, depth: 0.55, cluster: 4, disorder: 0.6, fan: 1, giants: 0.55, sparkle: 1.6, dispersion: 0.9, glow: '#9fe8ff', glowAmount: 0.05, veils: 0.1, iridescence: 0.1, roughness: 0.05, refraction: 1.4 } },
    aura: { label: 'Aura quartz', description: 'Clear stone under a film of titanium: every face its own colour.', params: { colors: ['#25d0c8', '#8f7bff', '#ff6fa8', '#ffd45a'], pattern: 'mixed', iridescence: 0.95, depth: 0.45, rock: '#2c2650', rootColor: '#ffffff', rootAmount: 0.4, sparkle: 1.4, dispersion: 0.9, glow: '#ffe08a', length: 3 } },
    dogtooth: { label: 'Dogtooth', description: 'Steep teeth of coral and cream calcite.', params: { species: 'spikes', colors: ['#c42a4a', '#ff6a52', '#ffb48a', '#fff1d6'], pattern: 'clouds', milk: 0.35, length: 3.2, thickness: 0.62, rock: '#12474a', depth: 0.7, glow: '#ffd27a', iridescence: 0.04, roughness: 0.16, veils: 0.6, giants: 0.7 } },
    spinel: { label: 'Spinel', description: 'Hot pink and cobalt octahedra with the fire of diamond.', params: { species: 'octahedra', colors: ['#1c3fd0', '#e01f7a', '#ff5a4a', '#ffb36a'], pattern: 'sprays', refraction: 1.8, dispersion: 1.3, sparkle: 1.8, rock: '#141c46', thickness: 0.72, giants: 0.8, depth: 0.7, glow: '#ff6aa0', disorder: 0.8, iridescence: 0.05, veils: 0.1 } },
    ember: { label: 'Obsidian ember', description: 'Almost black outside, lava within.', params: { colors: ['#2a0f3a', '#5a1030', '#1b2a4a', '#7a2a18'], species: 'spikes', depth: 1.5, rock: '#160a12', glow: '#ff5a1a', glowAmount: 0.4, glowEvents: 2, bevel: 0.6, iridescence: 0.4, sparkle: 0.5, length: 3.4, thickness: 0.6, giants: 0.85 } },
    kyanite: { label: 'Kyanite', description: 'Flat cobalt blades with teal edges on a cream ground.', params: { species: 'blades', colors: ['#0a2fb0', '#1c78f0', '#38d6d8', '#ffe2b8'], colorVariation: 0.35, rock: '#5a4030', length: 3.2, thickness: 0.78, striations: 1.6, depth: 1.1, comb: 0.35, fan: 1.1, giants: 0.8, spray: 6, glow: '#ffb070', veils: 0.3, phantoms: 0.35, iridescence: 0.08 } },
    treasure: { label: 'Treasure', description: 'Every species at once: ruby, turquoise, gold and lime.', params: { species: 'mixed', colors: ['#d4145a', '#ff8a2a', '#18c2b0', '#c6e84a'], pattern: 'sprays', metal: 0.1, rock: '#3a1238', glow: '#ffd05a', giants: 0.8, spray: 6, veils: 0.4 } },
  },

  resources: async ({ gpu, rng }) => [{ name: 'solidData', kind: 'storage', type: 'array<vec4f>', resource: gpu.buffer(shapes(rng), 'storage', 'crystal shapes') }],

  // Who wins: crystals belong to fans. Near the centre of a fan they tower, towards its border they lean away and stay small.
  update: /* wgsl */`
fn update(q: ptr<function, Unit>, s: Sim, reset: bool) {
  let spacing = U.motion2.x / max(P.size, 0.01); let p = s.home / (spacing * P.spray); let i = floor(p); let f = p - i; var best = 9.0; var way = vec3f(0.0); var who = 0u;
  for (var k = 0; k < 27; k++) { let o = vec3f(f32(k % 3) - 1.0, f32((k / 3) % 3) - 1.0, f32(k / 9) - 1.0); let h = lm_cell(vec3i(i + o)); let r = f - (o + 0.12 + 0.76 * vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) / 1023.0); let d = dot(r, r); if (d < best) { best = d; way = r; who = h; } }
  let a = lm_a[s.id]; let b = lm_b[s.id]; let k = (*q).morph; let nor = normalize(mix(a.nor, b.nor, k) + 1e-5); let tan = normalize(mix(a.tan, b.tan, k) + vec3f(1e-5, 0.0, 0.0));
  let flat_ = way - nor * dot(way, nor); let d = length(flat_); let side = lm_unrotate(lm_frame(tan, nor), flat_).xy / max(d, 1e-4); let luck = lm_rand(who, 4u);
  let small = mix(0.55, 1.1, s.rnd.x * s.rnd.x); let win = smoothstep(0.72, 0.12, length(way) * mix(0.75, 1.5, s.rnd.y)) * smoothstep(0.1, 0.3, luck);
  let goal = vec4f(mix(small, mix(1.9, 3.1, luck) * mix(1.0, 0.45, s.rnd.y), win * P.giants), side * smoothstep(0.0, 0.75, d) * 1.15, lm_rand(who, 7u));
  var e = lm_extraOut[s.id * LM_STATE]; if (reset) { e = goal; } let w = mix(e.w, goal.w, 1.0 - exp(-s.dt * 9.0)); lm_extraOut[s.id * LM_STATE] = vec4f(mix(e.xyz, goal.xyz, 1.0 - exp(-s.dt * 6.0)), w);
}`,

  // shared by all parts
  common: /* wgsl */`
const VARIANTS = ${VARIANTS}u; const LEVELS = ${LEVELS}u; const STRIDE = ${STRIDE}u; const FACES = ${MAX_FACES}u; const CORNERS = ${MAX_CORNERS}u;
fn hue(u: UnitInfo) -> vec3f {
  let q = u.home * P.patternScale; let clouds = lm_noiseTex(q * 0.42 + 0.31).x; let fine = lm_noiseTex(q * 0.9 + 0.7).x; let height = u.rest.y * 0.5 + 0.5; var t = height; let own = lm_state(u.id, 0u, LM_STATE).w;
  if (P.pattern > 3.5) { t = own * 0.8 + height * 0.2; }
  else if (P.pattern > 2.5) { t = smoothstep(0.28, 0.72, clouds) * 0.65 + fine * 0.35; t = floor(t * 4.0 + fine * 0.6) / 4.0; }
  else if (P.pattern > 1.5) { t = 0.5 + 0.5 * sin((height * 9.0 + clouds * 5.0) * P.patternScale); }
  else if (P.pattern > 0.5) { t = height * 0.45 + smoothstep(0.3, 0.7, clouds) * 0.6 - 0.02; }
  t += (u.seed - 0.5) * P.colorVariation * 0.8 + u.tint; let c = colorsAt(clamp(t, 0.0, 1.0)); return mix(c, u.color.rgb, u.color.a);
}`,
  parts: [
    {
      name: 'crystals',
      kind: 'units',
      reach: longest,
      // what counts is the radius in pixels: full detail above 12, a simpler solid down to 4
      lodPixels: (p) => [12, 4].map((px) => (px * 2 * longest(p)) / Math.max(p.thickness, 0.12)),
      shadowLod: 2,
      cull: 'back',
      meshes: (p, { quality, rng }) => {
        const data = shapes(rng), pieces = p.species === 'stepped' ? STEPS : Math.round(p.cluster), low = quality === 'low';
        return [low ? 1 : 0, 1, 2].map((level, i) => fans(level, p.species === 'stepped' ? pieces : Math.max(1, i > 1 ? pieces - 1 : pieces), ...extent(data, level)));
      },
      wgsl: {
        common: STONE,
        vertex: /* wgsl */`
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  let f = u32(v.aux.x); let st = stone(u, u32(v.aux.z), u32(v.aux.w)); let c = solidData[st.base + 1u + FACES + f * CORNERS + u32(v.aux.y)]; let n = solidData[st.base + 1u + f].xyz;
  var p = c.xyz; p.z += c.w * st.shift; v.pos = st.root + lm_rotate(st.q, p * st.size); v.nor = lm_rotate(st.q, normalize(n / st.size + vec3f(0.0, 0.0, 1e-6))); v.tan = lm_rotate(st.q, vec3f(0.0, 0.0, 1.0));
}`,
        surface: /* wgsl */`
/** Light that reaches an exit of the stone from outside: the sky with its lamps, or, low down, the neighbours. */
struct Around { near: vec3f, place: vec3f, mate: vec3f, sun: vec3f, sharp: f32, roof: f32, quat: vec4f, loose: f32 }
fn outside(A: Around, st: Stone, d: vec3f, z: f32) -> vec3f {
  let du = lm_rotate(st.q, d); let dw = lm_rotate(A.quat, du); let deep = max(1.0 - z / A.roof, 0.0);
  let open = max(smoothstep(-0.12, 0.3, du.z) * exp(-deep * 1.3 / (max(du.z, 0.0) + 0.3)), A.loose);
  var c = lm_reflect(dw, 0.10); c = mix(vec3f(lm_luma(c)), c, 0.62); let k = max(dot(dw, F.keyDir.xyz), 0.0);
  // the key light and a ring of small lamps, as a jeweller lights a window; all of them wide enough never to alias
  let a = abs(dw); let lamps = max(max(dot(a, vec3f(0.5774)), dot(a, vec3f(0.0, 0.5257, 0.8507))), max(dot(a, vec3f(0.5257, 0.8507, 0.0)), dot(a, vec3f(0.8507, 0.0, 0.5257))));
  c += A.sun * (pow(k, A.sharp) * 3.2 + P.sparkle * 1.15 * pow(lamps, A.sharp * 3.0)); 
  if (open > 0.98) { return c; }
  // the neighbours, seen through the stone: bright faces, dark gaps, some of another colour
  let v = lm_noiseTex((A.place + du * 1.1 + vec3f(0.0, 0.0, z * 0.6)) * 0.17); let faces_ = smoothstep(0.62, 0.2, v.y); let crowd = mix(A.near, A.mate, smoothstep(0.45, 0.62, v.x)) * (0.05 + 2.5 * faces_ * faces_ * faces_) * (0.25 + 0.75 * smoothstep(-0.7, 0.4, du.z));
  return mix(crowd, c, open);
}
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let level = u32(s.aux.w + 0.5); let fi = u32(s.aux.x + 0.5); let st = stone(u, u32(s.aux.z + 0.5), level); let tint0 = hue(u); let hs = lm_rand4(st.seed);
  if (s.pixel <= 0.0) { s.color = tint0; s.roughness = max(P.roughness, 0.1); s.metal = step(0.999, P.metal); return; } // export: no view to trace from
  let local = s.local - st.root; let pl = lm_unrotate(st.q, local); let ld = lm_unrotate(st.q, lm_unrotate(u.quat, -s.view)); let pc = pl / st.size; let T = st.thick; let px = s.pixel; let inPixels = T / px;
  let own = face(st, fi); let n1 = normalize(own.xyz / st.size); let rise = lm_sat(pl.z / max(st.high, 1e-4));
  // distance to the nearest edge of this face, measured on the face
  var edge = 1e9; var n2 = n1; for (var k = 0u; k < st.faces; k++) { if (k == fi) { continue; } let f = face(st, k); let m = f.xyz / st.size; let len = length(m); let mn = m / len; let c = dot(mn, n1); if (c > 0.996) { continue; } let e = (f.w - dot(f.xyz, pc)) / len / sqrt(max(1.0 - c * c, 0.01)); if (e < edge) { edge = e; n2 = mn; } }
  // worn edges are gone before they get thinner than a pixel
  edge = max(edge, 0.0); let bw = max(P.bevel * T * 0.16 * (0.25 + lm_noiseTex(pc * 0.35 + hs.xzy).z), 1e-6); let worn = lm_pow2(lm_sat(1.0 - edge / bw)) * smoothstep(1.6, 4.2, bw / px); var n = normalize(mix(n1, n2, 0.5 * worn));
  // relief: ridges across prism faces, terraces along the outline, a soft unevenness that bends reflections
  let near = smoothstep(3.0, 12.0, inPixels); if (near > 0.0) {
    let lines = 26.0 / T; let show = P.striations * smoothstep(0.24, 0.06, px * lines / 6.28); if (show > 0.0 && fi >= st.tops) {
      // ridges run around a prism; on a cube they turn a quarter from each face to the next, as on pyrite
      var way = vec3f(0.0, 0.0, 1.0); if (st.kind == 2u && fi < 6u) { way = normalize(face(st, ((fi / 2u + 1u) % 3u) * 2u).xyz); }
      let w = dot(pl, way) * lines + hs.x * 40.0; n = normalize(n + way * (sin(w + 2.0 * sin(w * 0.31)) * 0.6 + sin(w * 0.43 + 1.7) * 0.6) * 0.055 * show); }
    let wavy = lm_noiseTex(pc * vec3f(0.11, 0.11, 0.06) + hs.xyz).xz - 0.5; let t1 = normalize(cross(n1, vec3f(0.37, 0.61, 0.7))); n = normalize(n + (t1 * wavy.x + cross(n1, t1) * wavy.y) * 0.11 * near);
  }
  var tread = 0.0; if (P.steps > 0.0) { let f = 5.0 / T; let w = edge * f + 1.1 * (lm_noiseTex(pc * 0.12 + hs.yzx).x - 0.5); let show = P.steps * smoothstep(0.15, 0.05, px * f) * select(1.0, 0.35, st.kind == 7u); let r = fract(w); let riser = smoothstep(0.72, 0.8, r) * smoothstep(1.0, 0.93, r); tread = (hash1(floor(w), hs.w) - 0.5) * show; let out = normalize(n2 - n1 * dot(n2, n1) + 1e-5); n = normalize(n + out * riser * 0.6 * show); }
  let facing = dot(n, ld); if (facing > -0.1) { n = normalize(n - ld * (facing + 0.1)); }
  s.nor = lm_rotate(u.quat, lm_rotate(st.q, n)); s.roughness = P.roughness + 0.05 * hs.y + worn * 0.08; s.specular = 1.25; let roof = canopy();
  let clear = smoothstep(-0.05, 0.85, s.local.z / roof); s.cavity = mix(mix(0.22, 1.0, clear), 1.0, u.free); let film = P.iridescence * mix(0.55, 1.0, hs.z); s.film = film; s.filmDepth = 280.0 + 300.0 * hs.w + 160.0 * rise + 60.0 * f32(fi % 3u) + tread * 420.0;
  let heat = u.heat * P.glowEvents; let hot = P.glow * (P.glowAmount + heat);
  if (P.metal > 0.001 && u.rnd.y <= P.metal) {
    let ore = select(P.metalColor * mix(vec3f(0.8), tint0 + 0.3, 0.25), tint0, P.metal > 0.999);
    s.metal = 1.0; s.color = min(ore * (1.0 + 0.5 * tread) * mix(0.55 + 0.45 * ore, vec3f(1.0), clear), vec3f(1.0)); s.film = P.iridescence; s.roughness = max(s.roughness, 0.12); s.scatter = 0.75;
    let glowBack = lm_irradiance(s.nor) + F.keyColor.rgb * 0.05; let back = lm_unrotate(u.quat, reflect(-s.view, s.nor)); let mirrored = smoothstep(0.62, 0.16, lm_noiseTex((s.local * 0.3 + back * 1.9) * 0.15 + hs.xyz).y); // neighbours in the mirror: bright faces and dark gaps
    s.emissive = s.color * mix(vec3f(lm_luma(glowBack)), glowBack, 0.5) * (0.05 + 1.1 * mirrored * mirrored) * s.cavity + hot * (0.75 * lm_pow2(1.0 - rise) + 0.35 * worn * heat); return;
  }
  // ---- inside the stone: one ray, bouncing between the faces, split into colours wherever it leaves
  let vivid = lm_vivid(tint0, 1.12); let pale = 0.985; let deep = P.depth * 0.8; let sigma = -log(clamp(vivid, vec3f(0.012), vec3f(pale))) * deep; let sigmaRoot = -log(clamp(P.rootColor, vec3f(0.012), vec3f(pale))) * deep; let sigmaCore = -log(clamp(P.coreColor, vec3f(0.012), vec3f(pale))) * deep;
  let uv = lm_screen(s.pos).xy; let ao = mix(1.0, textureSampleLevel(lm_aoMap, lm_linear, uv, 0.0).r, F.env.w); let shadowAt = (F.shadowVP * vec4f(s.pos + s.geo * F.shadow.x * 2.0, 1.0)).xyz; let lit = mix(1.0, textureSampleCompareLevel(lm_shadowMap, lm_compare, vec2f(shadowAt.x, -shadowAt.y) * 0.5 + 0.5, shadowAt.z - 0.002), F.shadow.w);
  let sky = lm_irradiance(s.nor); let sun = F.keyColor.rgb; var A: Around; A.quat = u.quat; A.roof = roof; A.loose = smoothstep(0.1, 0.6, u.free); A.sun = sun * mix(0.25, 1.0, lit); A.sharp = mix(26.0, 90.0, smoothstep(4.0, 40.0, inPixels));
  var around = sky * 0.6 + sun * 0.2 * mix(0.3, 1.0, lit); around = mix(vec3f(lm_luma(around)), around, 0.45); A.near = vivid * around + hot * 0.05; A.place = u.home / max(O.info2.y, 1e-4) + st.root; let other = colorsAt(fract(hs.x + 0.37)); A.mate = mix(mix(vivid, other, 0.55), u.color.rgb, u.color.a) * around + hot * 0.05;
  var d = refract(ld, n, 1.0 / P.refraction); var o = pc; var through = vec3f(1.0); var light = vec3f(0.0); var core = 0.0; let bounces = select(select(3, select(4, 6, level == 0u && inPixels > 14.0), inPixels > 5.0), 2, LM_SAMPLES == 1 && inPixels < 30.0); let fine = level == 0u && inPixels > 9.0;
  let split = P.dispersion * 0.045; let crack = normalize(hs.xyz - vec3f(0.5, 0.5, 0.35)); let crackAt = crack.z * (0.25 + 0.5 * hs.w) * st.high / st.size.z;
  for (var b = 0; b < bounces; b++) {
    let dc = d / st.size; var t = 1e9; var hit = 0u; for (var k = 0u; k < st.faces; k++) { let f = face(st, k); let dn = dot(f.xyz, dc); if (dn > 1e-5) { let x = (f.w - dot(f.xyz, o)) / dn; if (x < t) { t = x; hit = k; } } } t = max(t, 0.0);
    let q = o + dc * t; let mid = (o + q) * 0.5; let h = lm_sat(mid.z * st.size.z / st.high); let run = t / T;
    // colour zones: root, core, and the outlines of earlier tips
    let ta = clamp(-dot(o.xy, dc.xy) / max(dot(dc.xy, dc.xy), 1e-5), 0.0, t); let axis = o + dc * ta; let off = dot(axis.xy, axis.xy);
    var sg = mix(sigma, sigmaRoot, lm_sat(P.rootAmount * 1.7 * (1.0 - h) - 0.35 * h)); sg = mix(sg, sigmaCore, P.coreAmount * exp(-off * 4.5));
    if (fine && P.phantoms > 0.0 && b < 2) { var under = -1e9; for (var k = 0u; k < max(st.tops, 1u); k++) { let f = face(st, k); under = max(under, dot(f.xyz, mid) - f.w); } sg *= mix(1.0, 0.25 + 1.6 * smoothstep(-0.5, 0.6, sin(under * (9.0 + 5.0 * hs.x) + hs.y * 6.0)), P.phantoms); }
    let before = through; through *= exp(-sg * run);
    let toward = 1.0 - lm_sat(axis.z * st.size.z / st.high); core += lm_luma(before) * exp(-off * 7.0) * toward * toward * toward;
    if (fine && b < 3) {
      if (P.veils > 0.0 && hs.x > 0.25) { let across = dot(crack, dc); let tv = (crackAt - dot(crack, o)) / across; if (tv > 0.0 && tv < t) { let v = o + dc * tv; let c1 = lm_noiseTex(v * 0.21 + hs.zxy); let c2 = lm_noiseTex(v * vec3f(0.9, 0.9, 0.55) + c1.x * 0.35 + hs.yzx); let wisp = smoothstep(0.48, 0.74, c1.x) * (0.06 + 0.9 * pow(1.0 - abs(2.0 * c2.z - 1.0), 7.0)); light += before * wisp * P.veils * mix(vec3f(0.75), lm_film(abs(dot(crack, d)), 340.0 + 260.0 * c2.x) * 1.5, 0.6) * (sky + sun * 0.22 * lit) * 0.85; through *= 1.0 - 0.3 * wisp * P.veils; } }
      if (P.rutile > 0.0) { for (var j = 0u; j < 8u; j++) { let r = lm_rand4(st.seed + j * 131u + 9u); if (r.w > P.rutile * 1.1) { continue; } let foot = vec3f((r.xy - 0.5) * 0.9, 0.0); let dir = normalize(vec3f((r.zx - 0.5) * 0.9, st.high / st.size.z)); // nearest distance between the ray and a hair
        let w0 = o - foot; let bb = dot(dc, dir); let aa = dot(dc, dc); let dd = dot(dc, w0); let ee = dot(dir, w0); let den = max(aa - bb * bb, 1e-5); let tr = clamp((bb * ee - dd) / den, 0.0, t); let g = w0 + dc * tr; let along = dot(g, dir); let gap = length(g - dir * along) * T; let thin = mix(0.004, 0.012, r.z * r.z) * T; let w = max(thin, px * 0.7); let hair = smoothstep(w, w * 0.35, gap) * thin / w * step(0.0, along) * step(along, st.high / st.size.z * mix(0.5, 0.95, r.y));
        light += before * hair * P.rutileColor * (sky * 1.4 + sun * lit * (0.2 + 2.6 * pow(abs(sin(along * 2.0 + r.x * 20.0 + d.x * 3.0)), 6.0))); through *= 1.0 - hair * 0.9; } }
    }
    let wall = normalize(face(st, hit).xyz / st.size); let up = (st.root + lm_rotate(st.q, q * st.size)).z; var keep = vec3f(1.0); var gone = vec3f(0.0);
    let e1 = P.refraction - split; let e2 = P.refraction; let e3 = P.refraction + split * 1.25; let r1 = refract(d, -wall, e1); let r2 = refract(d, -wall, e2); let r3 = refract(d, -wall, e3); let f0 = lm_pow2((e2 - 1.0) / (e2 + 1.0));
    if (dot(r1, r1) > 0.5) { let fr = f0 + (1.0 - f0) * pow(1.0 - lm_sat(dot(r1, wall)), 5.0); keep.r = fr; gone.r = outside(A, st, r1, up).r; }
    if (dot(r2, r2) > 0.5) { let fr = f0 + (1.0 - f0) * pow(1.0 - lm_sat(dot(r2, wall)), 5.0); keep.g = fr; gone.g = outside(A, st, r2, up).g; }
    if (dot(r3, r3) > 0.5) { let fr = f0 + (1.0 - f0) * pow(1.0 - lm_sat(dot(r3, wall)), 5.0); keep.b = fr; gone.b = outside(A, st, r3, up).b; }
    light += through * (1.0 - keep) * gone; through *= keep; if (max(through.r, max(through.g, through.b)) < 0.02) { break; } d = normalize(reflect(d, wall)); o = q;
  }
  light += through * A.near * 0.6; // what is still travelling when we stop looking ends in the crowd
  let body = mix(vivid * vivid * 0.7 + vivid * 0.3, vivid, rise); let milk = lm_sat(P.milk); 
  // the crowd as a whole still has a bright and a dark side, or the form would drown in its own glitter
  let turned = dot(lm_rotate(u.quat, vec3f(0.0, 0.0, 1.0)), F.keyDir.xyz); let sided = mix(mix(0.42, 1.0, lit) * mix(0.5, 1.3, smoothstep(-0.7, 0.75, turned)), 1.0, A.loose);
  light *= P.brilliance * sided * mix(0.4 + 0.6 * ao, 1.0, A.loose) * mix(0.16, 1.22, max(smoothstep(-0.05, 1.35, s.local.z / roof), A.loose * 0.8)); light = light / (1.0 + lm_luma(light) * 0.06);
  // very small on screen: hold on to the mean, or the crowd would boil
  let mean = body * (sky * 0.75 + sun * 0.3 * lit) * s.cavity * sided; light = mix(light, mean, smoothstep(4.5, 1.2, inPixels) * 0.65);
  let see = 1.0 - lm_pow2(1.0 - lm_sat(dot(s.nor, s.view))) * 0.35;
  s.color = body * (0.10 + milk * 0.75); s.scatter = 0.6 * (1.0 - 0.8 * A.loose); s.emissive = light * see * (1.0 - milk * 0.72) + worn * (vivid * 0.6 + 0.08) * (sky + sun * 0.15 * lit) * s.cavity * 0.4 + hot * (core * 1.9 + 0.03 + 0.35 * worn * lm_sat(heat));
}
fn hash1(x: f32, seed: f32) -> f32 { return fract(sin(x * 12.9898 + seed * 78.233) * 43758.5453); }`,
      },
    },
    {
      name: 'glints', // soft stars on tips that throw the key light back at the camera; they swell and fade, never blink
      kind: 'units',
      reach: longest,
      blend: 'add',
      unlit: true,
      shadow: false,
      when: (p) => p.glints > 0,
      meshes: () => [fromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ p: [x, y, 0], uv: [x, y] })), [0, 1, 2, 0, 2, 3])],
      wgsl: {
        common: STONE,
        vertex: /* wgsl */`
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  let st = stone(u, 0u, 1u); let tip = st.root + lm_rotate(st.q, vec3f(0.0, 0.0, st.high * 0.96)); let world = u.pos + lm_rotate(u.quat, tip * u.scale); let view = normalize(F.cam.xyz - world); var flash = 0.0;
  for (var k = 0u; k < min(st.faces, 5u); k++) { let n = lm_rotate(u.quat, lm_rotate(st.q, normalize(solidData[st.base + 1u + k].xyz / st.size))); flash = max(flash, pow(max(dot(reflect(-view, n), F.keyDir.xyz), 0.0), 70.0) * smoothstep(0.0, 0.2, dot(n, view))); }
  let lucky = smoothstep(0.45, 0.9, u.rnd.x); let on = smoothstep(0.12, 0.9, flash) * lucky * smoothstep(0.5, 1.0, u.phase) * P.glints; let reachOf = (0.5 + 1.1 * st.thick) * u.scale; let px = lm_pixel(world);
  let size = clamp(reachOf * 2.0, 7.0 * px, 70.0 * px) * sqrt(min(on, 1.5)); if (on < 0.004) { v.pos = tip; v.aux = vec4f(0.0); return; }
  let at = world + view * u.scale * 0.35 + (F.right.xyz * v.uv.x + F.up.xyz * v.uv.y) * size; v.pos = lm_unrotate(u.quat, at - u.pos) / u.scale; v.aux = vec4f(on, 0.0, 0.0, 0.0);
}`,
        surface: /* wgsl */`
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let p = s.uv; let r = length(p); let fall = lm_pow2(max(1.0 - r, 0.0)); let ray = max(exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 3.0), exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.0));
  s.emissive = F.keyColor.rgb * mix(vec3f(1.0), hue(u), 0.25) * s.aux.x * fall * (exp(-r * r * 60.0) * 1.8 + ray * 0.8 + 0.05 * exp(-r * r * 6.0));
}`,
      },
    },
    {
      name: 'rock', // what the crystals stand on: dark, grainy, lit through the cracks when they glow
      kind: 'surface',
      shadow: false,
      cull: 'back',
      wgsl: {
        vertex: 'fn vertex(v: ptr<function, Vertex>, u: UnitInfo) { v.pos -= v.nor * O.info2.y * 0.16; }',
        coverage: 'fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { return 1.0 - step(0.015 + 0.05 * lm_noiseTex(s.local * 1.1).x, u.free); }',
        surface: /* wgsl */`fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let q = u.home * P.patternScale; let c = colorsAt(lm_sat(u.rest.y * 0.3 + 0.35 + (lm_noiseTex(q * 0.42 + 0.31).x - 0.5) + u.tint)); let g = lm_noiseTex(s.local * 5.0); let m = lm_noiseTex(s.local * 1.3).z;
  // a crust of grains too small to be crystals: each cell is a facet with its own slope
  let slope = vec3f(g.z, lm_noiseTex(s.local * 5.0 + 0.37).z, lm_noiseTex(s.local * 5.0 + 0.71).z) - 0.5; s.nor = normalize(s.nor + slope * 2.2 * smoothstep(0.03, 0.004, s.pixel));
  s.color = mix(P.rock, c * c * 0.35, 0.4) * (0.25 + 0.7 * m) * (0.5 + 0.8 * smoothstep(0.5, 0.1, g.y)) * 0.5; s.roughness = 0.6; s.specular = 0.35; s.cavity = 0.2 + 0.2 * m; s.scatter = 0.1; let crack = smoothstep(0.55, 0.9, g.y); s.emissive = P.glow * (P.glowAmount * 0.35 + u.heat * P.glowEvents * 0.4) * (0.2 + 0.8 * crack);
}`,
      },
    },
  ],
};
