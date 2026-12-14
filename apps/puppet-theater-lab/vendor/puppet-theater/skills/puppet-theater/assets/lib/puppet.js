// Puppet Theater (c) 2026 nqkane, https://github.com/nqkane. MIT License, see LICENSE.
// puppet.js — marionettes: flat cut pieces pinned at joints, hung on strings from a hand you never see.
//
// A puppet is a tree of PARTS. Each part is a piece (paint.js) whose outline's (0,0) is its joint; it pivots there
// on its parent. Nothing bends or stretches: the only motion is rotation at pins, plus the whole puppet swinging
// from its strings. Motion is never set directly: you set TARGETS (a pose, a gesture, a place to go) and springs
// with too little damping carry the parts there, so limbs lag, overshoot and settle like wood on thread.
//
// Exports: Puppet, humanoid, GESTURES, mirrorPose.

import * as THREE from 'three';
import { piece, stringMesh, S, Col, rng, hash } from './paint.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** {armR: 40, foreR: -20, head: 5} -> {armL: -40, foreL: 20, head: -5}: the same pose on the other side */
export function mirrorPose(p) {
  const o = {};
  for (const k in p) {
    const m = k.endsWith('R') ? k.slice(0, -1) + 'L' : k.endsWith('L') ? k.slice(0, -1) + 'R' : k;
    o[m] = -p[k];
  }
  return o;
}
const both = (p) => Object.assign({}, p, mirrorPose(p));

/**
 * Gestures: timed poses layered over whatever the puppet is doing. Angles in degrees, + = counter-clockwise on
 * screen, 0 = the part's rest. For a hanging right arm (screen right) + lifts it outward; the left arm mirrors.
 * Each entry: { dur, fn(t, o, u) -> pose } with t in seconds, o the options passed to act(), u = t / dur.
 * Special keys in a returned pose: _y (lift the whole puppet, units), _tilt (lean, degrees), _turn (degrees about
 * the vertical: a flat puppet shows its edge at 90).
 * Add your own: GESTURES.sneeze = { dur: 0.8, fn: (t) => ({ head: -20 * Math.sin(t * 8) }) }.
 */
export const GESTURES = {
  wave: { dur: 1.8, fn: (t, o) => { const s = o.side === 'L' ? -1 : 1, k = o.side === 'L' ? 'L' : 'R'; return { ['arm' + k]: s * 148, ['fore' + k]: s * (18 + 30 * Math.sin(t * TAU * 2.2)), ['hand' + k]: s * 20 * Math.sin(t * TAU * 2.2 + 1), head: -s * 6 }; } },
  cheer: { dur: 1.6, fn: (t) => ({ ...both({ armR: 150 + 10 * Math.sin(t * 14), foreR: 18 + 14 * Math.sin(t * 14 + 1) }), _y: 0.22 * Math.abs(Math.sin(t * TAU * 1.6)), head: 5 * Math.sin(t * 9) }) },
  bow: { dur: 2.0, fn: (t, o, u) => { const k = Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.7; return { head: 26 * k, _tilt: 9 * k, _y: -0.42 * k, armR: -38 * k, foreR: -96 * k, armL: -62 * k, foreL: -12 * k, legR: 24 * k, shinR: -48 * k, legL: -24 * k, shinL: 48 * k }; } },
  shrug: { dur: 1.4, fn: () => ({ ...both({ armR: 34, foreR: 104, handR: 20 }), head: 9, _y: 0.08 }) },
  point: { dur: 1.6, fn: (t, o) => { const s = o.side === 'L' ? -1 : 1, k = o.side === 'L' ? 'L' : 'R', up = o.up ?? 0; return { ['arm' + k]: s * (92 + up), ['fore' + k]: s * 6, ['hand' + k]: 0, head: -s * 8 }; } },
  reach: { dur: 1.6, fn: (t) => ({ ...both({ armR: 166, foreR: 8 }), head: -4, _y: 0.12 + 0.03 * Math.sin(t * 6) }) },
  think: { dur: 2.0, fn: (t) => ({ armR: 34, foreR: -150, head: -9 + 2 * Math.sin(t * 3), armL: 8, foreL: 60 }) },
  hips: { dur: 1.6, fn: () => both({ armR: 52, foreR: -98 }) },
  droop: { dur: 2.2, fn: (t) => ({ head: 17, _y: -0.14, _tilt: 3, ...both({ armR: -4, foreR: -6 }) }) },
  startle: { dur: 0.9, fn: (t, o, u) => { const k = u < 0.25 ? 1 : 1 - (u - 0.25) / 0.75 * 0.4; return { ...both({ armR: 118 * k, foreR: 40 * k, legR: 22 * k, shinR: -10 * k }), head: -6, _y: 0.5 * Math.sin(Math.min(1, u * 2) * Math.PI) }; } },
  nod: { dur: 1.0, fn: (t) => ({ head: 11 * Math.sin(t * TAU * 2) }) },
  shake: { dur: 1.1, fn: (t) => ({ _turn: 26 * Math.sin(t * TAU * 2.4), head: 3 * Math.sin(t * 15) }) },
  clap: { dur: 1.5, fn: (t) => { const c = Math.sin(t * TAU * 3.2); return { armR: 26, foreR: -108 - 16 * c, armL: -26, foreL: 108 + 16 * c, head: 4 * c }; } },
  present: { dur: 1.8, fn: (t, o) => { const s = o.side === 'L' ? -1 : 1, k = o.side === 'L' ? 'L' : 'R'; return { ['arm' + k]: s * 128, ['fore' + k]: s * 24, head: -s * 10, _tilt: -s * 3 }; } },
  hop: { dur: 0.6, fn: (t, o, u) => ({ _y: (o.height ?? 0.7) * Math.sin(u * Math.PI), ...both({ armR: 30 * Math.sin(u * Math.PI), legR: 14 * Math.sin(u * Math.PI) }) }) },
  spin: { dur: 1.1, fn: (t, o, u) => ({ _turn: 360 * (u * u * (3 - 2 * u)), ...both({ armR: 70 * Math.sin(u * Math.PI) }) }) },
  shiver: { dur: 1.2, fn: (t) => ({ _tilt: 2.5 * Math.sin(t * 48), head: 3 * Math.sin(t * 53), ...both({ armR: 20, foreR: -120 }) }) },
};

/** Loops: endless clips for act-long states. fn(t, puppet) -> pose (same special keys as gestures). */
export const LOOPS = {
  dance: (t) => { const s = Math.sin(t * TAU * 1.1), c = Math.cos(t * TAU * 1.1); return { armR: 96 + 44 * s, foreR: 30 + 30 * c, armL: -96 + 44 * s, foreL: -30 + 30 * c, legR: 26 * Math.max(0, s), shinR: -52 * Math.max(0, s), legL: -26 * Math.max(0, -s), shinL: 52 * Math.max(0, -s), head: 8 * s, _tilt: 5 * s, _y: 0.16 * Math.abs(c) }; },
  sway: (t) => ({ _tilt: 4 * Math.sin(t * 1.7), head: 4 * Math.sin(t * 1.7 + 0.6), ...both({ armR: 6 + 4 * Math.sin(t * 1.7) }) }),
  sleep: (t) => ({ head: 24 + 2.5 * Math.sin(t * 1.4), _y: -0.2 + 0.03 * Math.sin(t * 1.4), ...both({ legR: 26, shinR: -54, armR: -3 }) }),
  tremble: (t) => ({ _tilt: 1.6 * Math.sin(t * 41), head: 2.2 * Math.sin(t * 47), ...both({ armR: 16, foreR: -118 }) }),
  float: (t) => ({ _y: 0.16 * Math.sin(t * 1.5), _tilt: 3 * Math.sin(t * 1.1), ...both({ armR: 14 + 8 * Math.sin(t * 1.5), legR: 6 + 5 * Math.sin(t * 1.5 + 1) }) }),
  sit: () => ({ _y: -0.95, ...both({ legR: 74, shinR: -70, armR: 10, foreR: -30 }) }),
  juggle: (t) => { const s = Math.sin(t * TAU * 1.6); return { armR: 40 + 18 * s, foreR: 62 - 26 * s, armL: -40 + 18 * s, foreL: -62 - 26 * s, head: 5 * Math.sin(t * TAU * 0.8), _y: 0.04 * s }; },
  row: (t) => { const s = Math.sin(t * TAU * 0.6); return { ...both({ armR: 30 + 22 * s, foreR: -80 + 26 * s }), _tilt: 4 * s, head: -3 * s }; },
};

let _bradCache = new Map();
function bradMesh(r, color, thick) {
  const key = r + color + thick;
  if (!_bradCache.has(key)) {
    _bradCache.set(key, piece({
      shape: S.ngon(10, r), thick, edge: 'dark', edgeW: r * 0.22, bevel: 0.9, grain: 0.1, seed: 3, shadow: false,
      paint: (p) => p.fill(color).plane(-r * 0.1, r * 0.1, 135, Col.light(color, 0.55), 0.8).circle(0, 0, r * 0.3, Col.dark(color, 0.55)),
    }));
  }
  const src = _bradCache.get(key), m = new THREE.Mesh(src.geometry, src.material);
  m.castShadow = false; m.receiveShadow = true;
  return m;
}

/**
 * new Puppet(spec)
 *   spec.name     string (also seeds its timing so no two puppets move in step)
 *   spec.parts    array, parents before children. Each part:
 *       name, parent     the first part has no parent: it is the body the rest hangs from
 *       at: [x, y]       where its joint sits, in the PARENT's coordinates
 *       shape, paint     the piece (outline's (0,0) is the joint), plus holes / thick / edge / glow / seed
 *       z                layer, an integer-ish number: higher is nearer the audience (arms over body over far leg)
 *       rest             resting angle in degrees (0)
 *       stiff, damp      spring: frequency in Hz (2.4) and damping ratio (0.38). Lower both for floppier.
 *       lag              how much it trails the puppet's travel (0.6 limbs, 0.2 head)
 *       side             -1 | 1: which way is "outward" (limbs fling outward when the puppet drops)
 *       limits: [a, b]   clamp, degrees
 *       brad             false, or true / { r, color } to show the pin at the joint (default true for children)
 *       string: [x, y]   a string is tied here (part coordinates) and runs up out of the frame
 *       expressions      ['neutral', 'happy', 'sad' ...]: the part is cut once per name and paint(p, name) is called
 *                        for each; puppet.express(name) swaps them. The first is shown at the start.
 *   spec.scale    overall size (1)
 *   spec.faces    'front' | 'left' | 'right': which way the design looks; moveTo() turns a sided puppet around
 *   spec.walk     'walk' | 'float' | 'hop': how it travels
 *   spec.brad     { r, color } default pin
 *   spec.gap      distance between z layers (0.09)
 */
export class Puppet {
  constructor(spec) {
    this.spec = spec; this.name = spec.name || 'puppet';
    const sd = hash(this.name); this.R = rng(sd); this.phase = this.R() * 10;
    this.root = new THREE.Group(); this.root.name = this.name;
    this.turnG = new THREE.Group(); this.swingG = new THREE.Group(); this.rig = new THREE.Group();
    this.root.add(this.turnG); this.turnG.add(this.swingG); this.swingG.add(this.rig);
    this.scale = spec.scale ?? 1; this.rig.scale.setScalar(this.scale);
    this.parts = {}; this.order = []; this.strings = [];
    const gap = spec.gap ?? 0.09, bd = Object.assign({ r: 0.07, color: '#c9a24a' }, spec.brad || {});
    for (const [i, ps] of spec.parts.entries()) {
      const g = new THREE.Group(); g.name = ps.name;
      const exprs = ps.expressions && ps.expressions.length ? ps.expressions : null, faces = {};
      const mesh = piece({ seed: this.name + ps.name, ...ps, name: ps.name, mood: exprs ? exprs[0] : 'neutral' });
      g.add(mesh);
      if (exprs) { faces[exprs[0]] = mesh; for (const e of exprs.slice(1)) { const m2 = piece({ seed: this.name + ps.name, ...ps, name: ps.name, mood: e }); m2.visible = false; g.add(m2); faces[e] = m2; } }
      const parent = ps.parent ? this.parts[ps.parent] : null;
      if (ps.parent && !parent) throw new Error(`puppet ${this.name}: part "${ps.name}" names parent "${ps.parent}" before it is defined`);
      const z = ps.z ?? i * 0.5, at = ps.at || [0, 0];
      g.position.set(at[0], at[1], (z - (parent ? parent.z : 0)) * gap);
      (parent ? parent.g : this.rig).add(g);
      const brad = ps.brad ?? !!parent;
      if (brad) {
        const b = typeof brad === 'object' ? { ...bd, ...brad } : bd, bm = bradMesh(b.r, b.color, 0.03);
        bm.position.z = (ps.thick ?? 0.07) / 2 + 0.016; g.add(bm);
      }
      const part = {
        name: ps.name, g, mesh, parent, z, spec: ps, faces: exprs ? faces : null, expr: exprs ? exprs[0] : null,
        a: ps.rest || 0, v: 0, rest: ps.rest || 0, target: ps.rest || 0,
        stiff: ps.stiff ?? (parent ? 2.4 : 2), damp: ps.damp ?? 0.38, lag: ps.lag ?? (parent ? 0.6 : 0),
        side: ps.side ?? (ps.name.endsWith('L') ? -1 : ps.name.endsWith('R') ? 1 : 0), limits: ps.limits || null,
      };
      g.rotation.z = part.a * DEG;
      this.parts[ps.name] = part; this.order.push(part);
      if (ps.string) this.strings.push({ part, at: ps.string, mesh: null, bar: 0 });
    }
    // measure at rest: where are the soles, where is the top
    this.root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(this.rig);
    this.feet = bb.min.y; this.top = bb.max.y; this.height = bb.max.y - bb.min.y; this.width = bb.max.x - bb.min.x;
    this.swingG.position.y = this.top; this.rig.position.y = -this.top;
    // state
    this.hand = { x: 0, y: 0, vx: 0, vy: 0 }; this.goal = { x: 0, y: 0 };
    this.pos = { x: 0, y: 0, vx: 0, vy: 0 }; this.z = 0; this.floor = 0;
    this.speed = spec.speed ?? 2.6; this.walkStyle = spec.walk || 'walk'; this.walkPhase = 0; this.walkAmt = 0;
    this.swing = { a: 0, v: 0 }; this.turn = { a: 0, v: 0, target: 0 }; this.tilt = 0;
    this.base = {}; this.gestures = []; this.loopFn = null; this.loopT = 0; this.talk = 0; this.limpAmt = 0;
    this.t = 0; this.onStep = null; this.stage = null; this.offstage = true; this.held = [];
    this.root.visible = false;
  }

  // ------------------------------------------------------------ staging
  /** put it somewhere at once (no travel). y is height above the floor: 0 = standing. */
  place(x, y = 0, z = this.z) {
    this.z = z; if (this.stage) this.floor = this.stage.floorY(z);
    this.hand.x = this.goal.x = this.pos.x = x; this.hand.y = this.goal.y = this.pos.y = y;
    this.hand.vx = this.hand.vy = this.pos.vx = this.pos.vy = 0; this.swing.a = this.swing.v = 0;
    this.root.visible = true; this.offstage = false; this._apply(); return this;
  }
  /** travel to x (and height y) at `speed` units/s. Returns the seconds it will take. */
  moveTo(x, { y = this.goal.y, speed = this.speed, face = true } = {}) {
    if (face && this.spec.faces && this.spec.faces !== 'front' && Math.abs(x - this.goal.x) > 0.2) this.face(x > this.goal.x ? 'right' : 'left');
    const d = Math.hypot(x - this.hand.x, y - this.hand.y);
    this.goal.x = x; this.goal.y = y; this.curSpeed = speed; this.root.visible = true; this.offstage = false;
    return d / speed + 0.5;
  }
  /** walk on from a wing ('left' | 'right') to x. */
  enter(side = 'left', x = 0, o = {}) {
    const W = this.stage ? this.stage.W : 9, sx = (side === 'left' ? -1 : 1) * (W / 2 + this.width * 0.5 + 1.2);
    this.place(sx, o.y ?? 0, o.z ?? this.z); return this.moveTo(x, o);
  }
  /** walk off into a wing. */
  exit(side = 'right', o = {}) {
    const W = this.stage ? this.stage.W : 9;
    return this.moveTo((side === 'left' ? -1 : 1) * (W / 2 + this.width * 0.5 + 1.4), o);
  }
  /** lowered in from the flies on its strings, to x. */
  flyIn(x = 0, o = {}) {
    const H = this.stage ? this.stage.H : 13;
    this.place(x, H + 2, o.z ?? this.z); this.pos.vy = 0; return this.moveTo(x, { y: o.y ?? 0, speed: o.speed ?? 6, face: false });
  }
  /** hauled up out of sight. */
  flyOut(o = {}) { const H = this.stage ? this.stage.H : 13; return this.moveTo(this.goal.x, { y: H + 3, speed: o.speed ?? 6, face: false }); }
  /** vanish at once (between beats, behind a curtain) */
  hide() { this.root.visible = false; this.offstage = true; return this; }
  /** 'left' | 'right' | 'front': turn the flat figure about its strings. */
  face(dir) {
    const f = this.spec.faces || 'front';
    const flipped = dir === 'flip' ? this.turn.target < 90 : (f === 'right' && dir === 'left') || (f === 'left' && dir === 'right') || (f === 'front' && dir === 'back');
    this.turn.target = flipped ? 180 : 0; return this;
  }

  // ------------------------------------------------------------ acting
  /** the held pose under everything else: { part: degrees }. pose() with no argument relaxes to rest. */
  pose(p = {}) { this.base = { ...p }; return this; }
  /** merge into the held pose */
  set(p) { Object.assign(this.base, p); return this; }
  /** play a gesture over the current state: act('wave', { side: 'L', dur: 3 }). Returns its seconds. */
  act(name, o = {}) {
    const g = typeof name === 'function' ? { dur: o.dur ?? 1.5, fn: name } : GESTURES[name];
    if (!g) throw new Error(`unknown gesture "${name}"`);
    const dur = o.dur ?? g.dur;
    this.gestures.push({ g, o, t: -(o.delay ?? 0), dur }); return dur + (o.delay ?? 0);
  }
  /** an endless clip until loop(null): a LOOPS name or (t, puppet) => pose */
  loop(name) {
    this.loopFn = !name ? null : typeof name === 'function' ? name : LOOPS[name];
    if (name && !this.loopFn) throw new Error(`unknown loop "${name}"`);
    this.loopT = 0; return this;
  }
  /** change the face: swaps every part that was cut with that expression (usually the head). express() = the first. */
  express(name) {
    for (const part of this.order) if (part.faces) {
      const n = name && part.faces[name] ? name : name ? part.expr : Object.keys(part.faces)[0];
      if (name && !part.faces[name]) console.warn(`puppet ${this.name}: no expression "${name}" on ${part.name} (have: ${Object.keys(part.faces).join(', ')})`);
      if (n !== part.expr) { for (const k in part.faces) part.faces[k].visible = k === n; part.expr = n; part.v += 60 * (this.R() < 0.5 ? -1 : 1); }
    }
    return this;
  }
  /** flap the jaw (or nod, if it has none) for `secs`: the puppet is speaking. */
  say(secs = 2) { this.talk = secs; return this; }
  /** let go of the strings a little: 1 = hangs limp, 0 = held. */
  limp(amt = 1) { this.limpAmt = amt; return this; }
  /** lean the whole figure (degrees), held. */
  lean(deg = 0) { this.tilt = deg; return this; }
  /** pin a piece (a prop) to a part so it travels with it. at: [x, y] in the part's coordinates. */
  hold(mesh, partName, at = [0, 0], { z = 0.6, rot = 0 } = {}) {
    const part = this.parts[partName]; if (!part) throw new Error(`no part "${partName}"`);
    mesh.position.set(at[0], at[1], z * (this.spec.gap ?? 0.09)); mesh.rotation.z = rot * DEG; part.g.add(mesh); this.held.push(mesh); return mesh;
  }
  drop(mesh) { mesh.parent && mesh.parent.remove(mesh); this.held = this.held.filter((m) => m !== mesh); return mesh; }
  /** world position of a point on a part (for aiming lights, strings, thrown props) */
  point(partName, at = [0, 0]) { const v = new THREE.Vector3(at[0], at[1], 0); this.parts[partName].g.localToWorld(v); return v; }
  /** forget everything it was doing (used when a show jumps between beats) */
  reset() {
    this.base = {}; this.gestures = []; this.loopFn = null; this.talk = 0; this.limpAmt = 0; this.tilt = 0; this.turn.target = 0; this.turn.a = 0;
    for (const part of this.order) if (part.faces) { const f = Object.keys(part.faces)[0]; for (const k in part.faces) part.faces[k].visible = k === f; part.expr = f; }
    for (const m of this.held.slice()) this.drop(m);
    for (const p of this.order) { p.a = p.rest; p.v = 0; }
    this.hide(); return this;
  }

  // ------------------------------------------------------------ simulation
  step(dt) {
    this.t += dt; const t = this.t + this.phase;
    // the unseen hand travels at a steady pace; the puppet follows it on its strings
    const h = this.hand, g = this.goal, sp = this.curSpeed ?? this.speed;
    const dx = g.x - h.x, dy = g.y - h.y, dist = Math.hypot(dx, dy);
    if (dist > 1e-4) {
      const want = Math.min(sp, dist * 3.2 + 0.25), k = Math.min(1, dt * 5);
      h.vx += ((dx / dist) * want - h.vx) * k; h.vy += ((dy / dist) * want - h.vy) * k;
      const stepLen = Math.hypot(h.vx, h.vy) * dt;
      if (stepLen >= dist) { h.x = g.x; h.y = g.y; h.vx = h.vy = 0; } else { h.x += h.vx * dt; h.y += h.vy * dt; }
    } else { h.vx = h.vy = 0; }
    const p = this.pos, wx = TAU * 1.5, wy = TAU * 2.1;
    const ax = wx * wx * (h.x - p.x) - 2 * 0.62 * wx * p.vx; p.vx += ax * dt; p.x += p.vx * dt;
    const ay = wy * wy * (h.y - p.y) - 2 * 0.5 * wy * p.vy; p.vy += ay * dt; p.y += p.vy * dt;
    // the body is a pendulum under the hand
    const sw = this.swing, ws = TAU * 0.9;
    sw.v += (-ws * ws * sw.a - 2 * 0.22 * ws * sw.v - ax * 7.5) * dt; sw.a = clamp(sw.a + sw.v * dt, -24, 24);
    // travel: a marionette walk is a hop from foot to foot
    const moving = Math.abs(p.vx) > 0.25 && Math.abs(g.y - p.y) < 0.6 && this.walkStyle !== 'float';
    this.walkAmt += ((moving ? Math.min(1, Math.abs(p.vx) / 1.2) : 0) - this.walkAmt) * Math.min(1, dt * 7);
    const prev = Math.sin(this.walkPhase);
    this.walkPhase += Math.abs(p.vx) * dt * (Math.PI / 0.85);
    const ws_ = Math.sin(this.walkPhase);
    if (moving && prev * ws_ < 0 && this.onStep) this.onStep(this);
    // gather targets
    const T = {}; let lift = 0, tilt = this.tilt, turn = 0;
    const add = (pose, k = 1) => { for (const key in pose) { const v = pose[key] * k; if (key === '_y') lift += v; else if (key === '_tilt') tilt += v; else if (key === '_turn') turn += v; else T[key] = (T[key] || 0) + v; } };
    add(this.base);
    if (this.loopFn) { this.loopT += dt; add(this.loopFn(this.loopT, this), Math.min(1, this.loopT * 2.5)); }
    this.gestures = this.gestures.filter((G) => {
      G.t += dt; if (G.t < 0) return true; if (G.t > G.dur) return false;
      const env = Math.min(1, G.t / 0.16, (G.dur - G.t) / 0.28); add(G.g.fn(G.t, G.o, G.t / G.dur), env); return true;
    });
    const wa = this.walkAmt;
    if (wa > 0.01) {
      const hop = this.walkStyle === 'hop';
      add({ legR: 26 * Math.max(0, ws_), shinR: -50 * Math.max(0, ws_), legL: -26 * Math.max(0, -ws_), shinL: 50 * Math.max(0, -ws_), armR: -12 * ws_, armL: -12 * ws_, head: 3 * ws_, _tilt: 3.5 * ws_, _y: (hop ? 0.5 : 0.16) * Math.abs(ws_) }, wa);
    }
    add({ _y: 0.035 * Math.sin(t * 1.3), head: 1.6 * Math.sin(t * 0.9), _tilt: 0.7 * Math.sin(t * 0.7) });
    if (this.talk > 0) {
      this.talk -= dt; const s = Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3 + 1));
      if (this.parts.jaw) add({ jaw: -4 - 22 * s, head: 2.5 * Math.sin(t * 7) }); else add({ head: 5 * Math.sin(t * 9), _y: 0.05 * s });
    }
    // joints
    const drag = clamp(-p.vx * 9, -40, 40), fling = clamp(-p.vy * 7, -10, 50), limp = this.limpAmt;
    for (const part of this.order) {
      let tg = part.rest + (T[part.name] || 0) * (1 - limp * 0.85);
      if (part.parent) tg += part.lag * (drag + part.side * Math.max(0, fling) * 0.6) + part.lag * -sw.a * 0.5;
      if (part.limits) tg = clamp(tg, part.limits[0], part.limits[1]);
      const w = TAU * part.stiff * (1 - limp * 0.55), z = part.damp * (1 - limp * 0.4);
      part.v += (w * w * (tg - part.a) - 2 * z * w * part.v) * dt; part.a += part.v * dt;
      part.g.rotation.z = part.a * DEG;
    }
    const tn = this.turn, wt = TAU * 1.6;
    tn.v += (wt * wt * (tn.target - tn.a) - 2 * 0.8 * wt * tn.v) * dt; tn.a += tn.v * dt;
    this._lift = lift; this._tilt = tilt; this._turn = turn;
    this._apply();
  }
  _apply() {
    const p = this.pos;
    this.root.position.set(p.x, this.floor + p.y + (this._lift || 0) - this.feet * 1, this.z);
    this.swingG.rotation.z = (this.swing.a + (this._tilt || 0)) * DEG;
    this.turnG.rotation.y = (this.turn.a + (this._turn || 0)) * DEG;
    if (this.strings.length && this.stage) this._strings();
  }
  _strings() {
    const top = this.stage.flyY, v = new THREE.Vector3();
    this.root.updateMatrixWorld(true);
    for (const s of this.strings) {
      if (!s.mesh) { s.mesh = stringMesh(this.stage.theme.pal.string || '#e9dcc0'); this.stage.stringsG.add(s.mesh); }
      v.set(s.at[0], s.at[1], 0); s.part.g.localToWorld(v);
      // the control bar: over the hand, each string a little apart
      const rest = (v.x - this.pos.x) * 0.45;
      s.mesh.visible = this.root.visible;
      s.mesh.set(v.x, v.y, v.z, this.hand.x + rest, top, v.z);
    }
  }
  dispose() { for (const s of this.strings) if (s.mesh) { s.mesh.parent && s.mesh.parent.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); s.mesh = null; } }
}

/**
 * humanoid(o) -> a Puppet spec with the standard skeleton, so GESTURES and LOOPS work on it:
 *   body (root) - head (- jaw) ; armL/R - foreL/R - handL/R ; legL/R - shinL/R - footL/R
 * L is SCREEN left. Everything is overridable: pass parts: { head: { shape, paint }, armR: { paint } ... } to
 * replace a part's outline / paint / joint, and extras: [ ...parts ] for what makes the character (hat, ruff,
 * tail, wings, nose, a jaw). The defaults are deliberately plain: a puppet built only from defaults is a mannequin.
 *   h          overall height in units (4.6: the hero. A child ~3.6, a giant 6+)
 *   build      proportions: { head: 1.3, torso: 1.35, shoulder: 1.15, hip: 0.6, arm: 0.34, leg: 0.4, neck: 0.1 }
 *   colors     { skin, top, bottom, shoe, trim } used by the default paints
 */
export function humanoid(o = {}) {
  const c = Object.assign({ skin: '#d8a46c', top: '#b5443a', bottom: '#2f5d62', shoe: '#3a2a22', trim: '#e9c46a' }, o.colors);
  const b = Object.assign({ head: 1.3, torso: 1.35, shoulder: 1.15, hip: 0.62, arm: 0.34, leg: 0.4, upper: 0.8, fore: 0.74, thigh: 0.86, shin: 0.84 }, o.build);
  const k = (o.h ?? 4.6) / 4.6;
  const P = {
    body: { shape: [[-b.hip / 2 - 0.12, -0.12], [b.hip / 2 + 0.12, -0.12], [b.shoulder / 2, b.torso * 0.62], [b.shoulder / 2 - 0.05, b.torso - 0.12], [b.shoulder / 2 - 0.26, b.torso], [-b.shoulder / 2 + 0.26, b.torso], [-b.shoulder / 2 + 0.05, b.torso - 0.12], [-b.shoulder / 2, b.torso * 0.62]], z: 0, brad: false, paint: (p) => p.fill(c.top).facets().woodgrain(), string: null },
    head: { parent: 'body', at: [0, b.torso - 0.02], z: 2, stiff: 2.8, damp: 0.42, lag: 0.25, shape: S.move(S.chamfer(b.head * 0.86, b.head, b.head * 0.22), 0, b.head * 0.5 + 0.02), paint: (p) => p.fill(c.skin).facets().eye(-0.2, b.head * 0.56, 0.1).eye(0.2, b.head * 0.56, 0.1), string: [0, b.head + 0.02], brad: false },
    legL: { parent: 'body', at: [-b.hip / 2, 0.02], z: -1, shape: S.limb(b.thigh, b.leg, b.leg * 0.8), paint: (p) => p.fill(c.bottom).facets().woodgrain() },
    shinL: { parent: 'legL', at: [0, -b.thigh], z: -0.6, stiff: 2.1, damp: 0.34, lag: 0.8, shape: S.limb(b.shin, b.leg * 0.76, b.leg * 0.58), paint: (p) => p.fill(Col.dark(c.bottom, 0.12)).facets().woodgrain(), string: [0, 0.02] },
    footL: { parent: 'shinL', at: [0, -b.shin], z: -0.4, stiff: 3, damp: 0.5, lag: 0.3, shape: [[-0.34, -0.2], [0.16, -0.2], [0.2, -0.04], [0.1, 0.12], [-0.12, 0.12], [-0.3, -0.02]], paint: (p) => p.fill(c.shoe).facets() },
    legR: { parent: 'body', at: [b.hip / 2, 0.02], z: 1, shape: S.limb(b.thigh, b.leg, b.leg * 0.8), paint: (p) => p.fill(c.bottom).facets().woodgrain() },
    shinR: { parent: 'legR', at: [0, -b.thigh], z: 1.3, stiff: 2.1, damp: 0.34, lag: 0.8, shape: S.limb(b.shin, b.leg * 0.76, b.leg * 0.58), paint: (p) => p.fill(Col.dark(c.bottom, 0.12)).facets().woodgrain(), string: [0, 0.02] },
    footR: { parent: 'shinR', at: [0, -b.shin], z: 1.6, stiff: 3, damp: 0.5, lag: 0.3, shape: [[-0.16, -0.2], [0.34, -0.2], [0.3, -0.02], [0.12, 0.12], [-0.1, 0.12], [-0.2, -0.04]], paint: (p) => p.fill(c.shoe).facets() },
    armL: { parent: 'body', at: [-b.shoulder / 2 + 0.08, b.torso - 0.2], z: -2, shape: S.limb(b.upper, b.arm, b.arm * 0.8), paint: (p) => p.fill(c.top).facets().woodgrain() },
    foreL: { parent: 'armL', at: [0, -b.upper], z: -1.7, stiff: 2.0, damp: 0.32, lag: 0.9, shape: S.limb(b.fore, b.arm * 0.78, b.arm * 0.6), paint: (p) => p.fill(Col.dark(c.top, 0.1)).facets().woodgrain() },
    handL: { parent: 'foreL', at: [0, -b.fore], z: -1.4, stiff: 2.6, damp: 0.4, lag: 0.5, shape: [[-0.15, 0.06], [-0.17, -0.2], [-0.06, -0.36], [0.08, -0.34], [0.16, -0.16], [0.13, 0.06]], paint: (p) => p.fill(c.skin).facets(), string: [0, -0.05] },
    armR: { parent: 'body', at: [b.shoulder / 2 - 0.08, b.torso - 0.2], z: 3, shape: S.limb(b.upper, b.arm, b.arm * 0.8), paint: (p) => p.fill(c.top).facets().woodgrain() },
    foreR: { parent: 'armR', at: [0, -b.upper], z: 3.3, stiff: 2.0, damp: 0.32, lag: 0.9, shape: S.limb(b.fore, b.arm * 0.78, b.arm * 0.6), paint: (p) => p.fill(Col.dark(c.top, 0.1)).facets().woodgrain() },
    handR: { parent: 'foreR', at: [0, -b.fore], z: 3.6, stiff: 2.6, damp: 0.4, lag: 0.5, shape: [[-0.13, 0.06], [-0.16, -0.16], [-0.08, -0.34], [0.06, -0.36], [0.17, -0.2], [0.15, 0.06]], paint: (p) => p.fill(c.skin).facets(), string: [0, -0.05] },
  };
  const order = ['body', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'armL', 'foreL', 'handL', 'head', 'armR', 'foreR', 'handR'];
  const parts = order.map((name) => ({ name, ...P[name], ...((o.parts || {})[name] || {}) }));
  for (const name in o.parts || {}) if (!P[name]) throw new Error(`humanoid: unknown part "${name}" (put new parts in extras)`);
  for (const e of o.extras || []) parts.push(e);
  return { name: o.name || 'puppet', scale: (o.scale ?? 1) * k, faces: o.faces || 'front', walk: o.walk || 'walk', speed: o.speed, brad: o.brad, gap: o.gap, parts };
}
