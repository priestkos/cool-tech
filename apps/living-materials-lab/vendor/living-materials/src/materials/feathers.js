// Feathers: a shaft, barbs in locks, a curved vane. They overlap like tiles along the flow of the form because each stands off
// the body by the same small angle, so the tip of one lies on the next. Colour comes from pigment, from drawn marks, and from the angle of view.
import { FIT } from './index.js';
import { featherMeshes } from './feathers.mesh.js';
import { presets } from './feathers.presets.js';

const palette = (label, group, colors, help) => ({ type: 'palette', default: colors, label, group, help });
const tone = (label, group, value, help) => ({ type: 'color', default: value, label, group, help });
const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });

const params = {
  colors: palette('Colours', 'Colour', ['#c4142a', '#f0381a', '#ff7a14', '#0a9a86', '#0b6f94'], 'Laid over the form, see Pattern.'),
  pattern: { type: 'select', options: ['height', 'clouds', 'bands', 'random'], default: 'clouds', label: 'Pattern', group: 'Colour', help: 'How the colours are laid over the form.' },
  patternScale: amount('Pattern size', 'Colour', 1, 5, 'Higher: finer patches.', { min: 0.1 }),
  colorVariation: amount('Colour variety', 'Colour', 0.18, 1, 'How much neighbours differ.'),
  run: amount('Colour run', 'Colour', 0.15, 1, 'How far the colour moves along the palette from root to tip.', { min: -1 }),
  downColor: tone('Down colour', 'Colour', '#5a1a2a', 'The soft lower part, seen when feathers lift.'),
  shaftColor: tone('Shaft colour', 'Colour', '#ffe3b8', 'The quill along the middle.'),

  mark: { type: 'select', options: ['none', 'tip', 'bars', 'lace', 'eye', 'spots', 'flame'], default: 'tip', label: 'Marking', group: 'Marking', help: 'What is drawn on each feather.' },
  markColor: tone('Marking colour', 'Marking', '#ffd23f', 'Colour of tips, bars, lace, spots and flames.'),
  markAmount: amount('Marking strength', 'Marking', 0.9, 1, 'How clearly it shows.'),
  markSize: amount('Marking size', 'Marking', 0.36, 1, 'How much of the feather it covers.'),
  markCount: amount('Number of marks', 'Marking', 4, 12, 'Bars or rows of spots on one feather.', { min: 1, step: 1 }),
  eye: palette('Eye spot', 'Marking', ['#120a3a', '#1238c8', '#0fb3b0', '#c98a2a', '#8fd13a'], 'Rings of the eye spot, from the centre outwards.'),

  shimmer: palette('Angle colours', 'Shimmer', ['#ff8a1f', '#ffd23f', '#3fd68a', '#1f8aff'], 'Structural colour: the first when seen face on, the last at a glancing angle.'),
  iridescence: amount('Shimmer', 'Shimmer', 0.08, 1, 'How much of the colour depends on the angle.'),
  flash: amount('Flash', 'Shimmer', 0, 1, 'Dark until it faces you, then it blazes, like a hummingbird.'),

  roughness: amount('Roughness', 'Finish', 0.48, 1, '0 polished, 1 powdery.', { min: 0.1 }),
  gloss: amount('Gloss', 'Finish', 0.15, 1, 'An oily film on top.'),
  thin: amount('Translucency', 'Finish', 0.6, 1.5, 'How much light passes through the vane.'),
  barbRelief: amount('Barbs', 'Finish', 0.7, 1.5, 'Depth of the fine lines of the vane.'),
  barbs: amount('Number of barbs', 'Finish', 64, 160, 'Fine lines on each side.', { min: 16, step: 1 }),
  depth: amount('Depth', 'Finish', 0.8, 1, 'How dark it gets under the overlap.'),
  glow: tone('Light colour', 'Finish', '#ffb04a', 'Light that escapes between feathers when fields excite them.'),
  glowAmount: amount('Glow', 'Finish', 0.6, 4, 'Strength of that light.'),

  fit: FIT,
  length: amount('Length', 'Shape', 2.7, 9, 'Compared with the space between feathers.', { min: 0.8 }),
  width: amount('Width', 'Shape', 1.55, 3, 'Compared with the space between feathers.', { min: 0.1 }),
  point: amount('Point', 'Shape', 0.2, 1, '0 round, 1 a lance.'),
  asymmetry: amount('One-sided', 'Shape', 0.1, 1, 'A narrow leading edge, as in flight feathers.'),
  bare: amount('Bare stem', 'Shape', 0, 0.8, 'Share of the shaft without a vane.'),
  disc: amount('Fan', 'Shape', 0, 2, 'Widens the end into a round fan, for eye feathers.'),
  shaft: amount('Shaft width', 'Shape', 0.6, 2, 'Thickness of the quill.'),
  barbAngle: amount('Barb angle', 'Shape', 0.72, 1.4, 'How steeply barbs leave the shaft, in radians.', { min: 0.2 }),
  fray: amount('Frayed edge', 'Shape', 0.35, 1, 'How deeply the edge is cut into points.'),
  splits: amount('Splits', 'Shape', 0.3, 1, 'Gaps where barbs have let go of each other.'),
  fluff: amount('Fluff', 'Shape', 0, 1, '0 a closed vane, 1 loose down.', { rebuild: true }),
  camber: amount('Bulge', 'Shape', 0.35, 1.2, 'How far the vane arches across.'),

  open: amount('Lift', 'Habit', 0.16, 1.4, 'How far feathers stand off the body, in radians.'),
  curl: amount('Curl', 'Habit', -0.12, 3, 'Above 0 tips roll outwards, below 0 they hug the body.', { min: -2 }),
  messy: amount('Disorder', 'Habit', 0.25, 1, 'How much each feather goes its own way.'),
  droop: amount('Weight', 'Habit', 0, 2, 'Long plumes hang down.'),

  raise: amount('Raise', 'Motion', 0.9, 2, 'How far excited feathers stand up.'),
  ruffle: amount('Ruffle', 'Motion', 0.3, 2, 'Waves that pass under the coat and lift it.'),
  ruffleSpeed: amount('Speed of ruffles', 'Motion', 1, 4, 'How fast they travel.'),
  limp: amount('Softness', 'Motion', 0.35, 1, '0 stiff quills, 1 plumes that trail behind.'),
  size: { type: 'number', min: 0.2, max: 4, step: 0.01, default: 1, label: 'Size', group: 'Shape', help: 'Scales length and width together.' },
  variation: { type: 'number', min: 0, max: 0.9, step: 0.01, default: 0.14, label: 'Size variety', group: 'Shape', help: 'How much sizes differ.' },
};

/** Things vertex and coverage need; shared by the drawing functions. */
const common = /* wgsl */`
fn fe_hue(u: UnitInfo, own: f32) -> f32 {
  let p = u.home * P.patternScale; let clouds = lm_noiseTex(p * 0.34 + 0.31).x; let height = u.rest.y * 0.5 + 0.5; var t = height;
  if (P.pattern > 2.5) { t = own; } else if (P.pattern > 1.5) { t = 0.5 + 0.5 * sin((height * 9.0 + clouds * 4.0) * P.patternScale); } else if (P.pattern > 0.5) { t = height * 0.4 + smoothstep(0.3, 0.7, clouds) * 0.7 - 0.05; }
  return t + (own - 0.5) * P.colorVariation + u.tint;
}
/** How loose the barbs are at a place on the vane. */
fn fe_loose(ax: f32, along: f32) -> f32 { return max(P.fluff * smoothstep(0.05, 0.5, ax), max(P.fray * 0.8 * smoothstep(0.80, 1.0, ax), 0.75 * smoothstep(0.34, 0.12, along) * smoothstep(0.1, 0.6, ax))); }
/** Fades the barbs before they get thinner than a pixel. */
fn fe_fine(pixel: f32) -> f32 { return smoothstep(0.5, 0.16, pixel * P.barbs / (P.length * 0.88)); }
`;

export default {
  type: 'feathers',
  label: 'Feathers',
  description: 'Overlapping feathers with real barbs: plumage, plumes and down, with colours that turn with the angle.',
  count: 7000,
  params,
  presets,
  motion: { bend: 10, bendDamping: 0.4, drag: 1.1, turn: 13 },

  // Three vectors per feather: hinge and tip (yaw and lift, then their speeds), and the wave that passes under it with the light it lets out.
  state: 3,
  update: /* wgsl */`
fn fe_joint(j: vec4f, aim: vec2f, w: f32, z: f32, h: f32) -> vec4f { let v = (j.zw + h * w * w * (aim - j.xy)) / (1.0 + 2.0 * z * w * h + w * w * h * h); return vec4f(j.xy + v * h, v); }
fn update(q: ptr<function, Unit>, s: Sim, reset: bool) {
  let i = s.id * LM_STATE; let h = s.dt; let lean = lm_unrotate(q.quat, q.bend); var a = lm_extraOut[i]; var b = lm_extraOut[i + 1u]; var l = lm_extraOut[i + 2u];
  // waves under the coat: a ridge of noise that wanders over the form
  let p = s.home * 1.25 + vec3f(s.time * 0.12, -s.time * 0.26, s.time * 0.09) * P.ruffleSpeed; let wave = smoothstep(0.10, 0.45, lm_noise(p)) * P.ruffle; let shiver = sin(s.time * (1.1 + 1.6 * s.rnd.y) + s.seed * TAU) * 0.02 * P.ruffle;
  // stroked against the grain a feather rises, along it it lies closer
  var aim = vec2f(lean.x * 0.7, lean.z * 0.85 + max(-lean.y, 0.0) * 0.9 - max(lean.y, 0.0) * 0.18) + vec2f(shiver, wave * 0.6 + shiver + P.raise * min(q.heat, 1.6) * 0.75); aim = clamp(aim, vec2f(-1.0, -0.3), vec2f(1.0, 1.7));
  let k = mix(1.6, 0.6, P.limp) * mix(0.82, 1.22, s.rnd.z); let z = mix(0.7, 0.34, P.limp);
  if (reset) { a = vec4f(aim, 0.0, 0.0); b = vec4f(aim, 0.0, 0.0); l = vec4f(wave, q.heat, 0.0, 0.0); }
  else { a = fe_joint(a, aim, 15.0 * k, z + 0.15, h); b = fe_joint(b, a.xy + a.zw * 0.02 - a.zw * mix(0.02, 0.07, P.limp), 10.5 * k, z, h); l.x += (wave - l.x) * (1.0 - exp(-h * 6.0)); l.y += (q.heat - l.y) * (1.0 - exp(-h * 9.0)); }
  lm_extraOut[i] = a; lm_extraOut[i + 1u] = b; lm_extraOut[i + 2u] = l;
}`,
  common,

  parts: [
    {
      name: 'feathers',
      kind: 'units',
      reach: (p) => p.length * 1.12 + p.width * (1 + p.disc * 0.5) * 0.4 + 0.2,
      lodPixels: [150, 90],
      shadowLod: 2,
      meshes: (p, { quality }) => featherMeshes(p, quality),
      wgsl: {
        vertex: /* wgsl */`
struct Plume { a: vec2f, b: vec2f, c: vec2f, len: f32 }
fn fe_lean(S: Plume, t: f32) -> vec2f { return S.a + t * (S.b + t * S.c); } // sideways, away from the body
fn fe_dir(b: vec2f) -> vec3f { let a = length(b); if (a < 1e-4) { return vec3f(b.x, 1.0, b.y); } let k = sin(a) / a; return vec3f(b.x * k, cos(a), b.y * k); }
fn fe_spine(S: Plume, t: f32) -> vec3f {
  return S.len * t * (0.1739274 * (fe_dir(fe_lean(S, t * 0.0694318)) + fe_dir(fe_lean(S, t * 0.9305682))) + 0.3260726 * (fe_dir(fe_lean(S, t * 0.3300095)) + fe_dir(fe_lean(S, t * 0.6699905))));
}
fn vertex(v: ptr<function, Vertex>, u: UnitInfo) {
  let g = lm_sat(u.phase); let n1 = lm_state(u.id, 0u, LM_STATE).xy; let n2 = lm_state(u.id, 1u, LM_STATE).xy; let time = F.cam.w; let own = u.rnd;
  let len = lm_within(P.length, 2.2 * u.girth / max(P.fit, 1e-3)) * mix(0.86, 1.14, own.x) * mix(0.12, 1.0, smoothstep(0.0, 0.8, g)) * (1.0 + 0.3 * max(u.phase - 1.0, 0.0)); let wide = lm_within(P.width * 0.5, u.girth / max(P.fit, 1e-3));
  // habit: every feather leaves the body at nearly the same angle, that keeps the layers in order
  var S: Plume; S.len = len; let down = lm_unrotate(u.quat, vec3f(0.0, -1.0, 0.0)); let still = 1.0 - 0.7 * u.free;
  let lift = P.open * mix(0.85, 1.15, own.y) * still + (1.0 - g) * (1.0 - g) * 1.25; let curl = P.curl * mix(0.7, 1.3, own.z);
  S.a = vec2f((own.w - 0.5) * P.messy * 0.7 + n1.x * 0.7, max(lift + n1.y, 0.03));
  S.b = vec2f((own.y - 0.5) * P.messy * 0.8 + (n2.x - n1.x) * 0.8, curl * 0.4 + (n2.y - n1.y) * 1.2);
  S.c = vec2f(down.x * P.droop * 1.2, curl * 0.6 + max(down.z, -0.6) * P.droop * 0.9 + n2.y * 0.15);
  if (u.free > 0.0) { let w = time * (2.0 + 2.5 * own.x) + own.z * TAU; S.b += vec2f(sin(w * 0.7) * 0.3, sin(w) * 0.35) * u.free; } // adrift, it rocks

  let kind = v.aux.x; let r = v.nor.x; let k = v.pos.z; let end = 0.88; var flat = vec2f(0.0); var n = vec3f(0.0, 0.0, 1.0); var dir = vec2f(0.0, 1.0); var z = 0.0; var x = v.pos.x; var s = v.pos.y;
  if (kind < 0.5) { // vane
    let ax = abs(x); let side = v.nor.y; let soft = max(P.fluff, 0.8 * smoothstep(0.32, 0.1, s)); s = clamp(s + k * v.uv.x * mix(1.3, 0.75, soft) * (1.0 - mix(P.fray, 0.9, soft) * ax * ax * ax), 0.0, 1.0);
    // a barb starts on the shaft and ends on the outline, a little higher; towards the tip it turns forward and closes the vane
    let y0 = s * end * len; let lead = wide / tan(P.barbAngle) * mix(1.0, 0.6, P.point); let slack = (r - 0.5) * (P.splits * 0.22 * ax + soft * 0.5) * wide; let y1 = min(y0 + mix(min(lead, len * 0.4), (1.0 - end) * len, pow(s, 1.4)), len) ; let e = y1 / len;
    var h = pow(max(1.0 - pow(e, mix(4.5, 1.1, P.point)), 0.0), mix(0.5, 0.9, P.point)) * mix(smoothstep(P.bare - 0.02, P.bare + 0.26, s), 1.0, 0.35 * step(P.bare, 0.01)); h *= (1.0 - 0.45 * min(P.disc, 1.0)) + P.disc * exp(-lm_pow2((e - 0.80) / 0.15));
    let trim = 1.0 - r * 0.15 * (P.fray + soft); let x1 = wide * h * trim * (1.0 - P.asymmetry * 0.5 * step(side, 0.0) + P.asymmetry * 0.2 * step(0.0, side)); let y2 = mix(y0, y1, trim) + slack; let grown = lm_smooth5(0.0, 1.0, g * 1.9 - (1.0 - s) * 0.8);
    let mid = vec2f(x1 * 0.62, mix(y0, y2, 0.40)); flat = mix(mix(vec2f(0.0, y0), mid, ax), mix(mid, vec2f(x1, y2), ax), ax); dir = normalize(mix(mid - vec2f(0.0, y0), vec2f(x1, y2) - mid, ax) + vec2f(1e-5, 1e-4)); flat.x *= side * mix(0.06, 1.0, grown); dir.x *= side;
    let fx = flat.x / wide; z = -P.camber * 0.42 * wide * fx * fx + k * 0.010 + (r - 0.5) * ax * ax * (0.05 + 0.5 * soft * wide); n = normalize(vec3f(P.camber * 0.84 * fx, k * (0.10 + 0.2 * P.fray) + (r - 0.5) * 0.24, 1.0));
    x = side * ax;
  } else { // shaft: a raised ridge that thins towards the tip
    let px = distance(u.pos, F.cam.xyz) * F.up.w * F.size.w * 2.0 / max(u.scale, 1e-6); let w = max(P.shaft * 0.045 * mix(1.0, 0.18, s) * sqrt(len), 0.45 * px); flat = vec2f(x * w, s * end * len); z = 0.004 + k * w * 0.8; n = normalize(vec3f(x, 0.0, 0.75)); x = 0.0;
  }
  let t = flat.y / len; let b = fe_lean(S, t); let bl = length(b); let q = select(vec4f(0.0, 0.0, 0.0, 1.0), lm_qaxis(vec3f(b.y, 0.0, -b.x) / max(bl, 1e-5), bl), bl > 1e-4);
  v.pos = fe_spine(S, t) + lm_rotate(q, vec3f(flat.x, 0.0, z)) + vec3f(0.0, -0.12, 0.03 * u.seed - 0.06); v.nor = lm_rotate(q, n); v.tan = lm_rotate(q, vec3f(dir, 0.0)); v.uv = vec2f(x, s); v.aux = vec4f(flat.x / wide, t, r, kind);
}`,
        coverage: /* wgsl */`
fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 {
  if (s.aux.w > 0.5) { return 1.0; } let loose = fe_loose(abs(s.uv.x), s.aux.y); if (loose < 0.02) { return 1.0; }
  let fine = fe_fine(s.pixel); let q = s.uv.y * P.barbs; let edge = 1.0 - loose * 0.72; let soft = max(s.pixel * P.barbs / P.length * 1.3, 0.02); let line = 1.0 - smoothstep(edge - soft, edge + soft, abs(fract(q) - 0.5) * 2.0);
  return mix(1.0 - loose * 0.45, line, fine);
}`,
        surface: /* wgsl */`
fn surface(s: ptr<function, Surface>, u: UnitInfo) {
  let ax = abs(s.uv.x); let fx = s.aux.x; let t = lm_sat(s.aux.y); let stem = s.aux.w; let fine = fe_fine(s.pixel); let q = s.uv.y * P.barbs; let barb = floor(q); let wild = lm_rand(u32(barb + 512.0) * 3u + u32(select(0.0, 1.0, fx > 0.0)) + u.id * 977u, 3u) - 0.5; let loose = fe_loose(ax, t);
  let state = lm_state(u.id, 2u, LM_STATE); let across = normalize(cross(s.nor, s.tan) + 1e-6);
  // relief: every barb a small rounded ridge, each at its own angle
  let vane = 1.0 - stem; s.nor = normalize(s.nor + across * (sin(q * TAU) * 0.42 * P.barbRelief + wild * 0.30 * P.barbRelief) * fine * vane + across * (s.aux.z - 0.5) * 0.10);
  let hue = fe_hue(u, u.seed); var c = mix(colorsAt(clamp(hue + P.run * (t - 0.6), 0.0, 1.0)), u.color.rgb, u.color.a); c *= 0.82 + 0.32 * u.rnd.z;
  // structural colour: which hue comes back depends on how the vane faces us
  let facing = lm_sat(dot(s.nor, s.view)); let shine = shimmerAt(lm_sat((1.0 - facing) * 1.25 + (u.seed - 0.5) * 0.22 + wild * 0.12 * fine + (t - 0.7) * 0.2)); let blaze = mix(1.0, 0.04 + 1.15 * pow(lm_sat(dot(s.nor, normalize(s.view + F.keyDir.xyz * 0.45))), 5.0), P.flash);
  var struct_ = P.iridescence * vane; let jag = wild * 0.07 * max(fine, 0.4) + (s.aux.z - 0.5) * 0.05;
  // markings follow the barbs, so their borders are ragged like real ones
  var m = 0.0; var ink = P.markColor;
  if (P.mark > 5.5) { m = smoothstep(0.10, 0.0, abs(fx) - P.markSize * 0.6 * smoothstep(0.15, 0.6, t) * (1.05 - t) + jag); }
  else if (P.mark > 4.5) { let g = vec2f(abs(fx) - 0.46, (fract(t * P.markCount) - 0.5) / P.markCount * P.length / (P.width * 0.5)); m = 1.0 - smoothstep(0.75, 1.0, length(g) / (0.12 + 0.24 * P.markSize) + jag); }
  else if (P.mark > 3.5) {
    let e = vec2f(fx, (t - 0.76) * P.length / (P.width * 0.5)) / (0.55 + 0.9 * P.markSize); let d = length(e * vec2f(1.0, 0.82)) + jag; let heart = length((e - vec2f(0.0, 0.10)) * vec2f(1.0, 1.15) + vec2f(0.0, -0.22 * abs(e.x))) + jag * 0.5;
    ink = mix(eyePick(3u), eyePick(4u), smoothstep(0.86, 0.90, d)); ink = mix(eyePick(2u), ink, smoothstep(0.60, 0.64, d)); ink = mix(eyePick(1u), ink, smoothstep(0.42, 0.46, d)); ink = mix(eyePick(0u), ink, smoothstep(0.23, 0.27, heart)); m = 1.0 - smoothstep(0.98, 1.03, d); struct_ *= mix(1.0, 0.12, m);
  } else if (P.mark > 2.5) { m = smoothstep(1.0 - P.markSize * 0.6, 1.04 - P.markSize * 0.6, max(ax, (t - 0.62) * 2.7) + jag) * smoothstep(0.15, 0.3, t); }
  else if (P.mark > 1.5) { m = smoothstep(-0.12, 0.12, sin((t + 0.10 * fx * fx + jag * 0.35) * P.markCount * TAU) - 1.0 + P.markSize * 1.7) * smoothstep(0.1, 0.25, t); }
  else if (P.mark > 0.5) { m = smoothstep(0.0, 0.05, t - 0.98 + P.markSize * 0.5 + jag - 0.07 * fx * fx); }
  m *= P.markAmount * vane; c = mix(c, ink * (0.85 + 0.3 * u.rnd.z), m); if (P.mark < 3.5 || P.mark > 4.5) { struct_ *= 1.0 - 0.7 * m; }
  c = mix(c, shine * mix(1.0, blaze, 1.0), struct_ * smoothstep(0.12, 0.35, t));
  c = mix(P.downColor, c, smoothstep(0.10, 0.36, t)); c *= 1.0 + wild * 0.34 * fine * vane; c = mix(c, c * 1.22 + 0.01, smoothstep(0.78, 1.0, ax) * 0.6);
  let quill = mix(P.downColor * 0.5, mix(P.shaftColor, c, 0.45 + 0.3 * t), smoothstep(0.02, 0.30, t)); c = mix(c, quill, stem); let sheath = (1.0 - smoothstep(0.35, 0.95, u.phase)) * 0.7; c = mix(c, P.shaftColor * vec3f(0.8, 0.72, 0.7), sheath); // young feathers come rolled up in a pale sheath

  let deep = mix(1.0, 0.10 + 0.90 * smoothstep(0.16, 0.68, t + 0.10 * state.x), P.depth); s.color = c * mix(1.0, 0.35 + 0.65 * deep, P.depth); s.cavity = deep * select(0.62, 1.0, s.front > 0.0) * (1.0 - 0.35 * fine * vane * P.barbRelief * smoothstep(0.35, 1.0, abs(fract(q) - 0.5) * 2.0));
  s.metal = struct_ * 0.4 * smoothstep(0.2, 0.4, t); s.roughness = P.roughness * mix(1.0, 0.7, stem); s.coat = P.gloss * (1.0 - loose); s.coatRoughness = 0.22; s.aniso = -0.45 * vane; s.specular = 0.35 + 0.65 * struct_;
  s.sheen = c * loose * 0.4; s.translucency = lm_vivid(c, 1.2) * P.thin * vane * (0.4 + 0.6 * smoothstep(0.2, 0.9, t)); s.scatter = 0.55;
  let up = lm_rotate(u.quat, vec3f(0.0, 0.0, 1.0)); s.nor = normalize(mix(s.nor, up * s.front, 0.35 * smoothstep(0.02, 0.09, s.pixel)));
  let hot = (state.y + state.x * 0.12) * P.glowAmount; // light wells up from under the feather and catches its rim; the face itself only glows in its own colour, so excited feathers never turn hazy
  s.emissive = hot * (P.glow * (1.1 * exp(-t * 5.0) + 0.22 * smoothstep(0.8, 1.0, ax)) * mix(vec3f(1.0), c * 1.6, 0.4) + c * 0.55);
}`,
      },
    },
    {
      name: 'skin', // short down under the coat, in the colour of the feathers above it: a gap must never read as a hole
      kind: 'surface',
      shadow: false,
      cull: 'back',
      wgsl: {
        vertex: 'fn vertex(v: ptr<function, Vertex>, u: UnitInfo) { v.pos -= v.nor * O.info2.y * 0.10; }',
        coverage: 'fn coverage(s: ptr<function, Surface>, u: UnitInfo) -> f32 { return 1.0 - step(0.04 + 0.2 * lm_noiseTex(s.local * 1.1).x, u.free); }',
        surface: 'fn surface(s: ptr<function, Surface>, u: UnitInfo) { let c = colorsAt(clamp(fe_hue(u, 0.5), 0.0, 1.0)); let n = lm_noiseTex(s.local * 5.0); let own = mix(mix(P.downColor, c * c, 0.75), u.color.rgb, u.color.a); s.color = own * (0.45 + 0.5 * n.z); s.roughness = 0.9; s.specular = 0.2; s.sheen = s.color * 0.4; s.cavity = mix(0.9, 0.55, P.depth); s.emissive = P.glow * u.heat * P.glowAmount * 0.25 * n.x; }',
      },
    },
  ],
};
