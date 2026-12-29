// Fields: what moves matter. Each one is a schema plus a WGSL function that adds to the unit's targets.
// They only add and multiply, so any set works in any order; those that carry the ground itself (spin) run first.
import { check, defaults } from '../core/params.js';
import { quat, v3 } from '../core/math.js';

const num = (value, min, max, label, help = '', step = 0.01, group = '') => ({ type: 'number', min, max, step, default: value, label, help, group });
const vec = (value, label, help = '') => ({ type: 'vec3', default: value, label, help });
const flag = (value, label, help = '') => ({ type: 'bool', default: value, label, help });
const pick = (options, value, label, help = '') => ({ type: 'select', options, default: value, label, help });
const hidden = (type, value, length) => ({ type, default: value, hidden: true, ...(length ? { length } : {}) });

/** Distance from `origin` along the form, 0 at the nearest matter and 1 at the farthest, so a front starts and ends without waiting. Shared by grow and disperse. */
const FRONT = /* wgsl */`
fn lm_front(s: ptr<function, Sim>, origin: vec3f, reach: vec2f, rough: f32, scale: f32) -> f32 {
  return (distance((*s).home, origin) - reach.x) / max(reach.y - reach.x, 1e-4) + rough * (0.6 * lm_noise((*s).home * scale + 3.7) + 0.4 * ((*s).seed - 0.5));
}
/** How far the front has come. It runs ahead at first, where there is little matter, so that equal steps of progress wake about equal amounts. */
fn lm_reached(progress: f32, soft: f32, rough: f32) -> f32 { return pow(progress, 0.68) * (1.0 + soft + rough * 0.95) - rough * 0.05 - 0.001; }
`;

/** [nearest, farthest] matter from the origin. Kept per object, because one field may serve several. With `shared` it is measured over all objects the front runs through. */
const reachOf = (field, object) => {
  const o = field.values.origin, key = o.join(), kin = field.values.shared ? object.stage.objects.filter((x) => x === object || (x.formNow && x.fieldList?.some((f) => f === field || (f.id && f.id === field.id)))) : [object];
  const kept = (object._spans ||= new Map()), old = kept.get(field.serial), forms = kin.flatMap((x) => [x.formNow, x.formNext]);
  if (old && old.key === key && old.forms.length === forms.length && old.forms.every((f, i) => f === forms[i])) return old.span;
  const spans = kin.map((x) => x.reach(o)), span = [Math.min(...spans.map((x) => x[0])), Math.max(...spans.map((x) => x[1]))];
  kept.set(field.serial, { key, forms, span });
  return span;
};

/** Rings that run outward from places in time; used by pulse and touch. Kept on the CPU, so they are exact and can be triggered. */
const RINGS = 8;

/** Time multiplied by a speed would jump whenever the speed changes, so such fields keep a clock of their own. */
const runClock = (f, time) => {
  if (f._clockAt === time) return; // shared by several objects
  f.values._clock = (f.values._clock || 0) + (f._clockAt === undefined ? time : time - f._clockAt) * f.values.speed;
  f._clockAt = time;
};

export const FIELD_TYPES = {
  grow: {
    label: 'Grow', description: 'A front that wakes matter as it passes. Use the same field on two materials, once inverted, and one turns into the other.',
    schema: {
      progress: num(1, 0, 1, 'Progress', '0: nothing has grown. 1: all of it has.', 0.001),
      origin: vec([0, -1, 0], 'Starts at', 'Where growth begins, in object units.'),
      soft: num(0.16, 0.01, 1, 'Front width', 'How long matter takes to grow once the front reaches it.'),
      rough: num(0.2, 0, 1, 'Ragged edge', 'How uneven the front is.'),
      scale: num(2.2, 0.2, 10, 'Ragged scale', 'Size of the bays and tongues in the front.'),
      glow: num(0.55, 0, 2, 'Front glow', 'Energy of matter that is just waking up.'),
      stand: num(0.5, 0, 1.5, 'Stand up', 'Young units stand off the surface and lie down as they mature.'),
      invert: flag(false, 'Inverted', 'Matter leaves where the front has passed.'),
      shared: flag(false, 'One front for all', 'Objects with the same front count as one body: a head waits until the front has come up the neck.'),
      _near: hidden('number', 0), _reach: hidden('number', 1),
    },
    runtime: (f, object) => { [f.values._near, f.values._reach] = reachOf(f, object); },
    wgsl: FRONT + /* wgsl */`
fn field_grow(s: ptr<function, Sim>, f: F_grow) {
  let d = lm_front(s, f.origin, vec2f(f._near, f._reach), f.rough, f.scale); let front = lm_reached(f.progress, f.soft, f.rough);
  let x = (front - d) / f.soft - (*s).rnd.z * 0.35; let k = lm_smooth5(0.0, 0.65, x); let bump = 4.0 * k * (1.0 - k);
  (*s).phase *= select(k, 1.0 - k, f.invert > 0.5); (*s).heat += f.glow * bump; (*s).bend += (*s).nor * f.stand * bump;
}`,
  },

  breathe: {
    label: 'Breathe', description: 'A slow swell that travels through the form.',
    schema: {
      amount: num(0.035, 0, 0.4, 'Amount', 'How far the surface rises, in object units.', 0.001),
      speed: num(0.22, 0, 3, 'Speed', 'Breaths per second.'),
      lift: num(0.22, 0, 1.5, 'Lift', 'How much units open as the breath passes.'),
      wave: num(1.2, 0, 8, 'Wave', 'How strongly the breath travels instead of moving everything at once.'),
      along: vec([0.2, 1, 0.1], 'Travels along', 'Direction of the breath.'),
      _clock: hidden('number', 0),
    },
    runtime: (f, object, time) => runClock(f, time),
    wgsl: /* wgsl */`
fn field_breathe(s: ptr<function, Sim>, f: F_breathe) {
  let p = f._clock * TAU - dot((*s).rest, f.along) * f.wave * 1.6 + 1.7 * lm_noise((*s).home * 1.1 + vec3f(0.0, f._clock * 0.3, 0.0));
  let a = 0.5 + 0.5 * sin(p); let rise = a * a * (3.0 - 2.0 * a);
  (*s).offset += (*s).nor * lm_lift(s, f.amount * lm_scale * (rise - 0.35)); (*s).bend += (*s).nor * f.lift * rise * (0.7 + 0.6 * (*s).rnd.x); (*s).scale *= 1.0 + 0.05 * rise * lm_sat(f.lift * 2.0);
}`,
  },

  pulse: {
    label: 'Pulse', description: 'Rings that run over the form, on a beat or whenever you call trigger().',
    schema: {
      origin: vec([0, 0, 1], 'Starts at', 'Where rings begin, in object units.'),
      period: num(1.6, 0, 10, 'Every', 'Seconds between rings. 0: only when triggered.'),
      speed: num(1.5, 0.1, 8, 'Speed', 'Object units per second.'),
      width: num(0.24, 0.03, 1.5, 'Width', 'Width of the ring.'),
      strength: num(0.09, 0, 0.6, 'Height', 'How far the ring lifts matter.', 0.001),
      lift: num(0.9, 0, 2, 'Lift', 'How far units open as the ring passes.'),
      glow: num(0.6, 0, 2, 'Glow', 'Energy the ring carries.'),
      fade: num(0.55, 0, 3, 'Fades', 'How quickly rings die out.'),
      _rings: hidden('vec4s', null, RINGS * 2),
    },
    runtime: (f, object, time) => {
      const v = f.values, list = [], out = v._rings || (v._rings = new Float32Array(RINGS * 8));
      const life = 4 / Math.max(0.3, v.speed) + 1;
      if (v.period > 0.01) for (let k = Math.floor(time / v.period); k >= 0 && time - k * v.period < life && list.length < RINGS; k--) list.push([v.origin, time - k * v.period, 1]);
      f._fired = (f._fired || []).filter((r) => time - r.at < life);
      for (const r of f._fired) if (r.at <= time) list.unshift([r.origin || v.origin, time - r.at, r.strength]);
      out.fill(0);
      list.slice(0, RINGS).forEach(([p, age, power], i) => out.set([...p, age, power, 0, 0, 0], i * 8));
    },
    wgsl: /* wgsl */`
fn field_pulse(s: ptr<function, Sim>, f: F_pulse) {
  var g = 0.0; var away = vec3f(0.0);
  for (var i = 0u; i < ${RINGS}u; i++) {
    let r = f._rings[i * 2u]; let power = f._rings[i * 2u + 1u].x; if (power <= 0.0) { continue; }
    let v = (*s).home - r.xyz; let d = length(v); let x = (d - r.w * f.speed) / f.width;
    let ring = exp(-x * x) * power * exp(-r.w * f.fade) * lm_sat(r.w * 6.0); g += ring; away += v / max(d, 1e-3) * ring;
  }
  let w = lm_turn(away); let side = w - (*s).nor * dot(w, (*s).nor);
  (*s).offset += (*s).nor * lm_lift(s, g * f.strength * lm_scale); (*s).bend += ((*s).nor * 0.9 + side * 0.5) * g * f.lift; (*s).heat += g * f.glow;
}`,
  },

  wind: {
    label: 'Wind', description: 'Gusts that wander over the form. Units lean with it; loose units are carried.',
    schema: {
      direction: vec([1, 0.15, 0.35], 'Blows towards', ''),
      strength: num(0.5, 0, 3, 'Strength', ''),
      gust: num(0.8, 0, 2, 'Gusts', 'Difference between calm and gust.'),
      scale: num(0.8, 0.1, 5, 'Gust size', 'Higher: smaller gusts.'),
      speed: num(0.9, 0, 5, 'Speed', 'How fast gusts travel.'),
      turbulence: num(0.35, 0, 2, 'Turbulence', 'How much single units flutter.'),
      _clock: hidden('number', 0),
    },
    runtime: (f, object, time) => runClock(f, time),
    wgsl: /* wgsl */`
fn field_wind(s: ptr<function, Sim>, f: F_wind) {
  let dir = normalize(f.direction + vec3f(1e-5)); let q = (*s).base / lm_scale * f.scale - dir * f._clock;
  let g = lm_sat(0.5 + 0.9 * lm_noise(q) + 0.35 * lm_noise(q * 2.3 + 7.1)); let gust = mix(0.55, g * g * 1.7, lm_sat(f.gust)) * (1.0 + 0.6 * max(f.gust - 1.0, 0.0));
  let flutter = f.turbulence * (lm_noise3(q * 3.1 + vec3f((*s).time * 1.9, 0.0, (*s).seed * 3.0)) * 0.7 + 0.25 * sin((*s).time * (7.0 + 6.0 * (*s).rnd.y) + (*s).rnd.z * TAU) * (*s).nor);
  let lee = 0.7 - 0.3 * dot((*s).nor, dir); let blow = (dir + flutter) * f.strength * gust * lee;
  (*s).bend += blow * 1.15; (*s).offset += blow * 0.012 * lm_scale; (*s).force += blow * 5.0 * lm_scale * (*s).free;
}`,
  },

  touch: {
    label: 'Touch', description: 'The pointer or finger: matter parts, leans away, ripples, and closes behind it.',
    schema: {
      radius: num(0.42, 0.05, 2, 'Reach', 'Size of the touch in object units.'),
      push: num(0.55, 0, 2, 'Part', 'How far matter moves aside.'),
      lean: num(1.0, 0, 3, 'Lean', 'How far units lean away.'),
      ripple: num(0.075, 0, 0.4, 'Ripples', 'Height of the rings a touch sends out.', 0.001),
      drag: num(0.45, 0, 2, 'Follow', 'How much moving the pointer combs units along.'),
      glow: num(0.4, 0, 2, 'Glow', 'Energy under the pointer.'),
      auto: flag(true, 'Listens to the pointer', 'Off: only at(...) moves it.'),
      _at: hidden('vec3', [0, 0, 0]), _radius: hidden('number', 0), _vel: hidden('vec3', [0, 0, 0]), _press: hidden('number', 0),
      _rings: hidden('vec4s', null, RINGS * 2),
    },
    runtime: (f, object, time, dt) => runTouch(f, object, time, dt),
    wgsl: /* wgsl */`
fn field_touch(s: ptr<function, Sim>, f: F_touch) {
  if (f._radius > 0.0) {
    // two circles: near the finger matter makes room, in a much wider one it only leans and opens, like grass round a stone
    let v = (*s).base - f._at; let d = length(v); let R = f._radius; let near = lm_sat(1.0 - d / R); let wide = lm_pow2(lm_sat(1.0 - lm_pow2(d / (R * 1.9))));
    if (wide > 0.0) {
      let k = near * near * (3.0 - 2.0 * near); let flat = v - (*s).nor * dot(v, (*s).nor); let side = flat / max(length(flat), R * 0.12); let comb = f._vel - (*s).nor * dot(f._vel, (*s).nor);
      let thick = (*s).girth / ((*s).girth + 0.35 * R); // a limb is touched from all sides at once: it gives way less, or it would be torn in two
      let room = near * lm_sat(d / R * 3.0) * thick; let rim = exp(-lm_pow2((d / R - 1.0) / 0.38));
      (*s).offset += side * abs(lm_lift(s, -room * R * f.push * 0.30)) + (*s).nor * lm_lift(s, R * f.push * (0.10 * rim - k * (0.24 + 0.34 * f._press))) * mix(1.0, thick, k);
      (*s).bend += side * wide * f.lean * (0.85 + 0.5 * f._press) + comb * wide * f.drag; (*s).heat += (wide * 0.35 + k * 0.65) * f.glow * (0.7 + 0.8 * f._press);
    }
  }
  var g = 0.0; var away = vec3f(0.0);
  for (var i = 0u; i < ${RINGS}u; i++) {
    let r = f._rings[i * 2u]; let power = f._rings[i * 2u + 1u].x; let age = f._rings[i * 2u + 1u].y; if (power <= 0.0) { continue; }
    let v = (*s).base - r.xyz; let d = length(v); let R = f.radius * lm_scale; let x = (d - age * r.w) / (R * 0.42);
    let ring = (1.0 - 1.2 * x * x) * exp(-x * x) * power * exp(-age * 1.9) / (1.0 + 0.7 * d / R) * lm_sat(age * 9.0); g += ring; away += v / max(d, 1e-4) * ring;
  }
  let side = away - (*s).nor * dot(away, (*s).nor); (*s).offset += (*s).nor * lm_lift(s, g * f.ripple * lm_scale); (*s).bend += (side * 0.55 + (*s).nor * 0.6 * abs(g)) * lm_sat(f.ripple * 12.0); (*s).heat += max(g, 0.0) * f.glow * 0.5;
}`,
  },

  disperse: {
    label: 'Disperse', description: 'Matter lets go along a front, drifts as a cloud, and finds its way home when progress returns to 0.',
    schema: {
      progress: num(0, 0, 1, 'Progress', '0: whole. 1: all of it has let go.', 0.001),
      origin: vec([-1, 1, 0], 'Starts at', 'Where matter lets go first.'),
      direction: vec([0.8, 0.55, 0.2], 'Drifts towards', ''),
      speed: num(0.7, 0, 4, 'Drift', 'How fast the cloud leaves.'),
      turbulence: num(0.9, 0, 4, 'Swirl', 'Strength of the eddies in the cloud.'),
      scale: num(1.1, 0.2, 6, 'Eddy size', 'Higher: smaller eddies.'),
      soft: num(0.3, 0.02, 1, 'Front width', ''),
      rough: num(0.22, 0, 1, 'Ragged edge', ''),
      tether: num(0.35, 0, 3, 'Holds together', 'How far matter may leave: 0 is forever.'),
      shrink: num(0.25, 0, 1, 'Shrinks', 'Loose units become smaller by this share.'),
      glow: num(0.4, 0, 2, 'Glow', 'Energy of matter as it lets go.'),
      _near: hidden('number', 0), _reach: hidden('number', 1),
      _clock: hidden('number', 0),
    },
    runtime: (f, object, time) => { runClock(f, time); [f.values._near, f.values._reach] = reachOf(f, object); },
    wgsl: FRONT + /* wgsl */`
fn field_disperse(s: ptr<function, Sim>, f: F_disperse) {
  if (f.progress <= 0.0) { return; }
  let d = lm_front(s, f.origin, vec2f(f._near, f._reach), f.rough, 2.4); let front = lm_reached(f.progress, f.soft, f.rough); let k = lm_smooth5(0.0, 1.0, (front - d) / f.soft); if (k <= 0.0) { return; }
  let L = lm_scale; let q = (*s).pos / L; let flow = lm_curl(q * f.scale + vec3f(0.0, -(*s).time * 0.16, (*s).seed * 0.35));
  (*s).free = max((*s).free, k); let home = (*s).base - (*s).pos;
  (*s).force += k * L * (normalize(f.direction + vec3f(1e-5)) * f.speed * (0.6 + 1.1 * (*s).rnd.x) * 1.7 + flow * f.turbulence * 1.5) + k * home * f.tether * 0.8;
  (*s).scale *= 1.0 - f.shrink * k; (*s).heat += f.glow * 4.0 * k * (1.0 - k);
}`,
  },

  gather: {
    label: 'Gather', description: 'Draws matter off the form into a turning swarm around a point.',
    schema: {
      progress: num(0, 0, 1, 'Progress', '0: on the form. 1: all of it circles the point.', 0.001),
      at: vec([0, 0, 0], 'Around', 'Centre of the swarm, in object units.'),
      radius: num(0.7, 0.02, 4, 'Radius', 'Size of the swarm.'),
      thickness: num(0.35, 0, 1, 'Depth', '0: a shell. 1: a full ball.'),
      swirl: num(0.35, -3, 3, 'Turns', 'Turns per second.'),
      flat: num(0.25, 0, 1, 'Flatness', '0: a ball. 1: a disc.'),
      stagger: num(0.5, 0, 1, 'One by one', 'How far apart units leave.'),
    },
    wgsl: /* wgsl */`
fn field_gather(s: ptr<function, Sim>, f: F_gather) {
  if (f.progress <= 0.0) { return; }
  let wait = f.stagger * (0.55 * (*s).seed + 0.45 * lm_sat(0.5 - 0.5 * (*s).rest.y)); let k = lm_smooth5(0.0, 1.0, f.progress * (1.0 + f.stagger) - wait); if (k <= 0.0) { return; }
  let h = (*s).rnd.x * 2.0 - 1.0; let r = f.radius * mix(1.0, pow((*s).rnd.z, 0.4), f.thickness); let turn = (*s).rnd.y * TAU + (*s).time * f.swirl * TAU * (0.65 + 0.7 * (*s).rnd.w) * pow(max(r, 0.05) / max(f.radius, 0.05), -0.5) - (1.0 - k) * 2.6;
  let q = vec3f(cos(turn) * sqrt(1.0 - h * h), h * (1.0 - 0.9 * f.flat), sin(turn) * sqrt(1.0 - h * h)) * r; let goal = lm_place(f.at + q);
  (*s).offset += (goal - (*s).base) * k; let out = lm_turn(normalize(q)); let ahead = lm_turn(vec3f(-sin(turn), 0.12 * h, cos(turn)) * sign(f.swirl + 1e-4));
  (*s).nor = normalize(mix((*s).nor, out, k) + 1e-5); (*s).tan = normalize(mix((*s).tan, -ahead, k) + 1e-5); (*s).loose = max((*s).loose, k * 0.65); (*s).away = max((*s).away, smoothstep(0.01, 0.30, k));
}`,
  },

  spin: {
    label: 'Spin', description: 'Turns the form, or twists it so that every height turns by its own amount.', first: true,
    schema: {
      axis: vec([0, 1, 0], 'Around', ''),
      speed: num(0.08, -2, 2, 'Speed', 'Turns per second.', 0.001),
      twist: num(0, -2, 2, 'Twist', 'Extra turns from one end of the axis to the other.'),
      sway: num(0, 0, 2, 'Sway', 'Lets the twist swing back and forth.'),
      _clock: hidden('number', 0), _middle: hidden('number', 0), _length: hidden('number', 1),
    },
    // the turn itself moves the whole object, so that everything on it turns exactly; the twist is one formula that units, surfaces and volumes share
    runtime: (f, object, time) => {
      runClock(f, time);
      [f.values._middle, f.values._length] = object.twistBy(v3.norm(v3.add(f.values.axis, [1e-6, 1e-6, 1e-6])), f.values.twist, f.values.sway, time);
      object.turnBy(quat.axis(v3.norm(v3.add(f.values.axis, [0, 1e-9, 0])), f.values._clock * Math.PI * 2));
    },
    wgsl: /* wgsl */`
fn field_spin(s: ptr<function, Sim>, f: F_spin) {
  if (f.twist == 0.0) { return; } let a = vec4f(normalize(f.axis + vec3f(1e-6)), PI * f.twist); let b = vec4f(f._middle, f._length, lm_sat(f.sway), (*s).time);
  let arm = (*s).base - lm_place(vec3f(0.0)); let p = vec3f(dot(arm, U.matrix[0].xyz), dot(arm, U.matrix[1].xyz), dot(arm, U.matrix[2].xyz)) / vec3f(dot(U.matrix[0], U.matrix[0]), dot(U.matrix[1], U.matrix[1]), dot(U.matrix[2], U.matrix[2]));
  let t = lm_twistAt(p, a, b); (*s).base = lm_place(lm_spin(p, a.xyz, t.x)); (*s).nor = lm_turn(lm_spin(lm_twistNormal(p, lm_unrotate(U.quat, (*s).nor), a, t.y), a.xyz, t.x)); (*s).tan = lm_turn(lm_spin(lm_unrotate(U.quat, (*s).tan), a.xyz, t.x));
}`,
  },

  data: {
    label: 'Data', description: 'Your numbers, spread over the form: they raise, colour, resize, open or light matter. Call field.data([...]) at any time.',
    schema: {
      to: pick(['height', 'size', 'color', 'glow', 'open', 'grow'], 'height', 'Drives', 'What the numbers change. grow: 0 nothing stands there, 1 it is fully grown.'),
      amount: num(0.4, -3, 3, 'Amount', ''),
      by: pick(['uv', 'around', 'along', 'unit'], 'uv', 'Laid out', 'uv: a grid over the surface. around: round the Y axis. along: bottom to top. unit: one number per unit.'),
      columns: num(0, 0, 4096, 'Columns', 'Grid width; 0 means one row.', 1),
      smooth: flag(true, 'Smooth', 'Blend between neighbouring values.'),
      _offset: hidden('number', 0), _count: hidden('number', 0),
    },
    data: true,
    wgsl: /* wgsl */`
fn lm_dataAt(f: F_data, x: i32, y: i32, w: i32, h: i32, wrap: bool) -> f32 { let i = select(clamp(x, 0, w - 1), ((x % w) + w) % w, wrap); return lm_data[u32(f._offset) + u32(clamp(y, 0, h - 1) * w + i)]; }
fn field_data(s: ptr<function, Sim>, f: F_data) {
  let n = i32(f._count); if (n < 1) { return; }
  let w = select(n, i32(f.columns), f.columns > 0.5); let h = max(n / w, 1); var p = (*s).uv; let mode = i32(f.by);
  if (mode == 1) { p = vec2f(atan2((*s).home.x, (*s).home.z) / TAU + 0.5, 0.5 - 0.5 * (*s).rest.y); } else if (mode == 2) { p = vec2f(0.5 + 0.5 * (*s).rest.y, 0.5); }
  var v: f32; if (mode == 3) { v = lm_data[u32(f._offset) + (*s).id % u32(n)]; } else {
    let q = vec2f(p.x * f32(w), p.y * f32(h)) - 0.5; let i = vec2i(floor(q)); var t = q - floor(q); t = select(step(vec2f(0.5), t), t * t * (3.0 - 2.0 * t), f.smooth_ > 0.5); let r = mode == 1;
    v = mix(mix(lm_dataAt(f, i.x, i.y, w, h, r), lm_dataAt(f, i.x + 1, i.y, w, h, r), t.x), mix(lm_dataAt(f, i.x, i.y + 1, w, h, r), lm_dataAt(f, i.x + 1, i.y + 1, w, h, r), t.x), t.y);
  }
  let x = v * f.amount; switch i32(f.to) {
    case 0: { (*s).offset += (*s).nor * lm_lift(s, x * lm_scale); } case 1: { (*s).scale *= max(1.0 + x, 0.0); } case 2: { (*s).tint += x; } case 3: { (*s).heat += x; } case 4: { (*s).bend += (*s).nor * x; } default: { let k = lm_sat(x); (*s).phase *= k; (*s).heat += 2.4 * k * (1.0 - k); }
  }
}`,
  },

  morph: {
    label: 'Morph', description: 'How matter travels when the form changes. Give it { to: form } to scrub progress yourself; object.morph() drives it for you.', first: true, single: true,
    schema: {
      progress: num(0, 0, 1, 'Progress', '0: this form. 1: the next one.', 0.001),
      stagger: num(0.45, 0, 1, 'One by one', 'How far apart units leave.'),
      arc: num(0.35, -2, 2, 'Arc', 'How far paths bow outwards.'),
      swirl: num(0.12, -1, 1, 'Swirl', 'Turns made on the way.'),
      glow: num(0.3, 0, 2, 'Glow', 'Energy of matter on its way.'),
    },
    wgsl: '',
  },
};

/** The pointer as matter feels it: smoothed on its way, so that it always glides, with rings left behind as it moves. */
function runTouch(f, object, time, dt) {
  const v = f.values, stage = object.stage, L = object.worldScale(), out = v._rings || (v._rings = new Float32Array(RINGS * 8));
  const T = f._touch || (f._touch = { at: null, vel: [0, 0, 0], on: 0, press: 0, rings: [], last: null });
  const p = f._point !== undefined ? f._point : v.auto ? stage.pointer : null, there = p && p.active && p.position;
  if (there) {
    if (!T.at || T.on < 0.02) {
      T.at = [...p.position];
      T.vel = [0, 0, 0];
      T.last = [...p.position];
    }
    // critically damped follow: the hand leads, matter answers a moment later
    const w = 26, a = v3.sub(v3.mul(v3.sub(p.position, T.at), w * w), v3.mul(T.vel, 2 * w));
    T.vel = v3.add(T.vel, a, Math.min(dt, 1 / 60));
    T.at = v3.add(T.at, T.vel, Math.min(dt, 1 / 60));
    const pressed = p.pressed ? 1 : 0;
    if (pressed && !T.down) T.rings.push({ p: [...T.at], t: time, k: 1.5 });
    T.down = pressed;
    if (v3.len(v3.sub(T.at, T.last)) > v.radius * L * 0.5) {
      T.rings.push({ p: [...T.at], t: time, k: Math.min(0.8, 0.12 + v3.len(T.vel) / L * 0.16) });
      T.last = [...T.at];
    }
  } else T.vel = v3.mul(T.vel, Math.exp(-dt * 6));
  T.on += ((there ? 1 : 0) - T.on) * (1 - Math.exp(-dt * (there ? 14 : 5)));
  T.press += ((there && p.pressed ? 1 : 0) - T.press) * (1 - Math.exp(-dt * 12));
  T.rings = T.rings.filter((r) => time - r.t < 3 && time >= r.t).slice(-RINGS);
  v._at = T.at || [0, 0, 0];
  v._radius = T.at && T.on > 0.01 ? v.radius * L * T.on : 0;
  const speed = v3.len(T.vel) / L, k = Math.min(1, 1.2 / Math.max(speed, 1e-3)) / L; // combing saturates: fast hands do not tear matter off
  v._vel = v3.mul(T.vel, k * T.on);
  v._press = T.press;
  out.fill(0);
  T.rings.forEach((r, i) => out.set([...r.p, 1.25 * L, r.k, time - r.t, 0, 0], i * 8));
}

let serial = 0;

/** A live field. Its parameters are properties: field.progress = 0.4. The same field may be given to several objects and then moves them together. */
export class Field {
  constructor(type, options = {}) {
    const def = type === 'custom' ? customType(options) : FIELD_TYPES[type];
    if (!def) throw new Error(`living-materials: unknown field "${type}". One of ${Object.keys(FIELD_TYPES).join(', ')}, custom.`);
    Object.defineProperties(this, {
      type: { value: type, enumerable: true }, def: { value: def }, schema: { value: def.schema }, key: { value: def.key || type },
      values: { value: defaults(def.schema), writable: true }, _version: { value: 0, writable: true },
    });
    for (const k of ['_fired', '_touch', '_point', '_data', '_clockAt']) Object.defineProperty(this, k, { value: undefined, writable: true });
    this.name = options.name || type;
    /** Fields with the same id in saved scenes are one field. */
    Object.defineProperty(this, 'id', { value: options.id || null, writable: true });
    Object.defineProperty(this, 'serial', { value: ++serial });
    for (const k of Object.keys(def.schema)) if (k[0] !== '_' && !['set', 'type', 'name', 'values'].includes(k)) Object.defineProperty(this, k, { get: () => this.values[k], set: (x) => this.set({ [k]: x }), enumerable: true });
    if (type === 'data' || (type === 'custom' && options.values)) this.data(options.values || []);
    if (type === 'morph' && options.to) Object.defineProperty(this, 'to', { value: options.to });
    const { name, id, values, to, wgsl, params, ...rest } = options;
    this.set(rest);
    if (type === 'data' && to) this.set({ to });
    if (type === 'custom') this.options = { wgsl: options.wgsl, params: options.params || {} };
  }

  /** Change parameters now. Unknown names are an error, so typing mistakes show. */
  set(values) {
    for (const [k, x] of Object.entries(values)) this.values[k] = check(this.schema, k, x, `fields.${this.name}`);
    this._version++;
    return this;
  }

  /** data field, or custom field made with values: new numbers (array or Float32Array). Matter eases to them by itself. */
  data(values) {
    this._data = Float32Array.from(values);
    this._version++;
    return this;
  }

  /** pulse field: send a ring now, from an optional place in object units. */
  trigger({ origin = null, strength = 1, time = null } = {}) {
    (this._fired || (this._fired = [])).push({ origin, strength, at: time ?? this._now ?? 0 });
    return this;
  }

  /** touch field: hold a touch at a world position without a pointer; null lets go. */
  at(position, { pressed = false } = {}) {
    this._point = position ? { active: true, pressed, position } : null;
    return this;
  }

  /** grow field: the same front, seen from the other side. The two stay linked. */
  inverse() {
    if (!this.id) this.id = `${this.type}-${this.serial}`;
    const f = new Field(this.type, { name: this.name, id: this.id });
    f.values = new Proxy(this.values, { get: (t, k) => (k === 'invert' ? !t.invert : t[k]) });
    f._inverseOf = this;
    return f;
  }

  toJSON() {
    const out = { type: this.type };
    if (this.name !== this.type) out.name = this.name;
    if (this.id) out.id = this.id;
    for (const [k, s] of Object.entries(this.schema)) if (!s.hidden && JSON.stringify(this.values[k]) !== JSON.stringify(s.default)) out[k] = this.values[k];
    if (this.type === 'custom') Object.assign(out, this.options);
    if (this._data) out.values = Array.from(this._data);
    if (this.to && this.to.toJSON) out.to = this.to.toJSON();
    return out;
  }
}

/**
 * A field of your own: WGSL plus a schema. The code is the body of a function with `s` (the unit) and `f` (your parameters).
 * With `values` the code can read numbers of your own: lm_data[u32(f._offset) + i], i below u32(f._count). field.data(values) replaces them.
 */
function customType({ wgsl, params = {}, values = null }) {
  if (!wgsl) throw new Error('living-materials: fields.custom needs { wgsl }.');
  const schema = Object.fromEntries(Object.entries(params).map(([k, p]) => [k, p && typeof p === 'object' && !Array.isArray(p) ? p : { type: Array.isArray(p) ? 'vec3' : typeof p === 'boolean' ? 'bool' : typeof p === 'string' ? 'color' : 'number', default: p, min: 0, max: 1, step: 0.01, label: k }]));
  if (values) Object.assign(schema, { _offset: hidden('number', 0), _count: hidden('number', 0) });
  let h = 5381;
  for (const c of wgsl + JSON.stringify(params) + (values ? 'values' : '')) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  const key = `custom_${h.toString(36)}`, whole = /fn\s+field\s*\(/.test(wgsl);
  const code = whole ? wgsl.replace(/fn\s+field\s*\(/, `fn field_${key}(`).replace(/\bParams\b/g, `F_${key}`) : `fn field_${key}(s: ptr<function, Sim>, f: F_${key}) {\n${wgsl}\n}`;
  return { label: 'Custom', schema, wgsl: code, key };
}

export function toField(x) {
  if (x instanceof Field) return x;
  if (typeof x === 'string') return new Field(x);
  const { type, ...rest } = x;
  return new Field(type, rest);
}

/** One maker per field type: fields.grow({ progress: 0 }), fields.touch(), fields.custom({ wgsl, params }). */
export const fields = Object.fromEntries([...Object.keys(FIELD_TYPES), 'custom'].map((type) => [type, (options) => new Field(type, options)]));
