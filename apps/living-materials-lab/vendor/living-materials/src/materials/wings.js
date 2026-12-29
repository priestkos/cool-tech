// Wings: a crowd of living things as matter. Butterflies, moths, petals, leaves, paper birds and fish rest on a form as its skin,
// take off in waves, stream round it as a river and land again on exactly the places they left.
//   logo.burst({ hold: 3 })      the whole of it: up, away, round, and home after three seconds
// Shapes and meshes: wings-shapes.js · veins and rims: wings-atlas.js · flight: wings-flight.js · flocks: wings-presets.js
import { atlas, LAYER_BOXES, RIM_RANGE, VEIN_RANGE } from './wings-atlas.js';
import { FLIGHT } from './wings-flight.js';
import { PRESETS } from './wings-presets.js';
import { KINDS, meshes, OUTLINES } from './wings-shapes.js';

const colour = (label, value, help) => ({ type: 'color', default: value, label, group: 'Colour', help });
const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });
const choice = (label, group, options, value, help, extra = {}) => ({ type: 'select', options, default: value, label, group, help, ...extra });
const PATTERNS = ['border', 'glimmer', 'stripes', 'eyes', 'panes', 'flames', 'patches', 'print', 'plain'];

export default {
  type: 'wings',
  label: 'Wings',
  description: 'Thousands of butterflies, moths, petals, leaves, paper birds or fish that rest as a skin, fly as a flock and come home.',
  count: 12000,
  state: 4,
  leaves: true,
  params: {
    kind: choice('Creature', 'Shape', KINDS, 'butterfly', 'What the matter is made of.', { rebuild: true }),
    outline: choice('Outline', 'Shape', OUTLINES, 'classic', 'Cut of the wings, petals, leaves or bodies.', { rebuild: true }),
    size: { type: 'number', min: 0.3, max: 4, step: 0.01, default: 1.55, label: 'Size', group: 'Shape', help: 'Size of one of them compared with the space it has. Below 1 the skin shows gaps.' },
    variation: { type: 'number', min: 0, max: 0.9, step: 0.01, default: 0.16, label: 'Size variety', group: 'Shape', help: 'How much sizes differ.' },
    open: amount('Open at rest', 'Shape', 0.8, 1, '0: wings folded up. 1: spread flat, which reads best on letters.'),
    disorder: amount('Disorder', 'Shape', 0.5, 2, '0: all sit in the direction of the form. Higher: each as it likes.'),
    crisp: amount('Crisp edges', 'Shape', 1, 1, 'They sit deeper and fold round sharp edges, so letters and marks keep their outline. 0: a loose, fluffy skin.'),
    curl: amount('Curl', 'Shape', 1, 2, 'How far petals and leaves are cupped.', { rebuild: true }),

    colors: { type: 'palette', default: ['#d13a08', '#ff7410', '#ffa61e', '#ffc94d'], label: 'Colours', group: 'Colour', help: 'Main colours, spread over the form.' },
    spread: choice('Colour spread', 'Colour', ['clouds', 'height', 'mixed'], 'clouds', 'Clouds: drifting patches. Height: bottom to top. Mixed: every one its own.'),
    colorVariation: amount('Colour variety', 'Colour', 0.45, 1, 'How much neighbours differ.'),
    pattern: choice('Pattern', 'Colour', PATTERNS, 'border', 'Drawing on the wings. It follows veins and rim.'),
    edge: colour('Rim and veins', '#150a0c', 'Dark lines, border and stripes.'),
    margin: amount('Rim width', 'Colour', 0.13, 0.35, 'Width of the border.'),
    veins: amount('Veins', 'Colour', 1, 2, 'Strength of the veins.'),
    spot: colour('Spots', '#fff6e4', 'Pearls along the rim.'),
    spots: amount('Spot size', 'Colour', 1, 2, '0: none.'),
    accent: colour('Accent', '#ffe08a', 'Second colour of eyes, flames and prints.'),
    under: colour('Underside', '#ffc98a', 'Colour of the lower side.'),
    underAmount: amount('Underside amount', 'Colour', 0.75, 1, '0: the lower side has the colours of the upper one.'),
    body: colour('Body', '#2a1a16', 'Body, feelers and legs.'),

    shine: colour('Shine', '#ffd98a', 'Colour that appears at flat angles.'),
    iridescence: amount('Iridescence', 'Finish', 0.18, 1, 'Colours that shift with the angle.'),
    velvet: amount('Velvet', 'Finish', 0.45, 1, 'Soft bright rim of fine scales and hair.'),
    roughness: amount('Roughness', 'Finish', 0.48, 1, '0: glass. 1: powder.', { min: 0.08 }),
    metal: amount('Metal', 'Finish', 0, 1, 'For silver fish and gilded wings.'),
    translucency: amount('Light through', 'Finish', 0.9, 2, 'How strongly light from behind shines through.'),
    glow: { type: 'color', default: '#ffd27a', label: 'Glow colour', group: 'Finish', help: 'Light when fields or a take-off excite them.' },
    glowAmount: amount('Glow', 'Finish', 0.7, 4, 'Strength of that light.'),

    flap: { type: 'number', min: 0.2, max: 14, step: 0.1, default: 6.5, label: 'Wing beats', group: 'Flight', help: 'Beats per second in flight.' },
    flutter: amount('Life at rest', 'Flight', 0.35, 1.5, 'How much resting wings breathe and flick.'),
    restless: amount('Restless', 'Flight', 0.12, 2, 'How many leave for a short flight by themselves.'),
    shy: amount('Shy', 'Flight', 0.5, 2, 'How many take off when touched or blown at.'),
    speed: amount('Flight speed', 'Flight', 1.25, 4, 'Object units per second.', { min: 0.1 }),
    flock: amount('Flock', 'Flight', 1, 1, '0: each flies alone. 1: they stream round the form as one river.'),
    roam: amount('River width', 'Flight', 1, 2.5, 'How far from the form the river runs.', { min: 0.3 }),
    tilt: amount('River tilt', 'Flight', 0, 1, '0: the river runs level round the form. 1: it stands upright and faces the front, as a wreath round a logo.'),
    ahead: { type: 'number', min: -2, max: 2, step: 0.01, default: 0, label: 'River in front', group: 'Flight', help: 'Moves the river to the front of the form: useful when a wall is right behind it.' },
    landing: { type: 'number', min: 0.4, max: 10, step: 0.1, default: 2.8, label: 'Landing time', group: 'Flight', help: 'Seconds until the last one is home.' },
    spring: { type: 'number', min: 2, max: 40, step: 0.1, default: 15, label: 'Firmness', group: 'Motion', help: 'How strongly they are drawn to their place while they sit.' },
    damping: { type: 'number', min: 0.1, max: 1.5, step: 0.01, default: 0.7, label: 'Calm', group: 'Motion', help: 'Low: they overshoot and swing. High: they settle at once.' },
    flex: { type: 'number', min: 0, max: 3, step: 0.01, default: 1, label: 'Flexibility', group: 'Motion', help: 'How far wings lift and lean when something moves them.' },
  },
  presets: PRESETS,
  /** How far beyond the form they are at the moment (object units): the shadow has to reach as far. Eases in and out. */
  room(object) {
    const r = object._room || (object._room = { v: 0, at: 0, called: -1e9 }), t = object.stage.time, up = (object._loosened && !(object._gather > 0)) || object.fields.disperse?.progress > 0;
    if (up) r.called = Infinity;
    else if (r.called === Infinity) r.called = t; // just called home
    const goal = up || t - r.called < object.params.landing * 1.3 ? 0.75 * object.params.roam * object.formNow.bounds.radius : 0;
    r.v += (goal - r.v) * (1 - Math.exp(-Math.max(0, t - r.at) * (goal > r.v ? 7 : 1.5)));
    r.at = t;
    return r.v;
  },
  motion: { bend: 11, bendDamping: 0.35, drag: 0.6, turn: 14 },
  update: FLIGHT,
  resources: atlas,

  common: LAYER_BOXES + /* wgsl */`
fn wing_hue(u: UnitInfo) -> vec3f {
  var t = u.rest.y * 0.5 + 0.5; if (P.spread < 0.5) { let q = u.home * 0.40 + 0.31; t = 0.30 * t + smoothstep(0.30, 0.70, lm_noiseTex(q).x) * 0.62 + (lm_noiseTex(q * 2.7).x - 0.5) * 0.4; } else if (P.spread > 1.5) { t = u.rnd.z * 0.6 + smoothstep(0.32, 0.68, lm_noiseTex(u.home * 0.7 + 0.2).x) * 0.4; }
  t += (u.seed - 0.5) * P.colorVariation * 0.7 + u.tint; return mix(colorsAt(clamp(t, 0.0, 1.0)), u.color.rgb, u.color.a);
}
`,

  parts: [
    {
      name: 'flock',
      kind: 'units',
      reach: 1.65,
      lodPixels: [150, 30],
      shadowLod: 2,
      meshes: (p, { quality }) => meshes(p, quality),
      wgsl: {
        vertex: /* wgsl */`
fn wing_roll(p: ptr<function, vec3f>, n: ptr<function, vec3f>, side: f32, a: f32) { let c = cos(a); let s = sin(a) * side; *p = vec3f((*p).x * c - (*p).z * s, (*p).y, (*p).x * s + (*p).z * c); *n = vec3f((*n).x * c - (*n).z * s, (*n).y, (*n).x * s + (*n).z * c); }
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  let pose = lm_state(u.id, 2u, LM_STATE); let beat = u.own.x; let fly = u.own.y; let vigour = pose.y; let part = i32(v.aux.x + 0.5); let kind = i32(P.kind); let side = v.aux.y; var p = v.pos; var n = v.nor;
  // growth: the body first, then wings that unfold from a tight, crumpled bud
  let g = lm_sat(u.phase); let bud = smoothstep(0.0, 0.35, g); let spread = smoothstep(0.12, 1.0, g) * (1.0 + 0.35 * max(u.phase - 1.0, 0.0)); let rest = 1.0 - fly; let hot = lm_sat(u.heat);
  let stack = (u.rnd.w * 0.30 + 0.02) * rest; // they sit a little above and below each other
  if (kind <= 1) {
    if (part <= 1) {
      let moth = kind == 1; let hind = f32(part); let x = abs(p.x); let lag = x * 0.85 + hind * 0.4; let swing = sin(beat - lag); let slow = cos(beat - lag);
      if (moth) { let back = rest * mix(-0.34, 0.20, hind) * side; let c = cos(back); let s = sin(back); p = vec3f(p.x * c - p.y * s, p.x * s + p.y * c, p.z); } // moths draw the fore wings back over the hind ones
      var up = select((1.0 - pose.z) * 1.30 + 0.04, -0.13 + (1.0 - pose.z) * 0.9, moth) + vigour * 0.42 * swing; up = mix(up, 0.34 + vigour * swing * 1.02 + 0.12 * x * slow * vigour, fly);
      up += rest * (u.bend.z * 0.55 + side * u.bend.x * 0.55 + 0.25 * hot); up = mix(1.45, up, smoothstep(0.35, 1.0, g));
      p.x *= mix(0.25, 1.0, spread); p.y *= mix(0.35, 1.0, spread); p.z += (1.0 - g) * 0.12 * sin(p.y * 17.0 + x * 9.0 + u.rnd.x * 6.0) * x;
      p.z += (v.aux.z * v.aux.z) * 0.06 * slow * vigour * fly * (p.y - 0.1) * 2.0 + 0.02 * u.rnd.y * x; // the trailing edge follows
      p.x -= 0.028 * side; wing_roll(&p, &n, side, clamp(up, -1.05, 1.52)); p.x += 0.028 * side; p.z += 0.03;
    } else {
      if (part == 4) { p *= mix(0.45, 1.0, max(smoothstep(0.05, 0.6, fly) * smoothstep(3.5, 4.0, floor(pose.w + 0.001)), rest * 0.7)); } // legs reach out only for the landing
      if (part == 2 && p.y < -0.05) { p.z -= (p.y + 0.05) * (0.10 * sin(beat + 0.8) * vigour * fly) + lm_pow2(p.y + 0.05) * 0.18 * fly; } // the abdomen counters the beat
      p *= bud;
    }
    p.z -= sin(beat - 0.2) * vigour * fly * 0.13; p.y += u.bend.y * 0.04 * rest;
  } else if (kind == 2 || kind == 3) {
    p *= vec3f(mix(0.3, 1.0, spread), mix(0.45, 1.0, g), mix(2.2, 1.0, g)) * bud; p.z += 0.05 * sin(beat * 0.5 + p.y * 2.6 + p.x * 1.7) * p.y * (0.25 + fly) * lm_sat(P.flutter * 2.0);
    let lift = (1.0 - pose.z) * 0.9 + 0.05 + 0.5 * hot + (1.0 - g) * 0.9; var lean = u.bend * mix(0.7, 0.35, fly); lean.z += lift * rest; lean *= min(1.0, 1.7 / max(length(lean), 1e-3)); lm_bend(&p, &n, vec3f(0.0, 1.0, 0.0), lean, 1.5);
  } else if (kind == 4) {
    if (part == 7) { let x = abs(p.x); let swing = sin(beat - x * 0.6); var up = mix((1.0 - pose.z) * 1.4 + 0.12 + vigour * 0.35 * swing + rest * (u.bend.z * 0.5 + side * u.bend.x * 0.4 + 0.2 * hot), 0.30 + 0.72 * vigour * swing, fly); up = mix(1.45, up, g); p.x -= 0.1 * side; p.x *= mix(0.4, 1.0, spread); wing_roll(&p, &n, side, clamp(up, -0.9, 1.5)); p.x += 0.1 * side; }
    else if (p.y > 0.3 || p.y < -0.32) { p.z = mix(0.1, p.z, (0.35 + 0.65 * g) * mix(0.45, 1.0, fly)) + (0.03 * sin(beat + 1.0) * vigour) * abs(p.y) * (0.3 + fly); }
    p.z -= sin(beat - 0.2) * vigour * fly * 0.10; p *= bud;
  } else {
    // a wave runs from the head to the tail and grows on the way
    let along = lm_sat((0.66 - p.y) / 1.5); let wave = beat - along * 3.6; let far = (0.03 + 0.24 * along * along) * (vigour * mix(0.55, 1.0, fly)); let bow = u.bend.z * 0.22 * rest + 0.10 * (1.0 - pose.z) * rest;
    p *= bud * mix(0.5, 1.0, spread); if (part == 8) { p.z *= mix(0.7, 1.0, g); }
    let slope = (0.48 * along * sin(wave) - (0.03 + 0.24 * along * along) * 3.6 * cos(wave)) * vigour * mix(0.55, 1.0, fly) / 1.5; p.z += far * sin(wave) + bow * (p.y + 0.4) * 0.8; n = normalize(vec3f(n.x, n.y + n.z * slope, n.z)); if (part == 9) { p.z += 0.05 * v.aux.z * sin(wave - 1.0); }
  }
  if (rest > 0.01) { // what reaches over an edge of the form folds down round it, so letters keep their outline
    let crease = lm_state(u.id, 3u, LM_STATE); let over = dot(p.xy, crease.xy) - crease.z - 0.06; if (over > 0.0) { let k = over * rest * P.crisp; p = vec3f(p.xy - crease.xy * k * 0.94, p.z * mix(1.0, 0.35, lm_sat(k * 3.0)) - k * 0.92); n = normalize(mix(n, vec3f(crease.xy, 0.3), lm_sat(k * 6.0) * 0.8)); } }
  p.z += stack - 0.62 * P.crisp * rest * lm_sat(u.phase); // and all sit so deep that the skin ends where the form ends
  v.pos = p; v.nor = n; v.tan = vec3f(0.0, 1.0, 0.0);
}`,

        surface: /* wgsl */`
struct Wing { c: vec3f, ink: f32, white: f32, glass: f32 }
fn wing_disc(p: vec2f, at: vec2f, r: f32, px: f32) -> f32 { let d = length(p - at); return 1.0 - smoothstep(r - px, r + px, d); }
/** An eye: dark ring, coloured ring, dark iris, one white glint. */
fn wing_eye(w: ptr<function, Wing>, p: vec2f, at: vec2f, r: f32, px: f32) {
  let d = length((p - at) * vec2f(1.0, 0.92)) / r; let e = px / r + 0.03; if (d > 1.35) { return; }
  (*w).c = mix((*w).c, P.spot, 1.0 - smoothstep(1.16 - e, 1.16 + e, d)); (*w).ink *= smoothstep(1.0, 1.3, d); var ring = mix(P.edge, P.accent, 1.0 - smoothstep(0.80 - e, 0.80 + e, d)); ring = mix(ring, P.edge * 0.6, 1.0 - smoothstep(0.50 - e, 0.50 + e, d));
  (*w).c = mix((*w).c, ring, 1.0 - smoothstep(1.0 - e, 1.0 + e, d)); (*w).white = max((*w).white, wing_disc(p, at + vec2f(-0.18, 0.2) * r, r * 0.17, px));
}
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let part = i32(s.aux.x + 0.5); let kind = i32(P.kind); let pose = lm_state(u.id, 2u, LM_STATE); let fly = u.own.y; let rest = 1.0 - fly; let nov = lm_sat(dot(s.nor, s.view)); let pattern = i32(P.pattern); let px = s.pixel; let hue = wing_hue(u) * (0.86 + 0.28 * u.rnd.x);
  var w = Wing(hue, 0.0, 0.0, 0.0); let above = smoothstep(0.0, 0.7, u.rnd.w); var deep = 1.0; s.scatter = mix(0.3, 0.5, rest); s.roughness = P.roughness; var velvet = P.velvet; var thin = P.translucency; var film = P.iridescence; var glowAt = 0.5; s.specular = 0.45;
  if (part <= 1 || part == 5) {
    let q = s.uv; let layer = i32(s.aux.w + 0.5); let box = WING_BOX[layer]; let map = textureSample(wing_maps, wing_sampler, (vec2f(q.x, q.y) - box.xy) / box.zw, layer);
    let vein = map.r * ${VEIN_RANGE.toFixed(3)}; let rim = map.g * ${RIM_RANGE.toFixed(3)}; let mid = max(map.b, 0.02); let r = map.a; let off = vein * (1.0 - mid) / mid; // off: distance from the middle between two veins
    let single = part == 5; let hind = part == 1;
    // pigment: deep and saturated at the root, clear further out
    let heart = select(mix(hue * hue * 0.75, hue * 0.45, 0.4), mix(hue * hue, P.accent, select(0.55, 0.12, kind == 3)), single); w.c = mix(heart, hue, smoothstep(0.02, select(0.55, 0.42, single), r)); w.c = mix(w.c, w.c * 1.18 + 0.015, smoothstep(0.35, 0.8, r) * mid);
    let line = (0.0035 + 0.0085 * (1.0 - r)) * P.veins; let drawn = (1.0 - smoothstep(line - px * 0.5, line + px * 0.9 + 0.002, vein)) * lm_sat(line * 2.6 / max(px, 1e-4)); let far = smoothstep(0.03, 0.10, px) * rest; let M = P.margin * mix(1.0, 0.4, far); let outer = select(step(q.y, 0.05 + 0.66 * q.x) * step(0.3, q.x), step(q.y, -0.03) * step(0.2, q.x), hind); // the front edge has no pearls
    var border = 1.0 - smoothstep(M - px * 0.7 - 0.002, M + px * 0.7 + 0.004, rim + 0.045 * (mid - 0.5) * lm_sat(M * 8.0)); let pearls = P.spots * lm_sat(0.05 / max(px, 1e-4) * 0.45);
    let two = min(wing_disc(vec2f(off, rim), vec2f(0.0, 0.036), 0.0135 * P.spots, px * 0.7) + wing_disc(vec2f(off, rim), vec2f(0.0, max(M * 0.70, 0.075)), 0.021 * P.spots, px * 0.7), 1.0) * step(0.35, r) * outer * step(0.05, P.margin) * lm_sat(pearls);
    switch pattern {
      case 0: { w.ink = max(border, drawn); w.white = two; if (!hind && !single) { let apex = smoothstep(0.70, 0.86, q.x + 0.35 * (q.y - 0.4)); w.ink = max(w.ink, apex); w.white = max(w.white, wing_disc(vec2f(off, r), vec2f(0.0, 0.78), 0.032, px) * apex * lm_sat(pearls)); } }
      case 1: { w.ink = border; w.white = two * 0.9; w.c = mix(w.c, P.shine, 0.35 * smoothstep(0.35, 0.75, r) * mid); w.c *= 1.0 - 0.35 * drawn; }
      case 2: {
        let run = select(q.x * 1.05 + 0.18 * q.y, q.x * 0.9 - 0.25 * q.y, hind); var bars = 0.0; for (var k = 0; k < 4; k++) { let at = 0.20 + 0.17 * f32(k); let wide = 0.034 * (1.0 - 0.13 * f32(k)) * smoothstep(-0.15 + 0.13 * f32(k), 0.35 + 0.1 * f32(k), select(q.y + 0.1, 0.25 - q.y * 0.15, hind)); bars = max(bars, 1.0 - smoothstep(wide - px, wide + px + 0.004, abs(run - at))); if (hind && k == 0) { break; } }
        w.ink = max(max(border, bars), drawn * 0.8); w.white = 0.0; let blue = wing_disc(vec2f(off * 0.6, rim), vec2f(0.0, M * 0.62), 0.036 * P.spots, px) * step(0.3, r); w.ink *= 1.0 - blue; w.c = mix(w.c, select(hue * 1.1, P.spot, hind), blue);
        if (hind && !single) { let red = wing_disc(q, vec2f(0.30, -0.56), 0.062, px); w.ink *= 1.0 - red; w.c = mix(w.c, P.accent, red); } }
      case 3: {
        let wave = r + 0.018 * sin(mid * 6.0 + q.x * 14.0); let band = (1.0 - smoothstep(0.018, 0.03 + px, abs(wave - 0.72))) + 0.7 * (1.0 - smoothstep(0.012, 0.024 + px, abs(wave - 0.30))); w.c = mix(w.c, w.c * 0.42 + P.edge * 0.2, lm_sat(band)); w.c = mix(w.c, P.spot, 0.55 * (1.0 - smoothstep(0.016, 0.05, abs(wave - 0.775)))); w.ink = max(border, drawn * 0.6);
        wing_eye(&w, q, select(vec2f(0.58, 0.22), vec2f(0.42, -0.32), hind), select(0.085, 0.115, hind), px); }
      case 4: { w.ink = max(1.0 - smoothstep(line * 1.3 - px, line * 1.3 + px + 0.002, vein), border); w.glass = 1.0 - w.ink; let pane = fract(floor(off * 0.0 + (atan2(q.y - 0.05, q.x) + 1.6) * 3.4) * 0.38 + u.rnd.x + 0.31 * f32(part) + step(0.5, r) * 0.27); w.c = mix(hue, colorsAt(pane), 0.75) * (0.85 + 0.3 * r); }
      case 5: {
        let flame = select(smoothstep(0.42, 0.47, r) * (1.0 - smoothstep(0.80, 0.85, r)) * smoothstep(-0.05, 0.08, q.y - 0.02 + 0.25 * (q.x - 0.5)), smoothstep(0.03, 0.0, abs(r - 0.5) - 0.13 * (1.0 - 0.5 * q.x)), hind); let cream = select(wing_disc(q, vec2f(0.80, 0.36), 0.06, px + 0.02), 0.0, hind);
        w.c = mix(P.edge, mix(hue, P.accent, 0.35 * smoothstep(0.55, 0.8, r)), flame); w.c = mix(w.c, P.spot, cream); w.ink = max(drawn * 0.8, 0.0) * (1.0 - cream * 0.5); w.white = two * 0.8 * (1.0 - flame) * mix(1.0, 0.35, far); }
      case 6: { let blot = lm_noiseTex(vec3f(q * 0.55, u.seed * 3.0)); w.c = mix(w.c, colorsAt(lm_sat(u.seed + 0.55)), smoothstep(0.46, 0.60, blot.x + 0.15 * (r - 0.5))); w.c = mix(w.c, w.c * vec3f(0.42, 0.28, 0.3), smoothstep(0.60, 0.72, blot.z) * 0.7); w.ink = border * 0.55; }
      default: { w.ink = border * 0.4 * f32(kind == 0 || kind == 1); }
    }
    if (single) { // veins of petals and leaves are lines of light, their rim is thin and pale
      w.c = mix(w.c, mix(w.c * 0.72, w.c * 1.2 + P.accent * 0.14, f32(kind == 3)), drawn * 0.85); w.c = mix(w.c, P.edge, border * select(0.55, 0.3, kind == 3)); w.ink = 0.0; w.white = 0.0;
      if (kind == 2) { let lash = (1.0 - smoothstep(0.10, 0.34, r)) * (1.0 - smoothstep(0.0, 0.05, vein - 0.012 * (1.0 - r * 2.0))); w.c = mix(w.c, P.spot, lash * 0.7); } else if (s.uv.y < -0.12 && s.uv.x < 0.08) { w.c = P.body; } }
    // relief: panes bulge between the veins
    let bulge = smoothstep(0.03, 0.006, px); if (bulge > 0.0) { let h = smoothstep(0.0, 0.045, vein) * 0.014 + 0.006 * smoothstep(0.0, 0.03, rim); let dx = dpdx(s.pos); let dy = dpdy(s.pos); let hx = dpdx(h) * u.scale; let hy = dpdy(h) * u.scale; let a = cross(dy, s.nor); let b = cross(s.nor, dx); let det = dot(dx, a); s.nor = normalize(s.nor - bulge * 0.9 * clamp(1.0 / (abs(det) + 1e-12), 0.0, 1e12) * sign(det) * (hx * a + hy * b)); }
    // powder: rows of tiny scales, each a little different, only where the lens can see them
    let fine = smoothstep(0.0065, 0.0022, px) * f32(kind < 2) * (1.0 - 0.7 * w.glass); if (fine > 0.0) { let g = q * vec2f(150.0, 105.0); let row = floor(g.y); let cell = vec2f(g.x + 0.5 * (row - 2.0 * floor(row * 0.5)), g.y); let f = fract(cell) - 0.5; let k = lm_rand(u32(i32(floor(cell.x)) + 9000) + 977u * u32(i32(row) + 900), 21u); let shade = 1.0 + fine * ((k - 0.5) * 0.5 - 0.34 * smoothstep(0.26, 0.5, abs(f.y)) + 0.14 * f.y); w.c *= shade; }
    let lower = step(s.front, 0.0) * f32(kind != 4); w.c = mix(w.c, mix(P.under, w.c, 0.45), lower * P.underAmount * (1.0 - w.glass));
    s.color = mix(mix(w.c, P.edge, w.ink), P.spot, w.white);
    // light: the root lies in the shade of the body, lower ones in the shade of upper ones
    deep = mix(mix(0.42, 1.0, smoothstep(0.02, 0.45, r)) * mix(0.45, 1.0, above), 1.0, fly * 0.85); if (lower > 0.5) { deep *= mix(0.72, 1.0, fly); }
    film *= (1.0 - 0.97 * w.ink) * (1.0 - w.white) * (1.0 - 0.6 * lower); thin *= (1.0 - 0.9 * w.ink); glowAt = (0.35 + 0.65 * r) * (1.0 - 0.85 * w.ink); s.roughness = mix(s.roughness, 0.55, w.ink * 0.6); s.specular *= 1.0 - 0.75 * w.ink; if (pattern == 5) { film *= smoothstep(0.03, 0.2, lm_luma(w.c)); }
    let flat_ = pow(1.0 - nov, 2.2); s.color = mix(s.color, P.shine, flat_ * (0.15 + 0.5 * P.iridescence) * (1.0 - w.ink) * (1.0 - w.white)); s.coat = w.glass * 0.9; s.coatRoughness = 0.12; s.metal = P.metal * (1.0 - w.ink); s.filmDepth = 300.0 + 170.0 * r + 120.0 * u.seed;
    if (pattern == 1) { let turnover = lm_sat(dot(s.nor, normalize(s.view + F.keyDir.xyz))); s.color = mix(s.color * 0.62, mix(s.color, P.shine, 0.45) * 1.25, pow(turnover, 5.0) * (1.0 - w.ink) * (1.0 - lower)); s.metal = 0.45 * (1.0 - w.ink) * (1.0 - lower) * (1.0 - w.white); }
  } else if (part == 6 || part == 7) {
    // printed paper: small motifs, white folds, a plain reverse
    let q = s.uv; var c = hue; if (pattern == 7 && s.front > 0.0) {
      let print = i32(u.seed * 3.999); let gone = smoothstep(0.10, 0.03, px); let g = q * 6.6; let row = floor(g.y); let f = fract(vec2f(g.x + 0.5 * (row - 2.0 * floor(row * 0.5)), g.y)) - 0.5; let e = px * 6.6; var ink = 0.0;
      if (print == 0) { let d = length(f); ink = 1.0 - smoothstep(0.04, 0.04 + e + 0.03, abs(d - 0.30)); ink = max(ink, 1.0 - smoothstep(0.10, 0.12 + e, d)); }
      else if (print == 1) { let a = atan2(f.y, f.x); ink = 1.0 - smoothstep(0.0, 0.03 + e, length(f) - 0.24 - 0.10 * cos(a * 5.0)); }
      else if (print == 2) { let h = q * 7.0; let d = abs(fract(h.y + 0.22 * abs(fract(h.x) * 2.0 - 1.0)) - 0.5); ink = 1.0 - smoothstep(0.12, 0.14 + e, d); }
      c = mix(c, select(P.accent, P.spot, u.rnd.y > 0.5), ink * gone * lm_sat(P.spots)); }
    if (s.front < 0.0) { c = mix(P.under, hue, mix(1.0, 0.12, min(P.underAmount / 0.75, 1.0))); } if (part == 6 && q.y > 0.80) { c = mix(c, P.accent, 0.8); }
    s.color = c; s.color *= 1.0 + 0.05 * (lm_noiseTex(vec3f(q * 2.0, u.seed)).w - 0.5) * smoothstep(0.03, 0.005, px); let tilt = lm_rotate(u.quat, vec3f(0.0, 0.0, 1.0)); deep = mix(mix(0.35, 1.0, above) * mix(0.55, 1.0, smoothstep(0.05, 0.5, abs(q.x) + abs(q.y) * 0.6)), 1.0, fly * 0.85); film = 0.0; glowAt = 0.6; thin *= 0.7; s.scatter = mix(0.3, 0.5, rest); s.color += 0.0 * tilt;
  } else if (part == 8 || part == 9) {
    let along = lm_sat((0.66 - s.local.y) / 1.2); let high = select(s.uv.x, clamp(s.uv.x * 3.0, -1.0, 1.0), part == 9); let back = smoothstep(-0.25, 0.75, -s.uv.x * 0.0 + high); var c = mix(mix(hue, P.under, 0.55), hue, smoothstep(-0.9, 0.05, high)); c = mix(c, hue * hue * 0.55 + hue * 0.12, back * 0.8);
    if (part == 8) {
      if (pattern == 2) { var bar = 0.0; var ink = 0.0; for (var k = 0; k < 3; k++) { let fk = f32(k); let d = abs(along - 0.25 - 0.27 * fk + 0.045 * (1.0 - fk) * high * high - 0.012 * sin(high * 5.0 + fk * 2.0 + u.seed * 6.0)) - (0.040 + 0.016 * high * (1.0 - fk)) * (1.0 - 0.2 * fk); bar = max(bar, 1.0 - smoothstep(-0.006, 0.006 + px, d)); ink = max(ink, 1.0 - smoothstep(0.018, 0.026 + px, abs(d - 0.012))); } c = mix(mix(c, P.edge, ink * 0.92), P.spot, bar * (1.0 - 0.15 * f32(P.spots < 0.05)) * lm_sat(P.spots)); }
      else { let stripe = (1.0 - smoothstep(0.05, 0.10 + px, abs(high - 0.22))); c = mix(c, P.accent, stripe * 0.35); let dots = wing_disc(vec2f(fract(along * 9.0) - 0.5, (high - 0.42) * 1.6), vec2f(0.0), 0.2 * P.spots, 0.1 + px * 8.0) * step(0.22, along) * step(along, 0.85); c = mix(c, P.edge, dots * 0.6 * smoothstep(0.08, 0.03, px)); }
      let scale_ = smoothstep(0.035, 0.012, px) * smoothstep(0.16, 0.3, along); if (scale_ > 0.0) { let g = vec2f(along * 26.0, asin(clamp(high, -1.0, 1.0)) * 4.2); let gy = g.y + 0.5 * step(1.0, g.x % 2.0); let f = vec2f(fract(g.x), fract(gy) - 0.5); let edge_ = f.x - 0.95 + 1.5 * f.y * f.y; let rim_ = 1.0 - smoothstep(0.0, 0.16, abs(edge_)); let sheet_ = lm_rand(u32(floor(g.x) * 31.0 + floor(gy) + 400.0), 5u); c *= 1.0 + scale_ * (0.24 * (sheet_ - 0.5) + 0.16 - 0.42 * rim_); s.nor = normalize(s.nor + lm_rotate(u.quat, vec3f(f.y * 0.5, 0.45 - f.x, 0.0)) * 0.30 * scale_); }
      let gill = 1.0 - smoothstep(0.004, 0.012 + px, abs(along - 0.205 + 0.05 * high * high)); c *= 1.0 - 0.55 * gill * step(-0.8, high); let eyeAt = length(vec2f((along - 0.095) * 1.2, (high - 0.16) * ${'0.30'})); let e = px * 0.8 + 0.003; c = mix(c, P.spot * 0.95 + 0.05, 1.0 - smoothstep(0.040 - e, 0.040 + e, eyeAt)); let pupil = 1.0 - smoothstep(0.024 - e, 0.024 + e, eyeAt); c = mix(c, vec3f(0.006), pupil); s.metal = P.metal * (1.0 - 0.6 * back) * (1.0 - pupil) * (1.0 - 0.45 * fly); s.coat = 0.75; s.coatRoughness = 0.14; thin = 0.0;
    } else { let ray = 0.5 + 0.5 * sin(atan2(s.uv.x, s.uv.y + 0.4) * 60.0); c = mix(c, P.accent, 0.35 * s.aux.z); c *= 1.0 - 0.3 * ray * smoothstep(0.03, 0.01, px) ; c = mix(c, P.edge, smoothstep(0.86, 0.97, s.aux.z) * 0.6 * f32(P.margin > 0.07)); thin *= 1.6; s.metal = 0.0; }
    s.color = c; deep = mix(mix(0.35, 1.0, above) * mix(0.5, 1.0, smoothstep(-1.0, -0.1, high)), 1.0, fly * 0.85); s.filmDepth = 280.0 + 220.0 * along + 100.0 * u.seed; velvet = 0.0;
  } else {
    // bodies, feelers, legs, eyes: hair catches the light at the rim
    var c = P.body; if (part == 2) { let ring = 0.5 + 0.5 * sin(s.uv.y * 95.0); c = mix(c, mix(c * 0.4, hue * 0.8 + c * 0.3, ring), smoothstep(0.42, 0.55, s.uv.y) * 0.55 * smoothstep(0.05, 0.02, px)); let hair = lm_noiseTex(vec3f(s.local * vec3f(9.0, 2.0, 9.0) + u.seed)); c *= 0.7 + 0.6 * hair.w; s.nor = normalize(s.nor + (hair.xyz - 0.5) * 0.5 * smoothstep(0.03, 0.01, px)); }
    s.color = c; s.roughness = 0.75; thin = 0.0; film = 0.0; velvet = 0.8; glowAt = 0.1; if (part == 10) { s.color = vec3f(0.012, 0.009, 0.014) + P.accent * 0.05; s.coat = 1.0; s.coatRoughness = 0.08; velvet = 0.0; }
    if (part == 3) { s.color = mix(P.body, P.edge, smoothstep(0.7, 0.9, s.uv.y)); } deep = mix(mix(0.5, 1.0, above), 1.0, fly);
  }
  s.film = film; s.sheen = (s.color * 1.1 + P.shine * 0.05) * velvet * 0.5; s.translucency = lm_vivid(s.color, 1.25) * thin; s.cavity = deep;
  s.translucency *= 1.0 + 0.7 * fly; s.emissive = lm_vivid(s.color, 1.2) * lm_irradiance(vec3f(0.0, 1.0, 0.0)) * 0.55 * fly * (1.0 - 0.8 * s.metal); // a cloud in the open is lit from all around
  s.emissive += P.glow * lm_pow2(lm_sat(u.heat)) * P.glowAmount * glowAt * mix(vec3f(1.0), s.color * 1.6 + 0.1, 0.6);
}`,
      },
    },
    {
      name: 'shade', // the darkness between them: a body just under the flock, gone where they have flown
      kind: 'surface',
      shadow: false,
      cull: 'back',
      wgsl: {
        vertex: 'fn vertex(v: ptr<function, Vertex>, u: UnitInfo) { v.pos -= v.nor * O.info2.y * (0.30 + 0.75 * P.crisp); }',
        coverage: 'fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { return 1.0 - step(0.05 + 0.17 * lm_noiseTex(s.local * 1.6).x, u.free); }',
        surface: 'fn surface(s: ptr<function, Surface>, u: UnitInfo) { let c = wing_hue(u); let soft = f32(P.kind == 2.0 || P.kind == 3.0 || P.kind == 4.0); s.color = (c * c * mix(0.30, 0.55, soft) + c * mix(0.05, 0.30, soft)) * (0.6 + 0.8 * lm_noiseTex(s.local * 3.0).z); s.roughness = 0.85; s.specular = 0.3; s.cavity = mix(0.35, 0.75, soft); s.emissive = P.glow * lm_pow2(lm_sat(u.heat)) * P.glowAmount * 0.15; }',
      },
    },
  ],
};
