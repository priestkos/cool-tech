// The facts every part of the piece reads: when each beat happens and where things stand.
// No three.js here, so the sound (rendered in a worker) and the picture share one clock.
//
// The fight, 15 s on a loop (times as the viewer sees them):
//   night in the hall, moonlight through the empty windows; the golem asleep on the dais
//   it wakes, lifts both fists and brings them down on the dais: the stone splits and a wave of rock spikes
//   tears up the floor toward her
//   she throws up a shield of glass, a rose window that builds itself in front of her; three spikes lance into
//   it, it cracks across and sheds pieces, but holds
//   she tears it apart: the blast breaks the spikes, and the pieces swirl up and lock into a stained-glass sword
//   taller than the hall's arches, hanging over her
//   in slow motion it comes down; a crescent of light leaves the blade, runs down the nave splitting the floor,
//   and cuts the golem in two: its upper half slides off and crashes onto the dais
//   the sword bursts into shards that stream into every window, and the hall fills with colour
//
// Time runs on two clocks: `t`, the viewer's, and `pt(t)`, the fight's own, which stops for a moment on each
// heavy hit and runs at a quarter speed through the swing. Everything that moves reads the fight's clock;
// the camera and the sound read the viewer's.
export const W = {
  wake: 1.2,                      // its eyes and furnace light
  raise: 1.3,                     // both fists come up
  slam: 2.32,                     // and come down on the dais
  wave0: 2.46,                    // the first spike breaks the floor (then one every `step`)
  step: 0.098,
  nSpikes: 11,
  shield0: 2.5,                   // her shield starts to build itself
  shield1: 3.05,
  hits: [3.56, 3.69, 3.82],       // three spikes lance into the shield
  shatter: 4.6,                   // she tears the shield apart; the blast breaks the spikes
  sword0: 4.85,                   // its pieces start to lock into the sword
  sword1: 5.75,
  swing0: 6.55,                   // slow motion: the sword comes down
  swing1: 7.75,
  slashGo: 7.72,                  // the crescent leaves the blade
  slashHit: 8.08,                 // and reaches the golem
  burst: 8.5,                     // the sword bursts into shards for the windows
  topLands: 8.93,                 // its upper half hits the dais (where the simulation of its fall puts it)
  dip: 14.4,
  end: 15.0,
};
// stops and slow motion: [from, to, rate] in viewer seconds. Each stop starts a moment after its hit, so the
// frame it holds already has the flash and the first sparks in it.
export const WARP = [[2.345, 2.425, 0], [3.585, 3.685, 0], [6.55, 7.75, 0.25], [8.105, 8.265, 0]];
export function pt(t) {
  let p = t;
  for (const [a, b, r] of WARP) if (t > a) p -= (Math.min(t, b) - a) * (1 - r);
  return p;
}
// and back: the viewer's time at a moment of the fight (the first, where the fight's clock stands still)
export function vt(p) {
  let lo = 0, hi = W.end + 1;
  for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (pt(m) < p) lo = m; else hi = m; }
  return hi;
}
const KEEP = new Set(['step', 'nSpikes']);
// the same beats on the fight's clock (durations: `fill`, how long a window takes to fill, runs after every stop)
export const B = Object.fromEntries(Object.entries(W).map(([k, v]) => [k, Array.isArray(v) ? v.map(pt) : (KEEP.has(k) ? v : pt(v))]));
B.fill = 0.75;

export const HALL = { HALF: 6.0, Z1: -14.0, BAYS: [5.8, 1.4, -3.0, -7.4, -11.8], glassX: 6.4, roseZ: -14.4, rose: [0, 10.5], roseR: 3.2 };
export const PLACE = {
  mage: [-0.6, 0, 1.3],           // she faces down the hall toward the golem
  golem: [0.25, 0.6, -12.0],      // on the dais, facing her
};
// her shield: a rose of glass standing in front of her, facing him
export const SHIELD = { ahead: 1.35, y: 1.62, r: 1.45, hits: [[-0.55, 0.5], [0.42, 0.12], [-0.12, -0.62]] };
// the sword: hilt floating over her, blade up; length and width of the blade (metres)
export const SWORD = { hilt: [0, 3.0, 0.5], len: 8.2, wide: 0.78 };
// the moon: high on the left, a little ahead, so its light crosses the nave through the left windows
export const MOON = [-0.6, 0.7, -0.4];

// the spike wave: where each spike breaks the floor (from the dais toward her) and when (fight clock)
export function spikePlan() {
  const out = [];
  const a = [PLACE.golem[0], PLACE.golem[2] + 1.6], b = [PLACE.mage[0] + 0.1, PLACE.mage[2] - SHIELD.ahead - 2.4];
  let seed = 9172 >>> 0;
  const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < W.nSpikes; i++) {
    const u = i / (W.nSpikes - 1);
    const side = (i % 2 ? 1 : -1) * (0.25 + 0.35 * r());
    out.push({ i, x: a[0] + (b[0] - a[0]) * u + side, z: a[1] + (b[1] - a[1]) * u, t: pt(W.wave0 + i * W.step), h: 1.5 + 1.2 * u + 0.4 * r(), lean: 0.35 + 0.25 * r(), yaw: (r() - 0.5) * 0.9, seed: r() });
  }
  return out;
}

// when each window starts to fill: when the sword's shards reach it (fight clock)
export function windowFill(side, i) {
  const zc = HALL.BAYS[i], x = side * HALL.HALF;
  const d = Math.hypot(x - PLACE.mage[0], zc - PLACE.mage[2]);
  return B.burst + 0.35 + d / 16 + (side > 0 ? 0.05 : 0);
}
export const roseFill = () => B.burst + 0.35 + Math.hypot(0 - PLACE.mage[0], -14.4 - PLACE.mage[2]) / 16 + 0.15;

export const sat = (x) => Math.min(1, Math.max(0, x));
export const ease = (x) => { const t = sat(x); return t * t * (3 - 2 * t); };
