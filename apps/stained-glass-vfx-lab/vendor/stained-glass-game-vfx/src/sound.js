// The sound of the Rose Window fight, made in code: one stereo track exactly as long as the loop. Every sound
// belongs to something on screen (the golem's fists, the spikes, her glass, the sword, the cut, a window
// filling); there is no music bed under it, only the hall's long stone echo. Plain arrays and maths only, so the same file runs
// in the page (a worker renders it once at load) and under node (tools/sound.mjs writes it out and measures it).
import { W, B, PLACE, HALL, windowFill, roseFill, vt } from './stage.js';

export const SR = 44100;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

// ---- where a thing is heard from: the opening camera, looking down the nave
const CAM = [3.9, 3.3, 9.8], LOOK = [-1.3, 4.3, -6.0];
const FWD = (() => { const v = LOOK.map((c, i) => c - CAM[i]), l = Math.hypot(...v); return v.map((c) => c / l); })();
const RIGHT = (() => { const v = [-FWD[2], 0, FWD[0]], l = Math.hypot(...v); return v.map((c) => c / l); })();
function hear(p) {
  const v = [p[0] - CAM[0], p[1] - CAM[1], p[2] - CAM[2]];
  const d = Math.hypot(...v), xs = v[0] * RIGHT[0] + v[2] * RIGHT[2], zs = v[0] * FWD[0] + v[1] * FWD[1] + v[2] * FWD[2];
  return { pan: clamp(xs / (Math.max(zs, 1) * 0.56) * 0.75, -0.85, 0.85), near: clamp(10 / d, 0.4, 1.4) };
}

// ---- a filter whose pitch can move (state-variable; set() every few samples, run() every sample)
class Filter {
  constructor(fc = 1000, q = 0.707) { this.a = 0; this.b = 0; this.lp = 0; this.bp = 0; this.hp = 0; this.set(fc, q); }
  set(fc, q) {
    const g = Math.tan(Math.PI * clamp(fc, 12, SR * 0.45) / SR);
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x) {
    const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.bp = v1; this.lp = v2; this.hp = x - this.k * v1 - v2;
  }
}

const peak = (x) => { let m = 1e-9; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; };
const norm = (x, to = 1) => { const g = to / peak(x); for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
// layers: [samples, gain, seconds late]
function stack(...layers) {
  let n = 0;
  for (const [x, , late = 0] of layers) n = Math.max(n, x.length + Math.round(late * SR));
  const o = new Float32Array(n);
  for (const [x, g = 1, late = 0] of layers) { const k = Math.round(late * SR); for (let i = 0; i < x.length; i++) o[i + k] += x[i] * g; }
  return o;
}

// ---- the few kinds of sound everything here is built from
// a low knock whose pitch drops: fists, feet, the punch of the blast
function thud({ f0, f1, sweep = 0.04, decay = 0.2, len = decay * 6, drive = 0, attack = 0.002 }) {
  const n = Math.ceil(len * SR), x = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / sweep)) / SR;
    let v = Math.sin(ph) * Math.exp(-t / decay) * Math.min(1, t / attack);
    if (drive) v = Math.tanh(v * drive) / Math.tanh(drive);
    x[i] = v;
  }
  return x;
}
// a band of noise. f: Hz, or a function of 0..1 through the sound. shape(u): loudness through the sound;
// without it, a quick attack and a fading tail.
function noise(len, rnd, { type = 'bp', f = 1000, q = 1, attack = 0.003, decay = 0.05, shape = null, top = 0 }) {
  const n = Math.ceil(len * SR), x = new Float32Array(n), flt = new Filter(), cap = top ? new Filter(top, 0.7) : null;
  const moving = typeof f === 'function';
  if (!moving) flt.set(f, q);
  for (let i = 0; i < n; i++) {
    if (moving && (i & 15) === 0) flt.set(f(i / n), q);
    flt.run(rnd() * 2 - 1);
    const t = i / SR;
    let v = flt[type];
    if (cap) { cap.run(v); v = cap.lp; }                            // top: nothing above this, so a long rush carries no hiss
    x[i] = v * (shape ? shape(i / n) : Math.min(1, t / attack) * Math.exp(-t / decay));
  }
  return norm(x);
}
const bell = (u, sharp = 1) => Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 2 * sharp);
// one snap of a burning log, a spark, a grain of grit
function pop(rnd, f, dur, q) {
  const n = Math.ceil(dur * 6 * SR), x = new Float32Array(n), flt = new Filter(f, q), k = dur * SR;
  for (let i = 0; i < n; i++) { flt.run((rnd() * 2 - 1) * Math.exp(-i / k)); x[i] = flt.bp; }
  return norm(x);
}
// the low flap of a big flame: slow, gusty, never steady
function flame(len, rnd, { lp = 220, flutter = 9, drive = 2.4, top = 700, gusty = 1, base = 0.5, level = null }) {
  const n = Math.ceil(len * SR), x = new Float32Array(n);
  const body = new Filter(lp, 0.6), flut = new Filter(flutter, 0.6), gust = new Filter(1.3, 0.6), cap = new Filter(top, 0.7);
  const fk = Math.sqrt(SR / (2 * flutter)) * 1.1, gk = Math.sqrt(SR / 2.6) * 1.1, bk = Math.sqrt(SR / (2 * lp)) * 1.5;
  for (let i = 0; i < n; i++) {
    body.run(rnd() * 2 - 1); flut.run(rnd() * 2 - 1); gust.run(rnd() * 2 - 1);
    const e = clamp(base + (0.8 * flut.lp * fk + 0.5 * gust.lp * gk) * gusty, 0, 2.2);
    cap.run(Math.tanh(body.lp * bk * e * e * drive));
    x[i] = cap.lp * (level ? level(i / n) : 1);
  }
  return norm(x);
}
// a snap of electricity: bright noise chopped into a hard buzz, gone in a few hundredths of a second
function zap(len, rnd, { f = 3000, buzz = 110 }) {
  const n = Math.ceil(len * SR), x = new Float32Array(n), band = new Filter(f, 1.3), ph = rnd() * Math.PI;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    band.run(rnd() * 2 - 1);
    const chop = Math.pow(Math.abs(Math.sin(Math.PI * buzz * t + ph)), 6);
    x[i] = band.bp * (0.2 + 0.8 * chop) * Math.min(1, t / 0.0008) * Math.exp(-t / (len * 0.4));
  }
  return norm(x);
}
// struck metal or glass: a few partials that do not line up, each dying at its own rate. partials: [Hz, loudness, seconds]
function struck(len, partials, attack = 0.003) {
  const n = Math.ceil(len * SR), x = new Float32Array(n);
  for (const [f, g, d] of partials) for (let i = 0; i < n; i++) { const t = i / SR; x[i] += Math.sin(TAU * f * t) * g * Math.exp(-t / d) * Math.min(1, t / attack); }
  return norm(x);
}

// ---- the mixer: left, right, and what is sent to the court's stone to come back as echo
function mixer(seconds) {
  const n = Math.ceil(seconds * SR);
  const L = new Float32Array(n), R = new Float32Array(n), W = new Float32Array(n);
  const cues = [];
  // pan: -1 left .. 1 right; a number, or a function of 0..1 through the sound for something that moves
  const put = (t, x, { gain = 1, pan = 0, send = 0.15, name = null } = {}) => {
    if (name) cues.push([+t.toFixed(2), name]);
    const i0 = Math.round(t * SR), fixed = typeof pan === 'number';
    let gl = 0, gr = 0;
    if (fixed) { const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4; gl = Math.cos(a) * gain; gr = Math.sin(a) * gain; }
    for (let i = 0; i < x.length; i++) {
      const j = i0 + i;
      if (j < 0 || j >= n) continue;
      if (!fixed && (i & 31) === 0) { const a = (clamp(pan(i / x.length), -1, 1) + 1) * Math.PI / 4; gl = Math.cos(a) * gain; gr = Math.sin(a) * gain; }
      L[j] += x[i] * gl; R[j] += x[i] * gr; W[j] += x[i] * gain * send;
    }
  };
  // many small snaps between t0 and t1; rate(t) per second (never above `most`)
  const crackle = (name, t0, t1, rnd, { rate, most, gain = 0.1, fLo = 1500, fHi = 6000, pan = 0, spread = 0.2, send = 0.08, snap = 0.012 }) => {
    let t = t0, count = 0;
    for (;;) {
      t += -Math.log(1 - rnd()) / most;
      if (t >= t1) break;
      if (rnd() > rate(t) / most) continue;
      const a = Math.pow(rnd(), 2.6);                            // most are small, a few snap
      const x = pop(rnd, fLo * Math.pow(fHi / fLo, rnd()), 0.0015 + snap * rnd() * (0.3 + a), 1.5 + 4 * rnd());
      put(t, x, { gain: gain * (0.15 + 0.85 * a), pan: pan + (rnd() * 2 - 1) * spread, send });
      count++;
    }
    if (name) cues.push([+t0.toFixed(2), `${name} (${count} snaps to ${t1.toFixed(1)} s)`]);
  };
  return { n, L, R, W, cues, put, crackle };
}


// the hall answers: early slaps off the piers and the vault, then a long tail (about 2.6 s). Stone eats the top.
function hallEcho(m, wet = 1) {
  const { n, L, R, W } = m;
  const dull = new Filter(2200, 0.6), w = new Float32Array(n);
  for (let i = 0; i < n; i++) { dull.run(W[i]); w[i] = dull.lp; }
  const taps = [[0.031, 0.30, -0.5], [0.057, 0.26, 0.6], [0.083, 0.22, -0.2], [0.117, 0.18, 0.75], [0.151, 0.15, -0.7], [0.199, 0.11, 0.3]];
  for (const [d, g, pan] of taps) {
    const k = Math.round(d * SR), a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * g * wet, gr = Math.sin(a) * g * wet;
    for (let i = 0; i + k < n; i++) { L[i + k] += w[i] * gl; R[i + k] += w[i] * gr; }
  }
  const tailL = new Float32Array(n), tailR = new Float32Array(n);
  const combs = (out, ds) => {
    for (const d of ds) {
      const k = Math.round(d * SR), fb = Math.pow(10, -3 * d / 2.6), buf = new Float32Array(k);
      let p = 0, damp = 0;
      for (let i = 0; i < n; i++) { const y = buf[p]; damp += (y - damp) * 0.32; buf[p] = w[i] + damp * fb; p = (p + 1) % k; out[i] += y; }
    }
  };
  combs(tailL, [0.0503, 0.0561, 0.0617, 0.0679]);
  combs(tailR, [0.0521, 0.0577, 0.0641, 0.0697]);
  const smear = (x, d, g) => { const k = Math.round(d * SR), buf = new Float32Array(k); let p = 0; for (let i = 0; i < x.length; i++) { const b = buf[p], y = b - g * x[i]; buf[p] = x[i] + g * y; p = (p + 1) % k; x[i] = y; } return x; };
  smear(smear(tailL, 0.0071, 0.7), 0.0023, 0.7);
  smear(smear(tailR, 0.0067, 0.7), 0.0029, 0.7);
  const tg = 0.05 * wet, late = Math.round(0.06 * SR);
  for (let i = 0; i + late < n; i++) { L[i + late] += tailL[i] * tg; R[i + late] += tailR[i] * tg; }
}

// glass: a pinged piece of glass (partials that do not line up, the high ones dying first)
const glassPing = (f, len = 0.6) => struck(len, [[f, 1, 0.22], [f * 2.76, 0.42, 0.09], [f * 5.4, 0.2, 0.04], [f * 8.93, 0.08, 0.02]], 0.0015);
// a bell for the big moments: a low hum, the strike and a long shimmer
const bellTone = (f, len = 3) => struck(len, [[f * 0.5, 0.5, 1.6], [f, 1, 1.1], [f * 1.19, 0.3, 0.9], [f * 2.0, 0.5, 0.7], [f * 2.76, 0.32, 0.35], [f * 5.4, 0.14, 0.12]], 0.004);
// a rush of air whose pitch rises or falls
const whoosh = (rnd, len, f0, f1, q = 1.2) => noise(len, rnd, { f: (u) => f0 + (f1 - f0) * u, q, top: 5200, shape: (u) => bell(u, 1.1) });
// a low voice for the golem: noise through two moving formants, with a growl under it
function rumble(rnd, len, { f0 = 70, f1 = 55, form = [380, 620], level = (u) => bell(u, 0.8), growl = 18 }) {
  const n = Math.ceil(len * SR), x = new Float32Array(n), a = new Filter(form[0], 4), b = new Filter(form[1], 5);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, f = f0 + (f1 - f0) * u;
    ph += TAU * f / SR;
    const src = Math.sign(Math.sin(ph)) * 0.6 + (rnd() * 2 - 1) * 0.5;
    a.run(src); b.run(src);
    const g = 0.75 + 0.25 * Math.sin(TAU * growl * i / SR);
    x[i] = (a.bp + b.bp * 0.7) * g * level(u);
  }
  return norm(x);
}

const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);          // MIDI note to Hz
const PENTA = [62, 64, 66, 69, 71];                            // D major pentatonic: D E F# A B

// glass bursting: a bright crack of noise and a spray of little pings
function shatter(rnd, size = 1) {
  const parts = [[noise(0.12 * size, rnd, { f: 4200, q: 1.1, attack: 0.0004, decay: 0.018 * size }), 1]];
  const n = Math.round(6 + 6 * size);
  for (let i = 0; i < n; i++) parts.push([struck(0.25, [[2400 + 4200 * rnd(), 1, 0.03 + 0.06 * rnd()], [6000 + 3000 * rnd(), 0.4, 0.015]], 0.0006), 0.25 + 0.2 * rnd(), 0.004 + 0.12 * size * rnd()]);
  return norm(stack(...parts));
}
// stone knocked: a short low knock with a click on top
const knock = (rnd, f = 140) => norm(stack([thud({ f0: f, f1: f * 0.5, sweep: 0.015, decay: 0.05 }), 1], [noise(0.03, rnd, { f: 2600, q: 1.5, attack: 0.0004, decay: 0.006 }), 0.5]));
// a whirr whose pitch and flutter rise together: rate(u) blades a second, f(u) its band
function whirr(rnd, len, f, rate) {
  const n = Math.ceil(len * SR), x = new Float32Array(n), flt = new Filter(500, 2.5);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if ((i & 15) === 0) flt.set(f(u), 2.5);
    flt.run(rnd() * 2 - 1);
    ph += TAU * rate(u) / SR;
    x[i] = flt.bp * (0.45 + 0.55 * Math.pow(Math.abs(Math.sin(ph / 2)), 3)) * bell(u, 0.5);
  }
  return norm(x);
}
// a soft drone of two notes beating slowly against each other
function hum(len, f1, f2, level) {
  const n = Math.ceil(len * SR), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR, u = i / n; x[i] = (Math.sin(TAU * f1 * t) + 0.7 * Math.sin(TAU * (f2 + 0.6) * t) + 0.25 * Math.sin(TAU * f1 * 2.003 * t)) * level(u); }
  return norm(x);
}
// a rising whine (the prism gathering)
function whine(len, f0, f1) {
  const n = Math.ceil(len * SR), x = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) { const u = i / n, f = f0 * Math.pow(f1 / f0, u * u) * (1 + 0.012 * Math.sin(TAU * 7 * i / SR)); ph += TAU * f / SR; x[i] = (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * Math.pow(u, 1.5); }
  return norm(x);
}

// ---- the score: what sounds, when, where. Everything is placed on the viewer's clock (W): a stopped moment
// keeps ringing, and the slow swing sounds slow.
export function renderTrack() {
  const m = mixer(W.end), { put, crackle } = m;
  const r = rng(20261124);
  const her = hear([PLACE.mage[0], 1.3, PLACE.mage[2]]);
  const golem = hear([PLACE.golem[0], 2.0, PLACE.golem[2]]);
  const panAt = (z) => her.pan + (golem.pan - her.pan) * clamp((PLACE.mage[2] - z) / (PLACE.mage[2] - PLACE.golem[2]), 0, 1);

  // -- the hall at night: air through the empty windows, the candles
  put(0, noise(W.end, r, { type: 'lp', f: (u) => 260 + 60 * Math.sin(u * 9), q: 0.7, top: 600, shape: (u) => 0.6 + 0.4 * Math.sin(u * 23 + 1) * Math.sin(u * 7) }), { gain: 0.035, pan: 0, send: 0.2, name: 'air in the empty windows' });
  crackle('the candles', 0.2, W.dip, r, { rate: () => 3, most: 4, gain: 0.025, fLo: 1800, fHi: 5200, pan: golem.pan, spread: 0.4, send: 0.15, snap: 0.004 });

  // -- it wakes: the furnace catches, stone grinds as its fists come up
  put(W.wake, stack(
    [noise(0.8, r, { type: 'lp', f: (u) => 520 - 320 * u, q: 0.8, shape: (u) => bell(Math.pow(u, 0.4), 1.2) }), 1],
    [thud({ f0: 64, f1: 44, sweep: 0.1, decay: 0.3 }), 0.6],
  ), { gain: 0.3, pan: golem.pan, send: 0.5, name: 'its furnace catches' });
  put(W.raise, noise(W.slam - W.raise, r, { type: 'lp', f: (u) => 150 + 160 * u, q: 0.9, top: 900, shape: (u) => ease(u / 0.2) * (0.7 + 0.3 * Math.sin(u * 50)) }), { gain: 0.22, pan: golem.pan, send: 0.4, name: 'stone grinds as both fists come up' });
  put(W.raise + 0.25, rumble(r, W.slam - W.raise - 0.2, { f0: 72, f1: 88, form: [380, 700], level: (u) => ease(u / 0.3) * (0.6 + 0.4 * u), growl: 19 }), { gain: 0.3, pan: golem.pan, send: 0.5, name: 'it growls, rising' });

  // -- the slam: a boom that fills the hall, the dais breaking, stone falling for a second after
  put(W.slam, stack(
    [thud({ f0: 92, f1: 30, sweep: 0.08, decay: 0.7, drive: 2.6 }), 1],
    [noise(0.4, r, { f: 900, q: 0.7, attack: 0.0005, decay: 0.07 }), 0.7],
    [noise(2.4, r, { type: 'lp', f: (u) => 380 - 260 * u, q: 0.8, shape: (u) => ease(u / 0.03) * Math.pow(1 - u, 1.6) }), 0.8],
  ), { gain: 0.95, pan: golem.pan, send: 0.75, name: 'the slam' });
  for (let k = 0; k < 16; k++) put(W.slam + 0.2 + k * 0.06 + 0.05 * r(), knock(r, 80 + 160 * r()), { gain: 0.05 + 0.07 * r(), pan: golem.pan + (r() - 0.5) * 0.6, send: 0.45 });
  m.cues.push([W.slam + 0.2, 'slabs of the dais land (16)']);

  // -- the wave: a crack and a heave of stone for every spike, coming closer; a rumble under it all
  put(W.wave0 - 0.05, noise(W.nSpikes * W.step + 0.5, r, { type: 'lp', f: (u) => 120 + 140 * u, q: 0.8, top: 700, shape: (u) => ease(u / 0.1) * (1 - ease((u - 0.8) / 0.2)) }), { gain: 0.32, pan: (u) => golem.pan + (her.pan - golem.pan) * u, send: 0.4, name: 'the wave rumbles toward her' });
  for (let i = 0; i < W.nSpikes; i++) {
    const t = W.wave0 + i * W.step, u = i / (W.nSpikes - 1);
    put(t, stack(
      [thud({ f0: 130, f1: 55, sweep: 0.02, decay: 0.12, drive: 1.8 }), 1],
      [noise(0.18, r, { f: 1400 + 800 * r(), q: 0.9, attack: 0.0004, decay: 0.03 }), 0.8],
    ), { gain: 0.18 + 0.16 * u, pan: golem.pan + (her.pan - golem.pan) * u, send: 0.35 });
  }
  m.cues.push([W.wave0, `a spike breaks the floor (${W.nSpikes}), nearer each time`]);

  // -- her shield builds itself: a cascade of glass notes climbing, a bright chord when it is whole
  for (let j = 0; j < 22; j++) {
    const t = W.shield0 + 0.12 + (W.shield1 - W.shield0 - 0.12) * Math.pow(j / 21, 0.9);
    put(t, glassPing(Math.min(NOTE(PENTA[j % 5] + 12 * Math.floor(j / 5) + 7), 4600), 0.5), { gain: 0.045, pan: her.pan + (r() - 0.5) * 0.5, send: 0.45 });
  }
  put(W.shield0, noise(W.shield1 - W.shield0 + 0.1, r, { f: (u) => 1500 + 4500 * u, q: 3, top: 9000, shape: (u) => Math.pow(ease(u), 1.4) }), { gain: 0.06, pan: her.pan, send: 0.4, name: 'her shield builds itself' });
  [74, 78, 81, 86].forEach((mn, j) => put(W.shield1 + j * 0.02, glassPing(NOTE(mn), 1.4), { gain: 0.06, pan: her.pan, send: 0.6 }));

  // -- the lances: stone punching into glass, the shield ringing like a struck bell, cracks running
  W.hits.forEach((t, k) => {
    put(t - 0.08, stack([thud({ f0: 120, f1: 60, sweep: 0.02, decay: 0.1 }), 1], [noise(0.12, r, { f: 1200, q: 1, attack: 0.0004, decay: 0.02 }), 0.6]), { gain: 0.25, pan: her.pan, send: 0.3 });
    put(t, stack(
      [thud({ f0: 150, f1: 48, sweep: 0.03, decay: 0.3, drive: 2.2 }), 1],
      [shatter(r, 1.1 + 0.3 * k), 0.55],
      [struck(2.2, [[392 * (1 + 0.04 * k), 1, 0.9], [392 * 2.31, 0.5, 0.5], [392 * 3.9, 0.3, 0.25], [392 * 6.1, 0.15, 0.1]], 0.001), 0.35],
    ), { gain: 0.6, pan: her.pan, send: 0.6, name: k ? null : 'the lances strike the shield: stone, glass, the shield rings (3)' });
    crackle('', t + 0.02, t + 0.4, r, { rate: () => 60, most: 60, gain: 0.04, fLo: 3000, fHi: 9000, pan: her.pan, spread: 0.2, send: 0.2, snap: 0.002 });
  });

  // -- she tears it apart: glass bursting, the spikes breaking up and falling
  put(W.shatter, stack(
    [shatter(r, 3), 1],
    [thud({ f0: 110, f1: 40, sweep: 0.05, decay: 0.4, drive: 2 }), 0.7],
    [whoosh(r, 0.6, 600, 3800, 1.1), 0.5],
  ), { gain: 0.7, pan: her.pan, send: 0.65, name: 'she tears the shield apart' });
  for (let k = 0; k < 18; k++) put(W.shatter + 0.05 + k * 0.045 + 0.03 * r(), knock(r, 70 + 130 * r()), { gain: 0.05 + 0.08 * r(), pan: panAt(PLACE.mage[2] - 2 - 8 * (k / 17)), send: 0.4 });
  put(W.shatter + 0.04, noise(1.2, r, { type: 'lp', f: (u) => 320 - 180 * u, q: 0.8, shape: (u) => ease(u / 0.05) * Math.pow(1 - u, 1.3) }), { gain: 0.3, pan: 0, send: 0.5, name: 'the spikes break up' });

  // -- the sword: the pieces whirl up, each locks in with a tick of glass, climbing; the sword rings
  put(W.sword0 - 0.1, whirr(r, W.sword1 - W.sword0 + 0.15, (u) => 600 + 2600 * u, (u) => 10 + 40 * u), { gain: 0.11, pan: her.pan, send: 0.3, name: 'the pieces whirl up into the sword' });
  for (let j = 0; j < 36; j++) {
    const t = W.sword0 + 0.15 + (W.sword1 - W.sword0 - 0.2) * (j / 35) + 0.01 * r();
    put(t, glassPing(Math.min(NOTE(PENTA[j % 5] + 12 * Math.floor(j / 9) + 2), 4200), 0.35), { gain: 0.03, pan: her.pan + (r() - 0.5) * 0.3, send: 0.4 });
  }
  [50, 57, 62, 69, 74].forEach((mn, j) => put(W.sword1 + 0.04 + j * 0.03, bellTone(NOTE(mn), 3.2), { gain: 0.07, pan: her.pan, send: 0.7 }));
  m.cues.push([W.sword1, 'the sword is whole: it rings']);
  put(W.sword1 + 0.2, hum(W.swing0 - W.sword1 + 0.4, 73.4, 110, (u) => ease(u / 0.2) * (1 - ease((u - 0.85) / 0.15))), { gain: 0.08, pan: her.pan, send: 0.3, name: 'it hums over her' });

  // -- the swing, slowed: a vast low sweep of air, the hum dragged down, a swell into the cut
  const sw = W.swing1 - W.swing0;
  put(W.swing0 - 0.15, noise(sw + 0.2, r, { type: 'lp', f: (u) => 140 + 900 * Math.pow(u, 2.2), q: 1.1, top: 1600, shape: (u) => Math.pow(ease(u), 1.8) }), { gain: 0.55, pan: (u) => her.pan + 0.4 * (u - 0.5), send: 0.35, name: 'the swing, slowed: a vast sweep of air' });
  put(W.swing0, thud({ f0: 48, f1: 30, sweep: 0.6, decay: 0.5, attack: 0.3, len: sw }), { gain: 0.35, pan: 0, send: 0.2 });
  put(W.swing0 + 0.05, whine(sw - 0.05, 180, 620), { gain: 0.05, pan: her.pan, send: 0.4 });
  // the crescent leaves the blade with a ring of steel-bright glass and tears down the nave
  put(W.slashGo, struck(1.6, [[1180, 1, 0.5], [1180 * 2.63, 0.6, 0.3], [1180 * 4.2, 0.35, 0.18], [1180 * 6.8, 0.2, 0.08]], 0.0008), { gain: 0.16, pan: her.pan, send: 0.6, name: 'the crescent leaves the blade' });
  put(W.slashGo, noise(W.slashHit - W.slashGo + 0.05, r, { f: (u) => 900 + 2500 * u, q: 0.9, top: 7000, shape: (u) => ease(u / 0.15) * (0.7 + 0.3 * Math.sin(u * 60)) }), { gain: 0.3, pan: (u) => her.pan + (golem.pan - her.pan) * u, send: 0.3, name: 'it tears the floor down the nave' });
  for (let k = 0; k < 9; k++) put(W.slashGo + 0.03 + k * 0.035, knock(r, 120 + 120 * r()), { gain: 0.08, pan: her.pan + (golem.pan - her.pan) * (k / 8), send: 0.35 });

  // -- the cut: a blinding ring, a boom; it hisses molten; its upper half grinds, slides, falls
  put(W.slashHit, stack(
    [struck(2.6, [[660, 1, 1.0], [660 * 2.41, 0.6, 0.6], [660 * 3.97, 0.4, 0.3], [660 * 6.3, 0.25, 0.12]], 0.0005), 0.45],
    [thud({ f0: 80, f1: 26, sweep: 0.1, decay: 0.9, drive: 3 }), 1],
    [noise(0.5, r, { f: 2400, q: 0.8, attack: 0.0003, decay: 0.06 }), 0.6],
  ), { gain: 1.0, pan: golem.pan, send: 0.8, name: 'the cut' });
  put(W.slashHit + 0.05, noise(3.2, r, { type: 'hp', f: 3500, q: 0.7, top: 9000, shape: (u) => ease(u / 0.02) * Math.pow(1 - u, 2) * (0.75 + 0.25 * Math.sin(u * 120)) }), { gain: 0.1, pan: golem.pan, send: 0.3, name: 'the cut hisses, molten' });
  put(W.slashHit + 0.18, noise(0.7, r, { type: 'lp', f: (u) => 260 + 200 * u, q: 1.2, top: 1400, shape: (u) => bell(u, 0.7) * (0.6 + 0.4 * Math.sin(u * 70)) }), { gain: 0.3, pan: golem.pan, send: 0.45, name: 'its upper half grinds down the cut' });
  put(W.topLands, stack(
    [thud({ f0: 85, f1: 34, sweep: 0.05, decay: 0.5, drive: 2.4 }), 1],
    [noise(0.3, r, { f: 700, q: 0.8, attack: 0.0005, decay: 0.05 }), 0.7],
  ), { gain: 0.8, pan: golem.pan - 0.1, send: 0.7, name: 'it crashes onto the dais' });
  for (let k = 0; k < 12; k++) put(W.topLands + 0.1 + k * 0.07 + 0.05 * r(), knock(r, 80 + 140 * r()), { gain: 0.05 + 0.06 * r(), pan: golem.pan + (r() - 0.5) * 0.6, send: 0.45 });
  crackle('its cut ticks and hisses as it cools', W.slashHit + 0.6, W.dip, r, { rate: (t) => 10 * Math.exp(-(t - W.slashHit) * 0.35) + 2, most: 12, gain: 0.05, fLo: 2400, fHi: 7200, pan: golem.pan, spread: 0.2, send: 0.3, snap: 0.003 });

  // -- the sword bursts: glass everywhere, the shards whistling away to the windows
  put(W.burst, stack([shatter(r, 3.2), 1], [thud({ f0: 100, f1: 44, sweep: 0.05, decay: 0.35 }), 0.5]), { gain: 0.6, pan: her.pan, send: 0.7, name: 'the sword bursts into shards' });
  for (let k = 0; k < 14; k++) put(W.burst + 0.05 + k * 0.05, whoosh(r, 0.35 + 0.3 * r(), 2600 + 2000 * r(), 1200 + 900 * r(), 3), { gain: 0.03, pan: (r() - 0.5) * 1.4, send: 0.3 });

  // -- the windows fill: each one a rising run of glass notes; the rose a great chord
  const wins = [];
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) wins.push({ side, i, t: vt(windowFill(side, i)) });
  wins.sort((a, b) => a.t - b.t);
  wins.forEach((w, k) => {
    const h = hear([w.side * 6.4, 6.5, HALL.BAYS[w.i]]);
    const root = 74 + Math.floor(k / 2) * 2;
    for (let j = 0; j < 6; j++) {
      const note = NOTE(root + [0, 2, 4, 7, 9, 12][j] - (k % 2 ? 12 : 0));
      put(w.t + j * (B.fill / 6), glassPing(note, 0.9), { gain: 0.06 * (j === 5 ? 1.5 : 1) * h.near, pan: h.pan, send: 0.6 });
    }
    if (k === 0) m.cues.push([+w.t.toFixed(2), 'the windows fill: a rising run of glass notes each (10)']);
  });
  const rose = vt(roseFill());
  [50, 57, 62, 66, 69, 74, 78].forEach((mn, j) => put(rose + j * 0.06, bellTone(NOTE(mn), 4.2), { gain: 0.08 + (j < 2 ? 0.05 : 0), pan: (j - 3) * 0.08, send: 0.7 }));
  m.cues.push([+rose.toFixed(2), 'the rose window fills: a great chord']);

  hallEcho(m);

  // -- the whole track: no rumble below hearing, in and out with the picture, peaks rounded off
  const { L, R, n } = m, hpL = new Filter(30, 0.7), hpR = new Filter(30, 0.7);
  let top = 1e-9;
  for (let i = 0; i < n; i++) {
    const t = i / SR, fade = ease(t / 0.2) * (1 - ease((t - (W.end - 0.6)) / 0.55));
    hpL.run(L[i]); hpR.run(R[i]);
    L[i] = Math.tanh(hpL.hp * fade * 1.2); R[i] = Math.tanh(hpR.hp * fade * 1.2);
    top = Math.max(top, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = 0.9 / top;
  for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
  m.cues.sort((p, q) => p[0] - q[0]);
  return { sr: SR, seconds: W.end, L, R, cues: m.cues };
}
