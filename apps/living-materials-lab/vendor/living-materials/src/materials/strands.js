// Strands: tapering tubes that bend, swing and carry light. Anemone, fur, grass, tentacles, coral, moss, fibre optics.
// A strand is one curve: its lean in the tangent plane is a cubic along its length, made of its habit (lay, curl, clump, droop)
// and of three swinging joints that pass every movement on from the root to the tip. Meshes only name a place on that curve.
import { FIT } from './index.js';
import { presets } from './strands.presets.js';
import { strandMeshes, TIPS } from './strands.mesh.js';

const palette = (label, group, colors, help) => ({ type: 'palette', default: colors, label, group, help });
const tone = (label, group, value, help) => ({ type: 'color', default: value, label, group, help });
const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });

const params = {
  colors: palette('Colours', 'Colour', ['#2a14b0', '#6a22f0', '#b428f0', '#ff3f96'], 'Laid over the form, see Pattern.'),
  tips: palette('Tip colours', 'Colour', ['#ff2f45', '#ff5a2e', '#c9ff3d', '#4fc3ff'], 'They come in drifts over the form.'),
  root: tone('Root colour', 'Colour', '#160a4a', 'The depths between the strands.'),
  pattern: { type: 'select', options: ['height', 'clouds', 'bands', 'random'], default: 'clouds', label: 'Pattern', group: 'Colour', help: 'How the colours are laid over the form.' },
  patternScale: amount('Pattern size', 'Colour', 1, 5, 'Higher: finer patches.', { min: 0.1 }),
  colorVariation: amount('Colour variety', 'Colour', 0.2, 1, 'How much neighbours differ.'),
  shift: amount('Colour run', 'Colour', 0.2, 1, 'How far the colour moves along the palette from root to tip.', { min: -1 }),
  tipTint: amount('Dipped tips', 'Colour', 0.3, 1, 'How much the end of the strand itself takes the tip colour.'),
  bands: amount('Rings', 'Colour', 0.4, 1, 'Fine rings around the strand.'),
  bandCount: amount('Number of rings', 'Colour', 26, 80, 'Along one strand.', { min: 2, step: 1 }),

  roughness: amount('Roughness', 'Finish', 0.42, 1, '0 wet glass, 1 felt.', { min: 0.05 }),
  wet: amount('Wetness', 'Finish', 0.5, 1, 'A clear glossy film over the strand.'),
  flesh: amount('Translucency', 'Finish', 0.7, 1.5, 'How much light passes through.'),
  sheen: amount('Soft rim', 'Finish', 0.1, 1.5, 'The bright edge of fur and velvet.'),
  pearl: amount('Pearl', 'Finish', 0.15, 1, 'Colours of mother-of-pearl on the tips.'),
  relief: amount('Grain', 'Finish', 0.1, 1, 'Small bumps, as on coral or bark.'),
  suckers: amount('Suckers', 'Finish', 0, 1, 'Two rows of cups along each strand. Best on thick ones.'),
  depth: amount('Depth', 'Finish', 0.85, 1, 'How dark it gets between the roots.'),

  glow: tone('Light colour', 'Light', '#ff7ad9', 'Of the light inside the strands.'),
  inner: amount('Light inside', 'Light', 0.12, 2, 'A steady nerve of light in the core of each strand.'),
  sparks: amount('Sparks', 'Light', 0.35, 3, 'Short packets of light that climb from the root now and then.'),
  tipGlow: amount('Glowing tips', 'Light', 0.25, 4, 'Light of the tips.'),
  underglow: amount('Light below', 'Light', 0.2, 3, 'Light of the body, seen between the roots.'),
  glowAmount: amount('Response', 'Light', 1.2, 4, 'How brightly strands answer to touch, pulses and growth.'),

  fit: FIT,
  length: amount('Length', 'Shape', 5, 16, 'Compared with the space between strands.', { min: 0.5 }),
  thickness: amount('Thickness', 'Shape', 0.3, 1.6, 'Compared with the space between strands.', { min: 0.02, rebuild: true }),
  taper: amount('Taper', 'Shape', 0.6, 1, '0 a pipe, 1 a needle.'),
  flat: amount('Flatten', 'Shape', 0, 1, '0 round, 1 a creased blade like grass.'),
  long: amount('Long ones', 'Shape', 0.08, 0.5, 'Share of strands that outgrow the others.'),
  longer: amount('How much longer', 'Shape', 1.5, 3, 'Length of the long ones compared with the rest.', { min: 1 }),
  tuft: { type: 'number', min: 1, max: 7, step: 1, default: 1, label: 'Hairs per tuft', group: 'Shape', help: 'Draws several thin strands in place of one. For fur, grass and moss.', rebuild: true },
  tip: { type: 'select', options: TIPS, default: 'ball', label: 'Tip', group: 'Shape', help: 'What sits at the end.', rebuild: true },
  tipSize: amount('Tip size', 'Shape', 1.7, 6, 'Compared with the thickness of the strand.', { min: 0.2 }),
  beads: { type: 'number', min: 0, max: 14, step: 1, default: 0, label: 'Beads', group: 'Shape', help: 'Turns the strand into a string of beads.', rebuild: true },
  branches: { type: 'number', min: 0, max: 24, step: 1, default: 0, label: 'Branches', group: 'Shape', help: 'Side strands on every strand.', rebuild: true },
  layout: { type: 'select', options: ['spiral', 'fan', 'crown'], default: 'spiral', label: 'Branching', group: 'Shape', help: 'Around the strand, flat like a fern, or all from the top like a dandelion.', rebuild: true },
  branchTips: { type: 'bool', default: true, label: 'Tips on branches', group: 'Shape', help: 'Give branches the same tip.', rebuild: true },
  branchLength: amount('Branch length', 'Shape', 0.35, 1.2, 'Compared with the strand.'),
  branchWidth: amount('Branch width', 'Shape', 0.7, 3, 'Compared with the strand where they leave it.', { min: 0.1 }),
  branchAngle: amount('Branch angle', 'Shape', 0.8, 2.4, 'Away from the strand, in radians.'),

  lay: amount('Lie down', 'Habit', 0.35, 1.6, '0 stands on end, 1.5 lies flat along the form.'),
  curl: amount('Curl', 'Habit', 0.7, 6, 'How far the tip rolls over, in radians.', { min: -6 }),
  tangle: amount('Tangle', 'Habit', 0.35, 1.5, 'How much each strand goes its own way.'),
  clump: amount('Clump', 'Habit', 0.3, 2, 'Strands lean together in locks.'),
  clumpScale: amount('Size of locks', 'Habit', 1, 4, 'Higher: smaller locks.', { min: 0.2 }),
  droop: amount('Weight', 'Habit', 0.1, 2, 'Strands hang down. Below 0 they float up.', { min: -2 }),
  coils: { type: 'number', min: 0, max: 10, step: 1, default: 0, label: 'Coils', group: 'Habit', help: 'Turns of a corkscrew along the strand, for wool and springs.', rebuild: true },
  coilWidth: amount('Coil width', 'Habit', 0.5, 2, 'Compared with the space between strands.'),

  sway: amount('Sway', 'Motion', 0.35, 2, 'A slow current that never stops.'),
  push: amount('Hidden pushes', 'Motion', 0.35, 2, 'Something moves underneath: the strands part above it and close again.'),
  pushSpeed: amount('Speed of pushes', 'Motion', 1, 4, 'How fast it wanders.'),
  limp: amount('Limpness', 'Motion', 0.5, 1, '0 a quill, 1 a ribbon in water. Limp strands trail further behind.'),
  swell: amount('Swallow', 'Motion', 0.35, 2, 'A bulge that travels up with the light when a strand is excited.'),
  size: { type: 'number', min: 0.2, max: 4, step: 0.01, default: 1, label: 'Size', group: 'Shape', help: 'Scales length and thickness together.' },
  variation: { type: 'number', min: 0, max: 0.9, step: 0.01, default: 0.26, label: 'Size variety', group: 'Shape', help: 'How much sizes differ.' },
};

export default {
  type: 'strands',
  label: 'Strands',
  description: 'Supple living threads: anemones, fur, grass, tentacles, coral, moss and fibres of light.',
  count: 9000,
  params,
  presets,
  motion: { bend: 9, bendDamping: 0.42, drag: 1.5, turn: 14 },

  // Five vectors per strand: three joints (lean xy, its speed zw, both in the tangent plane), the light that climbs, and the lock it belongs to.
  state: 5,
  update: /* wgsl */`
fn st_joint(j: vec4f, aim: vec2f, w: f32, z: f32, h: f32) -> vec4f { let v = (j.zw + h * w * w * (aim - j.xy)) / (1.0 + 2.0 * z * w * h + w * w * h * h); return vec4f(j.xy + v * h, v); }
fn update(q: ptr<function, Unit>, s: Sim, reset: bool) {
  let i = s.id * LM_STATE; let h = s.dt; let own = vec2f(cos(s.rnd.x * TAU), sin(s.rnd.x * TAU)); let lean = lm_unrotate(q.quat, q.bend);
  // pressed down it splays to its own side
  var aim = lean.xy + own * max(-lean.z, 0.0) * 0.9;
  // a slow current, a little different for every strand
  let flow = lm_noise3(s.home * 0.9 + vec3f(0.0, -s.time * 0.21, s.time * 0.13)); aim += lm_unrotate(q.quat, flow).xy * P.sway * 0.95 + own.yx * sin(s.time * (0.7 + 0.9 * s.rnd.y) + s.seed * TAU) * 0.07 * P.sway;
  // something wanders below: strands part above it
  let pp = s.home * 1.15 + vec3f(s.time * 0.10, -s.time * 0.19, s.time * 0.14) * P.pushSpeed; let e = 0.09; let f = lm_noise(pp); let lump = smoothstep(0.06, 0.42, f) * P.push;
  if (lump > 0.0) { let g = vec3f(lm_noise(pp + vec3f(e, 0.0, 0.0)), lm_noise(pp + vec3f(0.0, e, 0.0)), lm_noise(pp + vec3f(0.0, 0.0, e))) - f; let away = -lm_unrotate(q.quat, lm_turn(g / e)); aim += away.xy * lump * 0.75; }
  let long = length(aim); if (long > 1.7) { aim *= 1.7 / long; }
  // each joint follows the one below it, later and with more swing
  let k = mix(1.9, 0.62, P.limp) * mix(0.8, 1.25, s.rnd.z); let z = mix(0.75, 0.36, P.limp);
  var a = lm_extraOut[i]; var b = lm_extraOut[i + 1u]; var c = lm_extraOut[i + 2u]; var l = lm_extraOut[i + 3u];
  if (reset) { a = vec4f(aim * 0.3, 0.0, 0.0); b = vec4f(aim * 0.64, 0.0, 0.0); c = vec4f(aim, 0.0, 0.0); l = vec4f(q.heat, q.heat, q.heat, lump); }
  else {
    a = st_joint(a, aim * 0.30, 13.0 * k, z + 0.15, h); b = st_joint(b, a.xy * 2.13, 9.5 * k, z, h); c = st_joint(c, b.xy * 1.56, 7.5 * k, z, h); let m = length(c.xy); if (m > 2.6) { c = vec4f(c.xy * 2.6 / m, c.zw * 0.9); }
    l.x += (q.heat - l.x) * (1.0 - exp(-h * 16.0)); l.y += (l.x - l.y) * (1.0 - exp(-h * 9.0)); l.z += (l.y - l.z) * (1.0 - exp(-h * 7.0)); l.w += (lump - l.w) * (1.0 - exp(-h * 5.0));
  }
  lm_extraOut[i] = a; lm_extraOut[i + 1u] = b; lm_extraOut[i + 2u] = c; lm_extraOut[i + 3u] = l;
  // locks: lean towards the ridge of a fixed pattern
  let cp = s.home * 7.0 * P.clumpScale + 3.7; let c0 = lm_noise(cp); let d = 0.2; let slope = vec3f(lm_noise(cp + vec3f(d, 0.0, 0.0)), lm_noise(cp + vec3f(0.0, d, 0.0)), lm_noise(cp + vec3f(0.0, 0.0, d))) - c0;
  lm_extraOut[i + 4u] = vec4f(lm_unrotate(q.quat, lm_turn(slope / d)).xy, c0, 0.0);
}`,

  common: /* wgsl */`
fn st_hue(u: UnitInfo, own: f32) -> f32 {
  let p = u.home * P.patternScale; let clouds = lm_noiseTex(p * 0.34 + 0.31).x; let height = u.rest.y * 0.5 + 0.5; var t = height;
  if (P.pattern > 2.5) { t = own; } else if (P.pattern > 1.5) { t = 0.5 + 0.5 * sin((height * 8.0 + clouds * 5.0) * P.patternScale); } else if (P.pattern > 0.5) { t = height * 0.35 + smoothstep(0.3, 0.7, clouds) * 0.75 - 0.05; }
  return t + (own - 0.5) * P.colorVariation + u.tint;
}
/** The light that climbs a strand after an event: 0 root .. 1 tip. */
fn st_climb(l: vec4f, t: f32) -> f32 { return mix(mix(l.x, l.y, lm_sat(t * 2.0)), l.z, lm_sat(t * 2.0 - 1.0)); }
`,

  parts: [
    {
      name: 'strands',
      kind: 'units',
      reach: (p) => (p.length * 1.3 * Math.max(1, p.long > 0 ? p.longer : 1) * (1 + (p.branches ? p.branchLength * (p.layout === 'crown' ? 1 : 0.4) : 0)) + p.thickness * p.tipSize * 2) * 1.02 + 0.7,
      lodPixels: [280, 160],
      shadowLod: 2,
      cull: 'back',
      meshes: (p, { quality }) => strandMeshes(p, quality),
      wgsl: {
        vertex: /* wgsl */`
struct Strand { a: vec2f, b: vec2f, c: vec2f, d: vec2f, len: f32, rad: f32, grown: f32 }
fn st_lean(S: Strand, t: f32) -> vec2f { return S.a + t * (S.b + t * (S.c + t * S.d)); }
fn st_dir(b: vec2f) -> vec3f { let a = length(b); if (a < 1e-4) { return vec3f(b, 1.0); } return vec3f(b * (sin(a) / a), cos(a)); }
/** The centre line: the direction summed up from the root (four Gauss points are exact enough for any curl we allow). */
fn st_spine(S: Strand, t: f32) -> vec3f {
  return S.len * t * (0.1739274 * (st_dir(st_lean(S, t * 0.0694318)) + st_dir(st_lean(S, t * 0.9305682))) + 0.3260726 * (st_dir(st_lean(S, t * 0.3300095)) + st_dir(st_lean(S, t * 0.6699905))));
}
fn st_width(S: Strand, t: f32, light: vec4f) -> f32 {
  var w = mix(1.0, pow(max(1.0 - t, 0.0), 0.8), P.taper) * (1.0 + 0.45 * exp(-t * 11.0));
  if (P.beads > 0.5) { let k = abs(sin(PI * t * P.beads)); w *= 0.30 + 0.95 * sqrt(k) * (1.0 - 0.25 * t); }
  return S.rad * w * (1.0 + P.swell * 0.8 * min(st_climb(light, t), 1.5) * (1.0 - 0.4 * t));
}
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  let hair = u32(v.uv.x + 0.5); let s = v.uv.y; let kind = u32(v.aux.x + 0.5); let isTip = (kind & 1u) == 1u; let branch = kind >= 2u; let t = select(s, v.aux.y, branch);
  let n1 = lm_state(u.id, 0u, LM_STATE).xy; let n2 = lm_state(u.id, 1u, LM_STATE).xy; let n3 = lm_state(u.id, 2u, LM_STATE).xy; let light = lm_state(u.id, 3u, LM_STATE); let lock = lm_state(u.id, 4u, LM_STATE);
  // the hairs of a tuft share the motion, not the habit
  let own = lm_rand(u.id * 8u + hair, 21u); let own2 = lm_rand(u.id * 8u + hair, 22u); let own3 = lm_rand(u.id * 8u + hair, 23u); let way = vec2f(cos(own * TAU), sin(own * TAU));
  var root = vec3f(0.0); if (hair > 0u) { let a = f32(hair) * 2.39996 + u.seed * TAU; root = vec3f(cos(a), sin(a), 0.0) * 0.62 * sqrt(f32(hair) / max(P.tuft, 1.0)); }
  let g = lm_sat(u.phase); let rises = smoothstep(0.0, 1.0, g); let big = own3 < P.long;
  var S: Strand; S.grown = g;
  S.len = lm_within(P.length * select(mix(0.8, 1.15, own2), P.longer, big), 0.95 * u.girth / max(P.fit, 1e-3)) * mix(0.10, 1.0, rises) * (1.0 + 0.4 * max(u.phase - 1.0, 0.0)) * (1.0 + 0.16 * light.w + 0.10 * min(light.z, 1.5));
  S.rad = P.thickness * 0.5 * select(mix(0.8, 1.2, own), mix(1.0, P.longer, 1.1), big) * mix(0.25, 1.0, smoothstep(0.0, 0.7, g));
  let calm = 1.0 / (1.0 + 1.3 * max(u.bend.z, 0.0)); let home = 1.0 - 0.6 * u.free; let up = vec2f(0.0, 1.0); let down = lm_unrotate(u.quat, vec3f(0.0, -1.0, 0.0)).xy;
  let roll = normalize(up * (0.2 + P.lay) + way * (0.25 + P.tangle) + 1e-4); let rest = calm * home;
  let hook = mix(0.55, 1.35, own2);
  S.a = (up * P.lay * 0.5 + way * P.tangle * 0.22) * rest;
  S.b = (up * P.lay * 0.5 + way * P.tangle * 0.55 + lock.xy * P.clump * 0.55 + roll * P.curl * hook * 0.45) * rest + 9.0 * n1 - 4.5 * n2 + n3;
  S.c = (roll * P.curl * hook * 0.55 + down * P.droop * 1.1) * rest + up * (1.0 - g) * 4.6 - 22.5 * n1 + 18.0 * n2 - 4.5 * n3; // a young strand is rolled up like a fern
  S.d = 13.5 * n1 - 13.5 * n2 + 4.5 * n3;

  let b = st_lean(S, t); let bl = length(b); let turn = select(vec4f(0.0, 0.0, 0.0, 1.0), lm_qaxis(vec3f(-b.y, b.x, 0.0) / max(bl, 1e-5), bl), bl > 1e-4);
  var e1 = lm_rotate(turn, vec3f(1.0, 0.0, 0.0)); var e2 = lm_rotate(turn, vec3f(0.0, 1.0, 0.0)); var along = lm_rotate(turn, vec3f(0.0, 0.0, 1.0)); var p = root + st_spine(S, t);
  if (P.coils > 0.5) { // corkscrew: a circle around the centre line
    let w = TAU * P.coils; let f = w * t + own * TAU; let open = smoothstep(0.0, 0.16, t) * P.coilWidth * g * (1.0 - 0.35 * t); let c = cos(f); let n = sin(f); p += (e1 * c + e2 * n) * open;
    along = normalize(along * S.len + (e2 * c - e1 * n) * w * open); e1 = normalize(e1 - along * dot(e1, along)); e2 = cross(along, e1);
  }
  if (u.free > 0.0) { p += e1 * sin(t * 6.0 - F.cam.w * (2.5 + 3.0 * own) + own2 * TAU) * u.free * t * S.len * 0.07; } // let go, it swims
  var r = st_width(S, t, light); if (t < 0.12) { r *= mix(1.0, sqrt(t / 0.12), max(u.free, 1.0 - g)); }
  // never thinner than a pixel can show: thin things would sparkle
  let px = distance(u.pos, F.cam.xyz) * F.up.w * F.size.w * 2.0 / max(u.scale, 1e-6); r = max(r, 0.5 * px * smoothstep(1.02, 0.9, t));
  var q = v.pos; var n = v.nor; var place = t; let e = 0.02; var slope = (st_width(S, min(t + e, 1.0), light) - st_width(S, t, light)) / (e * S.len);
  if (branch) {
    let out = e1 * cos(v.aux.z) + e2 * sin(v.aux.z); let far = S.len * P.branchLength * v.aux.w * smoothstep(t * 0.7, 0.35 + t * 0.65, g); let a0 = P.branchAngle * (1.1 + 0.3 * (own2 - 0.5)); let a1 = -P.branchAngle * 0.4;
    let x0 = a0 + a1 * s * 0.2113; let x1 = a0 + a1 * s * 0.7887; let from_ = p + (along * (cos(x0) + cos(x1)) + out * (sin(x0) + sin(x1))) * 0.5 * far * s;
    let x = a0 + a1 * s; let to = along * cos(x) + out * sin(x); let side = normalize(cross(along, out)); p = from_; along = to; e1 = side; e2 = cross(to, side);
    r = max(r * P.branchWidth * mix(1.0, 0.30, s * P.taper), 0.5 * px); place = mix(t, 1.0, s); slope = 0.0;
  }
  if (isTip) {
    let round = P.tip > 0.5 && P.tip < 1.5; let pop = lm_smooth5(0.55, 0.95, g) * (1.0 + 1.5 * max(u.phase - 1.0, 0.0)); let big_ = S.rad * P.tipSize * mix(0.72, 1.3, own3) * pop * select(1.0, 0.7, branch) * (1.0 + 0.3 * min(light.z, 2.0));
    let R = max(select(big_, r, round), 0.5 * px * step(0.01, pop)); q *= R; p += e1 * q.x + e2 * q.y + along * q.z; v.nor = normalize(e1 * n.x + e2 * n.y + along * n.z);
  } else {
    let thin = 1.0 - 0.92 * P.flat; q = vec3f(q.x, q.y * thin + abs(q.x) * P.flat * 0.45, 0.0) * r; n = normalize(vec3f(n.x * max(thin, 0.02) - sign(n.x) * P.flat * 0.32 * sign(n.y), n.y, -slope));
    p += e1 * q.x + e2 * q.y; v.nor = normalize(e1 * n.x + e2 * n.y + along * n.z);
  }
  v.tan = along; let ring = v.pos.xy; let high = v.pos.z; v.pos = p; v.uv = ring; v.aux = vec4f(select(0.0, 1.0, isTip), place, own, high);
}`,
        surface: /* wgsl */`
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let tip = s.aux.x; let t = lm_sat(s.aux.y); let own = s.aux.z; let light = lm_state(u.id, 3u, LM_STATE); let hue = st_hue(u, fract(own * 3.0 + u.seed));
  var c = mix(colorsAt(clamp(hue + P.shift * (t - 0.35), 0.0, 1.0)), u.color.rgb, u.color.a); c *= 0.72 + 0.56 * fract(own * 7.7); // tips change colour in drifts, with strays from the neighbours: picked one by one they read as confetti
  let drift = 0.5 + 0.62 * lm_noise(u.home / max(O.info2.y, 1e-4) * 0.055 + u.seed * 7.0) + (fract(own * 13.7 + u.seed) - 0.5) * 0.42; let ends = tipsPick(u32(clamp(drift, 0.0, 0.999) * max(P.tipsCount, 1.0)));
  c = mix(mix(P.root, c * c, 0.25), c, smoothstep(0.0, 0.62, t)); c = mix(c, ends, P.tipTint * smoothstep(0.55, 1.0, t)); c = mix(c, ends, step(0.5, tip));
  let across = 1.0 - lm_sat(dot(s.nor, s.view)); let body = 1.0 - tip; let wide = P.thickness * 0.5; let near = smoothstep(0.55, 0.12, s.pixel / max(wide, 1e-3)); let side = cross(s.tan, s.nor);
  // rings, each strand with its own rhythm
  let turns = P.bandCount * TAU; let grain = lm_noiseTex(vec3f(t * 1.7, own * 3.1, 0.2)).x; let wave = t * turns + own * 40.0 + grain * 9.0; let fine = P.bands * body * smoothstep(0.35, 0.08, s.pixel * P.bandCount / P.length);
  c *= 1.0 - 0.42 * fine * smoothstep(0.1, 0.95, sin(wave)); s.nor = normalize(s.nor + s.tan * cos(wave) * 0.16 * fine * near);
  if (P.relief > 0.0) { // small bumps
    let q = vec3f(normalize(s.uv + 1e-5) * 0.16, t * P.length / P.thickness * 0.32 + own * 3.0) * 1.1; let e = 0.012; let h = lm_noiseTex(q).yz; let k = P.relief * body * near;
    let across_ = normalize(vec2f(-s.uv.y, s.uv.x) + 1e-5); let dx = lm_noiseTex(q + vec3f(across_ * e, 0.0)).y - h.x; let dy = lm_noiseTex(q + vec3f(0.0, 0.0, e)).y - h.x; s.nor = normalize(s.nor - (side * -dx + s.tan * dy) * k * 9.0); c *= 1.0 + (h.x - 0.5) * k * 1.3;
  }
  // two rows of suckers on the side that shows when the strand lies over; measured in strand radii, so they stay round and shrink with it
  var cup = 0.0; var rim = 0.0;
  if (P.suckers > 0.0 && tip < 0.5) {
    let a0 = 1.5 * (own - 0.5); let ring = normalize(s.uv + 1e-5); let round = atan2(dot(ring, vec2f(cos(a0), sin(a0))), dot(ring, vec2f(sin(a0), -cos(a0)))); let row = select(-1.0, 1.0, round > 0.0);
    let run = mix(t, 5.0 * (1.0 - pow(max(1.0 - t, 1e-4), 0.2)), P.taper) * P.length / (wide * 0.98); let q = vec2f(abs(round) - 0.52, (fract(run + row * 0.25) - 0.5) * 0.98) / 0.45; let d = length(q);
    let ok = P.suckers * smoothstep(1.3, 0.95, abs(round)) * smoothstep(0.04, 0.16, t) * smoothstep(0.25, 0.06, s.pixel / P.thickness); let lip = exp(-lm_pow2((d - 0.70) / 0.17)); rim = smoothstep(0.98, 0.82, d) * ok; cup = smoothstep(0.62, 0.40, d) * ok;
    c = mix(c, mix(ends, c, 0.25), rim); c = mix(c, c * c * 0.5, cup); let tilt = (d - 0.70) * 5.5 * lip - 0.9 * cup * d; let out = q / max(d, 1e-3); s.nor = normalize(s.nor + (side * row * out.x + s.tan * out.y) * tilt * ok);
  }
  c *= mix(1.0, 0.42 + 0.58 * across, tip * P.wet); s.color = c; s.roughness = mix(P.roughness, P.roughness * 0.55, tip); s.coat = P.wet * mix(smoothstep(0.1, 0.5, t), 1.0, tip); s.specular = mix(0.55, 1.0, tip); s.coatRoughness = 0.12; s.aniso = 0.45 * body * (1.0 - P.wet);
  s.sheen = mix(c, vec3f(1.0), 0.25) * P.sheen; s.film = P.pearl * tip; s.filmDepth = 300.0 + 260.0 * own; s.scatter = 0.55;
  s.translucency = lm_vivid(c, 1.25) * P.flesh * mix(0.35, 1.0, t);
  let deep = mix(1.0, 0.06 + 0.94 * smoothstep(0.02, 0.85, t), P.depth); s.cavity = deep * (1.0 - 0.6 * cup); s.color = c * mix(1.0, 0.25 + 0.75 * deep, P.depth);
  // far away a crowd of strands is shaded like the form under it, not like noise
  let up = lm_rotate(u.quat, vec3f(0.0, 0.0, 1.0)); s.nor = normalize(mix(s.nor, up, 0.18 + 0.42 * smoothstep(0.15, 1.1, s.pixel / max(wide, 1e-3))));

  // light: a nerve in the core seen through the flesh, packets that climb by themselves, events that travel up
  let core = lm_pow2(1.0 - across); let every = 1.8 + 3.6 * u.rnd.y; let clock = (F.cam.w - t * 0.6) / every + u.rnd.z * 19.0; let since = fract(clock) * every; let fires = step(0.55, lm_rand(u32(floor(clock) + 4096.0) * 31u + u.id, 5u));
  let spark = P.sparks * exp(-since * 5.0) * smoothstep(0.0, 0.06, since) * fires; let event = st_climb(light, t) * P.glowAmount; let gran = 0.45 + 1.1 * lm_noiseTex(vec3f(t * 2.6 - F.cam.w * 0.12, own * 5.0, s.uv.x * 0.12)).w;
  let gel = mix(0.55, gran * (1.5 * core * core + 0.25), near * body); let nerve = P.inner * (0.35 + 0.65 * t) + spark * 1.5 + event / (1.0 + 0.5 * event) * 0.8 * (0.15 + 0.95 * core * core) + light.w * 0.10 * P.glowAmount;
  var glow = P.glow * nerve * gel * mix(1.0, 0.2, tip); glow += P.glow * P.underglow * exp(-t * 6.5) * 0.7 * smoothstep(0.35, 0.7, lm_noiseTex(u.home * 0.9 + vec3f(0.0, F.cam.w * 0.02, 0.0)).x);
  let seed = mix(0.45, 1.35, core); glow += tip * (ends * 0.85 + 0.15 * P.glow) * (P.tipGlow + event * 1.1 + spark * 1.4) * seed;
  glow += body * ends * P.tipGlow * 0.5 * smoothstep(0.8, 1.0, t); s.emissive = glow + (P.glow * cup * 0.6 + 0.0) * (nerve + 0.1);
}`,
      },
    },
    {
      name: 'skin', // the body between the roots
      kind: 'surface',
      shadow: false,
      cull: 'back',
      wgsl: {
        vertex: 'fn vertex(v: ptr<function, Vertex>, u: UnitInfo) { v.pos -= v.nor * O.info2.y * 0.12; }',
        coverage: 'fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { return 1.0 - step(0.04 + 0.2 * lm_noiseTex(s.local * 1.1).x, u.free); }',
        surface: 'fn surface(s: ptr<function, Surface>, u: UnitInfo) { let c = colorsAt(clamp(st_hue(u, 0.5), 0.0, 1.0)); let n = lm_noiseTex(s.local * 3.0); s.color = mix(P.root, c * c, 0.22) * (0.25 + 0.6 * n.z) * mix(2.6, 0.8, P.depth); s.roughness = 0.6; s.specular = 0.5; s.cavity = mix(0.7, 0.16, P.depth); s.emissive = P.glow * (P.underglow * 0.7 + u.heat * P.glowAmount * 0.25) * lm_pow2(smoothstep(0.35, 0.75, n.x)); }',
      },
    },
  ],
};
