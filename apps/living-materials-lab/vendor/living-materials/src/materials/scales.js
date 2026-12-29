// Scales: overlapping, domed, lacquered plates with a keel, a bevelled rim and growth lines. The reference unit material.
import { rings } from '../core/unitmesh.js';

const TIPS = { shield: [0.2, 0.05], round: [0, 0], pointed: [0.46, 0.16] };

/** One plate. `sides` around, `inner` rings on the dome. uv = flat position, aux = (rim 0..1, along 0..1, underside, 0). */
function plate({ tip, keel, dome }, sides, inner, thick) {
  const [point, pinch] = TIPS[tip], W = 0.82, L = 0.93, C = 0.36, H = 0.075;
  const at = (r, a, z, under) => {
    const s = Math.sin(a), c = Math.cos(a), front = Math.max(c, 0), back = Math.max(-c, 0), x = r * W * s * (1 - 0.26 * back * back) * (1 - pinch * front), y = r * (L * c + point * front ** 7);
    return { p: [x, C + y, z + 0.3 * (1 - (x / W) ** 2) - 0.3], uv: [x / W, (y / L + 1) / 2], aux: [r, (C + y + 0.6) / 1.9, under ? 1 : 0, 0] };
  };
  const top = (r, a) => {
    const x = r * Math.sin(a), y = r * Math.cos(a), ridge = keel * 0.17 * Math.exp(-((x / 0.13) ** 2)) * Math.max(0, 1 - r ** 5) * (0.35 + 0.65 * Math.min(1, Math.max(0, y * 0.7 + 0.6)));
    return at(r, a, dome * 0.26 * (1 - r * r) + ridge, false);
  };
  const angles = Array.from({ length: sides }, (_, i) => -(i / sides) * Math.PI * 2), rim = thick ? [0.93, 0.975] : [0.95], rows = [[top(0, 0)]];
  for (let i = 1; i <= inner; i++) rows.push(angles.map((a) => top((i / (inner + 0.55)) ** 0.8, a)));
  for (const r of rim) rows.push(angles.map((a) => top(r, a)));
  if (!thick) return rings([[...rows, angles.map((a) => at(1, a, -H * 0.6, false))]]);
  rows.push(angles.map((a) => at(1, a, -H * 0.42, false)), angles.map((a) => at(0.985, a, -H, true)), angles.map((a) => at(0.88, a, -H * 1.05, true)), [at(0, 0, -H * 0.7, true)]);
  return rings([rows]);
}

const palette = (label, colors, help) => ({ type: 'palette', default: colors, label, group: 'Colour', help });
const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });

export default {
  type: 'scales',
  label: 'Scales',
  description: 'Overlapping lacquered plates, like the armour of a dragon or a koi.',
  count: 9000,
  params: {
    colors: palette('Colours', ['#7a0f3c', '#e8283c', '#ff7a1f', '#ffc24a'], 'Blend across the form.'),
    pattern: { type: 'select', options: ['height', 'clouds', 'bands', 'mixed'], default: 'clouds', label: 'Pattern', group: 'Colour', help: 'How the colours are laid over the form.' },
    patternScale: amount('Pattern size', 'Colour', 1, 4, 'Higher: finer patches.', { min: 0.1 }),
    colorVariation: amount('Colour variety', 'Colour', 0.22, 1, 'How much neighbours differ.'),
    edge: { type: 'color', default: '#ffd98a', label: 'Rim colour', group: 'Colour', help: 'Colour of the bevelled rim.' },
    edgeWidth: amount('Rim width', 'Colour', 0.16, 0.6, 'How far the rim colour reaches in.'),
    gild: amount('Metal rim', 'Finish', 0.85, 1, 'Turns the rim into metal.'),
    metal: amount('Metal', 'Finish', 0, 1, 'Turns whole plates into metal.'),
    lacquer: amount('Lacquer', 'Finish', 0.9, 1, 'Clear glossy coat.'),
    roughness: amount('Roughness', 'Finish', 0.36, 1, 'Under the lacquer: 0 mirror, 1 chalk.', { min: 0.05 }),
    iridescence: amount('Iridescence', 'Finish', 0.12, 1, 'Colours that shift with the angle.'),
    lines: amount('Growth lines', 'Finish', 0.5, 1, 'Fine relief following the rim.'),
    glow: { type: 'color', default: '#ff9a3c', label: 'Glow colour', group: 'Finish', help: 'Light in the gaps when fields excite the scales.' },
    glowAmount: amount('Glow', 'Finish', 1, 4, 'Strength of that light.'),
    open: amount('Opening', 'Shape', 0.2, 1.4, 'How far the plates stand off the body, in radians.'),
    flare: amount('Flare', 'Shape', 0.7, 2, 'How far excited plates rise.'),
    tip: { type: 'select', options: Object.keys(TIPS), default: 'shield', label: 'Tip', group: 'Shape', help: 'Outline of the plate.', rebuild: true },
    keel: amount('Keel', 'Shape', 0.75, 1.5, 'Ridge along the middle.', { rebuild: true }),
    dome: amount('Dome', 'Shape', 0.7, 1.5, 'How far plates bulge.', { rebuild: true }),
    size: { type: 'number', min: 0.2, max: 4, step: 0.01, default: 1.2, label: 'Size', group: 'Shape', help: 'Size of one plate compared with the space it has.' },
    variation: { type: 'number', min: 0, max: 0.9, step: 0.01, default: 0.14, label: 'Size variety', group: 'Shape', help: 'How much sizes differ.' },
  },
  presets: {
    koi: { label: 'Koi', description: 'Vermilion and gold lacquer.', params: {} },
    jade: { label: 'Jade dragon', description: 'Deep green to mint with bronze rims.', params: { colors: ['#03443f', '#0c9a6c', '#5fe08c', '#f3f6a4'], edge: '#ffc777', glow: '#a8ff5e', iridescence: 0.22, tip: 'pointed', keel: 1.1 } },
    peacock: { label: 'Peacock', description: 'Teal, cobalt and violet that shift as you turn them.', params: { colors: ['#0a2f8f', '#0792b8', '#12c99a', '#c9e84c'], edge: '#ff9f5a', iridescence: 0.7, metal: 0.35, roughness: 0.3, glow: '#38f0ff', tip: 'round' } },
    coral: { label: 'Coral reef', description: 'Pink, coral and turquoise in patches.', params: { colors: ['#0f9fa5', '#ffd3b0', '#ff6f61', '#d61f69'], pattern: 'mixed', edge: '#fff1dc', gild: 0, edgeWidth: 0.2, glow: '#ffd36b', tip: 'round', keel: 0.3, dome: 1 } },
    ivory: { label: 'Ivory and ink', description: 'Pale plates with dark gilded rims.', params: { colors: ['#fff6e6', '#f2d3b3', '#d9886a', '#53304a'], colorVariation: 0.4, edge: '#c98a35', lacquer: 1, glow: '#ff7d52' } },
    ember: { label: 'Ember', description: 'Dark plates with fire in the gaps.', params: { colors: ['#2a0a14', '#6e1220', '#c92f16', '#ff8a1e'], edge: '#ff6a2a', gild: 0.5, glow: '#ff5a14', glowAmount: 2.6, open: 0.3, tip: 'pointed', keel: 1.2 } },
  },

  // shared by all parts
  common: /* wgsl */`
fn hue(u: UnitInfo) -> vec3f {
  let q = u.home * P.patternScale; let clouds = lm_noiseTex(q * 0.42 + 0.31).x; let fine = lm_noiseTex(q * 0.9 + 0.7).x; let height = u.rest.y * 0.5 + 0.5; var t = height;
  if (P.pattern > 2.5) { t = smoothstep(0.28, 0.72, clouds) * 0.65 + fine * 0.35; t = floor(t * 4.0 + fine * 0.6) / 4.0; }
  else if (P.pattern > 1.5) { t = 0.5 + 0.5 * sin((height * 9.0 + clouds * 5.0) * P.patternScale); }
  else if (P.pattern > 0.5) { t = height * 0.45 + smoothstep(0.3, 0.7, clouds) * 0.6 - 0.02; }
  t += (u.seed - 0.5) * P.colorVariation * 0.8 + u.tint; let c = colorsAt(clamp(t, 0.0, 1.0)); return mix(c, u.color.rgb, u.color.a);
}
`,
  parts: [
    {
      name: 'plates',
      kind: 'units',
      reach: 1.8,             // farthest vertex from the root in unit space, for culling
      lodPixels: [46, 15],    // unit size on screen (px) above which mesh 0, then mesh 1, is used
      shadowLod: 2,
      meshes: (p, { quality }) => (quality === 'ultra' ? [plate(p, 32, 4, true), plate(p, 18, 2, true), plate(p, 10, 1, false)] : [plate(p, 24, 3, true), plate(p, 14, 2, true), plate(p, 9, 1, false)]),
      wgsl: {
        vertex: /* wgsl */`
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  // a new plate is a small bud standing up; it lies down as it reaches its size
  let g = lm_sat(u.phase); let grown = mix(0.42, 1.0, smoothstep(0.0, 0.9, g)) * smoothstep(0.0, 0.1, g) * (1.0 + 0.25 * max(u.phase - 1.0, 0.0));
  var p = v.pos * vec3f(mix(0.55, 1.0, g), 1.0, mix(1.9, 1.0, g)) * grown; var n = v.nor;
  let lift = P.open * (0.8 + 0.4 * u.rnd.y) + (1.0 - g) * 1.15 + P.flare * lm_sat(u.heat) * 0.75;
  // hard plates hinge at the root and flex only a little
  let hinge = lm_qaxis(vec3f(1.0, 0.0, 0.0), clamp(lift + u.bend.z * 0.75 - min(u.bend.y, 0.0) * 0.8 - max(u.bend.y, 0.0) * 0.25, 0.04, 2.1)); let yaw = lm_qaxis(vec3f(0.0, 0.0, 1.0), clamp(-u.bend.x * 0.5, -0.7, 0.7));
  let q = lm_qmul(yaw, hinge); p = lm_rotate(q, p - vec3f(0.0, -0.42, 0.0)) + vec3f(0.0, -0.42, 0.02); n = lm_rotate(q, n); v.tan = lm_rotate(q, v.tan); v.pos = p; v.nor = n;
}`,
        surface: /* wgsl */`
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let rim = s.aux.x; let along = lm_sat(s.aux.y); let under = s.aux.z; var c = hue(u);
  // deep and saturated at the root, bright towards the tip: this is what makes a crowd of plates readable
  c = c * mix(vec3f(0.22) + 0.4 * c, vec3f(0.98), smoothstep(0.12, 0.85, along)); c *= 0.94 + 0.12 * u.rnd.z;
  let keel = exp(-lm_pow2(s.uv.x / 0.16)) * smoothstep(0.2, 0.7, along); c = mix(c, c * 1.25 + 0.03, keel * 0.5);
  // growth lines: fine steps that follow the rim, gone when they would be smaller than a pixel
  let freq = 34.0; let fade = P.lines * smoothstep(0.22, 0.05, s.pixel * freq / 6.28) * smoothstep(0.25, 0.6, rim); let wave = rim * freq + u.rnd.x * 6.28;
  let radial = normalize(vec3f(s.uv.x, s.uv.y * 2.0 - 1.0, 0.0) + vec3f(1e-4, 0.0, 0.0)); s.nor = normalize(s.nor + lm_rotate(u.quat, radial) * cos(wave) * 0.12 * fade); c *= 1.0 - 0.14 * fade * (0.5 + 0.5 * sin(wave));
  let edge = smoothstep(1.0 - P.edgeWidth, 1.0 - P.edgeWidth * 0.45, rim) * smoothstep(0.25, 0.5, along) * (1.0 - under);
  s.color = mix(c, P.edge, edge); s.metal = max(P.metal, edge * P.gild); s.roughness = mix(P.roughness, 0.26, edge * P.gild); s.coat = P.lacquer * (1.0 - edge * 0.6) * (1.0 - under); s.coatRoughness = 0.09 + 0.08 * u.rnd.w;
  s.film = P.iridescence * (1.0 - edge); s.filmDepth = 330.0 + 260.0 * along + 90.0 * u.seed; s.translucency = c * 0.25 * smoothstep(0.5, 1.0, along); s.scatter = 0.6;
  s.cavity = mix(0.34, 1.0, smoothstep(0.1, 0.62, along)) * mix(1.0, 0.55, under);
  let hot = u.heat * P.glowAmount; s.emissive = P.glow * hot * (0.9 * lm_pow2(1.0 - along) + 0.5 * under + 0.12) ;
}`,
      },
    },
    {
      name: 'skin', // what shows between the plates: a darker body just under them
      kind: 'surface',
      shadow: false,
      cull: 'back',
      wgsl: {
        vertex: 'fn vertex(v: ptr<function, Vertex>, u: UnitInfo) { v.pos -= v.nor * O.info2.y * 0.22; }',
        coverage: 'fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { return 1.0 - step(0.04 + 0.2 * lm_noiseTex(s.local * 1.1).x, u.free); }',
        surface: 'fn surface(s: ptr<function, Surface>, u: UnitInfo) { let c = hue(u); s.color = (c * c * 0.4 + c * 0.03) * (0.6 + 0.8 * lm_noiseTex(s.local * 3.0).z); s.roughness = 0.75; s.specular = 0.5; s.cavity = 0.3; s.emissive = P.glow * u.heat * P.glowAmount * 0.12; }',
      },
    },
  ],
};
