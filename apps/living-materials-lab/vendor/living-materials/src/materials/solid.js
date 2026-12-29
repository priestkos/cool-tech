// Solid: one continuous surface with a procedural finish. For floors, plinths, bodies and backdrops.
// Where a field carries matter off, it breaks into shards of the same finish.
import { fromPoints } from '../core/unitmesh.js';

const FINISHES = ['plain', 'stone', 'lacquer', 'fabric', 'brushed', 'skin', 'sand', 'wet', 'emissive', 'water'];
const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });

/** A flat shard with a bevelled rim; every face has its own points, so its edges stay hard. */
function shard(sides) {
  const points = [], index = [];
  const at = (k, r, z) => [Math.cos((k / sides) * Math.PI * 2) * r, Math.sin((k / sides) * Math.PI * 2) * r, z];
  const face = (corners) => {
    const first = points.length;
    corners.forEach((p) => points.push({ p }));
    for (let k = 2; k < corners.length; k++) index.push(first, first + k - 1, first + k);
  };
  const ring = (r, z) => Array.from({ length: sides }, (_, k) => at(k, r, z));
  face(ring(0.60, 0.10));
  face(ring(0.52, -0.16).reverse());
  for (let k = 0; k < sides; k++) {
    face([at(k, 0.70, 0), at(k + 1, 0.70, 0), at(k + 1, 0.60, 0.10), at(k, 0.60, 0.10)]);
    face([at(k, 0.52, -0.16), at(k + 1, 0.52, -0.16), at(k + 1, 0.70, 0), at(k, 0.70, 0)]);
  }
  return fromPoints(points, index);
}

export default {
  type: 'solid',
  label: 'Solid',
  description: 'A plain surface with a finish: stone, lacquer, fabric, brushed metal, skin, sand, wet ground, water or light.',
  params: {
    finish: { type: 'select', options: FINISHES, default: 'plain', label: 'Finish', group: 'Surface', help: 'What it is made of.' },
    color: { type: 'color', default: '#d9c7b0', label: 'Colour', group: 'Colour', help: 'Main colour.' },
    accent: { type: 'color', default: '#8a6a5a', label: 'Second colour', group: 'Colour', help: 'Veins, threads, grain or shade, depending on the finish.' },
    colorAmount: amount('Second colour amount', 'Colour', 0.5, 1, 'How much of it shows.'),
    patternScale: amount('Pattern size', 'Surface', 1, 8, 'Higher: finer pattern.', { min: 0.1 }),
    relief: amount('Relief', 'Surface', 0.6, 2, 'Depth of the texture.'),
    roughness: amount('Roughness', 'Surface', 0.5, 1, '0 mirror, 1 chalk. Finishes vary it.', { min: 0.05 }),
    metal: amount('Metal', 'Surface', 0, 1, '1 for metals.'),
    coat: amount('Clear coat', 'Surface', 0, 1, 'A glossy layer on top.'),
    glow: amount('Glow', 'Surface', 0, 12, 'Own light in the main colour. The emissive finish needs it.'),
    backdrop: amount('Match backdrop', 'Colour', 0, 1, 'The floor takes the colour of the background, like a photo studio.'),
    mirror: amount('Mirrors', 'Surface', 0, 1, 'How clearly it reflects what stands on it. Smooth floors show it best.'),
    fade: amount('Fade distance', 'Surface', 0, 40, 'Floors dissolve into the background at this distance from their middle; 0 is off.'),
    // free numbers for a surface() of your own: object.set({ custom: [...] }) arrives as P.custom[0].xyzw, P.custom[1] ...
    custom: { type: 'vec4s', length: 16, default: null, hidden: true, label: 'Own numbers' },
  },
  presets: {
    clay: { label: 'Clay', description: 'Soft matte.', params: { color: '#e9b08f', accent: '#b5674d', roughness: 0.75 } },
    marble: { label: 'Marble', description: 'Pale stone with warm veins, polished.', params: { finish: 'stone', color: '#f3ead9', accent: '#a8643c', roughness: 0.22, coat: 0.5, relief: 0.025 } },
    slate: { label: 'Slate', description: 'Rough blue-green rock.', params: { finish: 'stone', color: '#3f6670', accent: '#15303a', roughness: 0.7, relief: 1.1 } },
    lacquer: { label: 'Red lacquer', description: 'Deep, wet, layered.', params: { finish: 'lacquer', color: '#c4121f', accent: '#4a0414', roughness: 0.3, coat: 1 } },
    linen: { label: 'Linen', description: 'Woven cloth.', params: { finish: 'fabric', color: '#f0dcb8', accent: '#c78b54', roughness: 0.85 } },
    velvet: { label: 'Velvet', description: 'Dense pile with a bright rim.', params: { finish: 'fabric', color: '#a3123e', accent: '#ff6f7d', roughness: 0.9, patternScale: 2.2, relief: 0.3 } },
    brass: { label: 'Brushed brass', description: 'Fine lines, stretched highlights.', params: { finish: 'brushed', color: '#f0b24a', accent: '#a86a1c', metal: 1, roughness: 0.32 } },
    skin: { label: 'Skin', description: 'Warm, soft, lit from within.', params: { finish: 'skin', color: '#d98a68', accent: '#a8372f', roughness: 0.48 } },
    dune: { label: 'Sand', description: 'Wind ripples and glinting grains.', params: { finish: 'sand', color: '#f0c184', accent: '#c4763c', roughness: 0.9 } },
    rain: { label: 'Wet ground', description: 'Dark ground with mirror puddles.', params: { finish: 'wet', color: '#4d4a48', accent: '#2a2c33', roughness: 0.75, mirror: 1 } },
    lamp: { label: 'Light', description: 'Shines.', params: { finish: 'emissive', color: '#ffb05a', glow: 5 } },
    water: { label: 'Still water', description: 'Mirrors the sky and what stands in it, with slow ripples. Lay it on a plane.', params: { finish: 'water', color: '#0f3a4a', roughness: 0.04, relief: 0.5, backdrop: 1, mirror: 1, fade: 9 } },
    floor: { label: 'Studio floor', description: 'A soft floor without an edge.', params: { finish: 'plain', color: '#d8cfc4', roughness: 0.42, backdrop: 1, mirror: 0.6, fade: 7 } },
  },
  common: /* wgsl */`
/** Slope of slow ripples in the plane y = 0. They run in a few directions, so no pattern repeats; far ones are finer than a pixel and fade. */
fn water(p: vec3f, w: f32) -> vec3f {
  var g = vec2f(0.0); let t = F.cam.w; let a = lm_noise3(vec3f(p.xz * 0.9, t * 0.11)); let q = p.xz + a.xy * 0.35;
  for (var i = 0; i < 5; i++) { let f = 3.1 * pow(1.73, f32(i)); let turn = f32(i) * 2.4 + 0.7; let d = vec2f(cos(turn), sin(turn)); g += d * cos(dot(q, d) * f + t * sqrt(f) * 0.75 + a.z * 2.0) * 0.032 * lm_sat(1.5 - w * f * 0.5); }
  return vec3f(g.x, 0.0, g.y) * (0.55 + 0.9 * lm_sat(0.5 + a.z));
}
fn ridge(x: f32) -> f32 { return 1.0 - abs(x * 2.0 - 1.0); }
/** Height of the finish in pattern units at a pattern-space point. \`w\` is a pixel in the same units. */
fn relief(p: vec3f, n: vec3f, w: f32) -> f32 {
  let k = u32(P.finish + 0.5);
  switch k {
    case 1u: { let a = lm_noiseTex(p * 0.21); let b = lm_noiseTex(p * 0.83 + 0.4); return a.z * 0.10 * lm_sat(1.25 - w * 5.0) + b.y * 0.05 * lm_sat(1.0 - w * 3.0) + lm_noiseTex(p * 2.6).w * 0.012 * lm_sat(1.0 - w * 8.0); }
    case 3u: { // weave: threads over and under, in the plane that faces the surface
      let a = abs(n); let q = select(select(p.xy, p.xz, a.y > a.z), p.yz, a.x > a.y && a.x > a.z) * 26.0; let c = floor(q); let f = fract(q) - 0.5; let over = select(-1.0, 1.0, (i32(c.x + c.y) & 1) == 0);
      return (sqrt(max(0.25 - f.x * f.x, 0.0)) * (0.6 + 0.4 * over * cos(f.y * PI)) + sqrt(max(0.25 - f.y * f.y, 0.0)) * (0.6 - 0.4 * over * cos(f.x * PI))) * 0.018 * lm_sat(1.4 - w * 26.0 * 1.6); }
    case 5u: { return lm_noiseTex(p * 1.9).y * 0.014 * lm_sat(1.0 - w * 6.0) + lm_noiseTex(p * 0.6).z * 0.012; }
    case 6u: { let s = lm_noiseTex(p * vec3f(0.12, 0.2, 0.12)).x; return pow(0.5 + 0.5 * sin((p.z + (s - 0.5) * 5.0 + p.x * 0.2) * 7.5), 1.4) * 0.05 * lm_sat(1.6 - w * 3.0) + lm_noiseTex(p * 3.3).w * 0.01 * lm_sat(1.0 - w * 10.0); }
    case 7u: { return lm_noiseTex(p * 0.13).x * 0.35 + lm_noiseTex(p * 0.9).z * 0.05 + lm_noiseTex(p * 3.1).w * 0.012 * lm_sat(1.0 - w * 8.0); }
    default: { return lm_noiseTex(p * 0.5).z * 0.008; }
  }
}
/** The look of the finish at s.local, a place on the form in object units. */
fn finish(s: ptr<function, Surface>, u: UnitInfo) {
  let k = u32(P.finish + 0.5); let p = s.local * P.patternScale; let w = s.pixel * P.patternScale; let e = max(w * 0.7, 0.003); let n0 = normalize(u.nor);
  let h = relief(p, n0, w); let slope = vec3f(relief(p + vec3f(e, 0.0, 0.0), n0, w), relief(p + vec3f(0.0, e, 0.0), n0, w), relief(p + vec3f(0.0, 0.0, e), n0, w)) - h;
  var g = normalize((O.matrix * vec4f(slope / e, 0.0)).xyz + 1e-9) * length(slope / e) * P.relief; var c = P.color; let mixIn = P.colorAmount; s.roughness = P.roughness; s.metal = P.metal; s.coat = P.coat; s.scatter = 0.15;
  let big = lm_noiseTex(p * 0.17 + 0.2); let mid = lm_noiseTex(p * 0.55 + 0.6);
  if (k == 0u) { c = mix(c, P.accent, mixIn * 0.18 * smoothstep(0.35, 0.8, big.x)); }
  if (k == 1u) { let v = pow(ridge(lm_sat(big.z * 0.9 + (mid.x - 0.5) * 0.5)), 9.0) + 0.5 * pow(ridge(lm_noiseTex(p * 0.34 + mid.xyz * 0.08).x), 16.0); c = mix(c * (0.86 + 0.28 * mid.z), P.accent, lm_sat(v) * mixIn); s.roughness = mix(s.roughness, 0.8, lm_sat(v) * 0.3); }
  if (k == 2u) { c = mix(P.accent, c, lm_sat(0.35 + 0.8 * pow(lm_sat(dot(s.nor, s.view)), 0.7))); c = mix(c, P.accent, mixIn * 0.4 * big.x); s.coatRoughness = 0.06; g *= 0.4; s.scatter = 0.3; }
  if (k == 3u) { let lit = lm_sat(h / 0.018); c = mix(mix(c, P.accent, mixIn * 0.5), c, lit) * mix(0.72, 1.06, mix(0.75, lit, lm_sat(1.4 - w * 40.0))); s.sheen = mix(c, P.accent, 0.5) * 0.7; s.specular = 0.4; s.scatter = 0.4; }
  if (k == 4u) { let t = normalize(u.tan); let across = p - t * dot(p, t); let line = lm_noiseTex(across * 5.0 + t * dot(p, t) * 0.12).w; let fine = lm_sat(1.0 - w * 9.0); c = mix(c, P.accent, mixIn * 0.5 * line * fine); s.roughness = lm_sat(s.roughness + (line - 0.5) * 0.25 * fine); s.aniso = 0.75; g = vec3f(0.0); }
  if (k == 5u) { c = mix(c, P.accent, mixIn * (0.35 * smoothstep(0.4, 0.8, big.x) + 0.25 * mid.z)); s.translucency = P.accent * 0.5; s.sheen = c * 0.18; s.scatter = 0.5; s.specular = 0.8; }
  if (k == 6u) { c = mix(P.accent, c, mix(1.0, lm_sat(h * 14.0), mixIn)) * (0.94 + 0.12 * lm_noiseTex(p * 4.0).w); let glint = lm_cells(p * 30.0); s.specular = 0.4 + 5.0 * step(0.985, glint.z) * lm_sat(1.0 - w * 16.0); s.sheen = c * 0.25; }
  if (k == 7u) { let water = smoothstep(0.47, 0.41, big.x + (mid.z - 0.5) * 0.12); let damp = smoothstep(0.62, 0.45, big.x); c = mix(c, P.accent, mixIn * mid.x) * mix(1.0, 0.45, damp); s.roughness = mix(mix(s.roughness, 0.4, damp), 0.05, water); s.coat = max(s.coat, water); s.coatRoughness = 0.05; g *= 1.0 - water; }
  if (k == 8u) { s.specular = 0.2; }
  if (k == 9u) { s.specular = 1.2; g = water(s.pos * P.patternScale, w) * P.relief; }
  s.mirror = P.mirror;
  if (P.backdrop > 0.0 && P.fade > 0.0 && F.sky[4].w < 2.5) { s.cove = P.backdrop; s.pool = F.place[4].z * 2.2 * exp(-lm_pow2(length((s.pos - O.matrix[3].xyz).xz) / (F.lens.z * 0.62))); }
  else if (P.backdrop > 0.0) { let d = normalize(vec3f(-s.view.x, 0.04, -s.view.z)); c = mix(c, lm_background(d, vec2f(0.5, 0.5)) * mix(0.42, 0.66, lm_luma(c)), P.backdrop); }
  s.color = mix(c, u.color.rgb, u.color.a); s.emissive = P.color * P.glow; s.nor = normalize(s.nor - (g - s.nor * dot(g, s.nor)));
  if (P.fade > 0.0) { let far = length((s.pos - O.matrix[3].xyz).xz); s.fade = smoothstep(P.fade * 0.35, P.fade, far); }
}`,
  parts: [{
    kind: 'surface',
    wgsl: {
      // seen from below, a studio floor is not there: it would hide what stands on it
      coverage: 'fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { return select(1.0, 0.0, P.fade > 0.0 && dot(s.nor, s.view) < 0.0); }',
      surface: 'fn surface(s: ptr<function, Surface>, u: UnitInfo) { finish(s, u); }',
    },
  }, {
    kind: 'units', spare: true, cull: 'back', reach: 1.1, shadowLod: 1,
    meshes: () => [shard(6), shard(4)],
    when: (params, object) => object.capacity > 100, // without a field nothing can leave
    wgsl: {
      vertex: /* wgsl */`
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  // no two alike: long and short ones; at home a shard is part of the surface and not drawn
  let out = smoothstep(0.04, 0.35, u.free) * mix(0.55, 1.15, u.rnd.x); let k = vec3f(mix(0.7, 1.25, u.rnd.y), mix(1.25, 0.7, u.rnd.y), mix(0.7, 1.5, u.rnd.z)); let skew = (u.rnd.w - 0.5) * 0.7;
  v.pos = vec3f(v.pos.x + v.pos.y * skew, v.pos.y, v.pos.z) * k * out; v.nor = normalize(vec3f(v.nor.x, v.nor.y - v.nor.x * skew, v.nor.z) / k);
}`,
      surface: /* wgsl */`
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  // the pattern stays where the shard was broken out, so that veins and grain fit together again when it comes home
  let size = O.info2.y; let n = normalize(u.nor); let t = normalize(u.tan); let q = s.local * size; s.local = u.home + cross(t, n) * q.x + t * q.y + n * q.z; s.pixel *= size; finish(s, u);
}`,
    },
  }],
};
