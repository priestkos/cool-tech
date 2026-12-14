// Puppet Theater (c) 2026 nqkane, https://github.com/nqkane. MIT License, see LICENSE.
// places.js — the world round the action, chosen by WHERE the story is, not by the theatre.
//
//   K.place('underwater')            in an act's set(): paints the backcloth and the boards, stands ground rows across
//   K.place('forest', { night: true })   the whole width of the screen, frames the sides with that world's own things
//                                        (trunks, rocks, kelp, drapes) and fills the air (leaves, bubbles, snow, dust).
//
// A place is a STARTING set: it returns handles ({ rows, wings, lip, air, ... }) and you add your story's own flats in
// front of and between its layers. Every place takes:
//   night   true: the after-dark version (painted dark, not just lit blue)
//   tone    { sky: [bottom, top], far, mid, near, accent, glow } to recolour it for your palette
//   wings   false: no side framing        lip  false: no dark pieces at the front edge        air  false | 'snow' | ...
//   seed    number: a different cut of the same place
// Places: meadow, forest, sea, underwater, room, cave, snow, town, sky.

import { S, Col, rng } from './paint.js';

const flip = (pts) => S.scale(pts, 1, -1);

function trunk(h, w, R, lean = 0) {
  const a = w / 2, b = w * 0.32;
  return [[-a * 1.5, -1], [a * 1.5, -1], [a, h * 0.1], [b + lean * 0.4, h * 0.45], [b + lean * 0.7 + w * 1.4, h * 0.62], [b + lean * 0.7 + w * 1.5, h * 0.68], [b + lean * 0.8, h * 0.6], [b + lean, h], [-b + lean, h], [-b + lean * 0.7, h * 0.74], [-b + lean * 0.6 - w * 1.2, h * 0.86], [-b + lean * 0.6 - w * 1.25, h * 0.8], [-b + lean * 0.5, h * 0.62], [-a, h * 0.1]];
}

/** clouds on strings that cross the sky and come round again */
function clouds(K, t, n, seed, col) {
  const R = rng(seed + 70), out = [];
  for (let i = 0; i < n; i++) out.push(K.flat({ name: 'cloud', z: -6.9 + i * 0.25, x: R.range(-K.W / 2, K.W / 2), y: K.H * (0.52 + R() * 0.36), hang: true, drift: { speed: (0.12 + R() * 0.16) * (i % 2 ? 1 : -1) }, bob: { amp: 0.08, period: 5 + i }, shape: S.cloud(2.2 + R() * 2, 0.8 + R() * 0.3, seed + i, 3 + (i % 3)), paint: (p) => p.fill(col).facets({ axis: 'h', strength: 0.22 }).stripes({ w: 0.04, gap: 0.3, c: Col.dark(col, 0.2), a: 0.3 }) }));
  return out;
}
/** a few small fish that cross and come round again */
function shoal(K, t, n, seed) {
  const R = rng(seed + 80), out = [];
  for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1, c = i % 3 ? Col.mix(t.far, t.glow, 0.45) : t.accent, k = 0.7 + R() * 0.7; out.push(K.flat({ name: 'fish', z: -5.5 + (i % 4) * 1.1, x: R.range(-K.W / 2, K.W / 2), y: 2.5 + R() * (K.H - 5), scale: k, drift: { speed: d * (0.5 + R() * 0.6) }, bob: { amp: 0.2, period: 2 + R() * 2 }, rock: { x: 0, y: 0, rot: 5, period: 0.8 + R() * 0.5 }, shape: d > 0 ? [[0.6, 0], [0.2, 0.24], [-0.3, 0.1], [-0.62, 0.3], [-0.5, 0], [-0.62, -0.3], [-0.3, -0.1], [0.2, -0.22]] : S.mirror([[0.6, 0], [0.2, 0.24], [-0.3, 0.1], [-0.62, 0.3], [-0.5, 0], [-0.62, -0.3], [-0.3, -0.1], [0.2, -0.22]]), paint: (p) => p.fill(c).facets({ strength: 0.4 }).stripes({ angle: 90, w: 0.05, gap: 0.14, c: Col.dark(c, 0.35), a: 0.5 }).circle(d * 0.34, 0.05, 0.05, '#150f12') })); }
  return out;
}

export const PLACES = {
  // open country: rolling ground, a wide sky, a tree leaning in from each side
  meadow(K, o, T) {
    const { flat, W, S: _, stage } = K, R = rng(o.seed), n = o.night, hz = K.horizon;
    const t = Object.assign(n ? { sky: ['#2f4f5c', '#0f1f33'], far: '#2a4a4a', mid: '#22392f', near: '#131f1a', accent: '#d9c98a', glow: '#cfe0c0' } : { sky: ['#c79a4e', '#e3c98a'], far: '#8a8a4e', mid: '#6b7340', near: '#2a2f1c', accent: '#b5523a', glow: '#f6e2a8' }, T);
    K.backcloth((p) => { p.gradient(t.sky[0], t.sky[1], 90).mottle({ c: [Col.light(t.sky[1], 0.25), Col.dark(t.sky[0], 0.2)], size: 1.1, a: 0.14 }).rays({ x: W * 0.18, y: hz + 5.5, n: 28, c: t.glow, a: n ? 0.06 : 0.13 }).glow(W * 0.18, hz + 5.5, 6, t.glow, n ? 0.3 : 0.5); if (n) p.scatter(90, (x, y, i, r) => p.star(x, y, 0.04 + r() * 0.07, '#dfe6d0', { n: 4, a: 0.75 })); });
    K.floor((p) => p.gradient(Col.dark(t.mid, 0.25), t.mid, 90).stripes({ angle: 4, w: 0.07, gap: 0.5, c: Col.dark(t.mid, 0.4), a: 0.45 }).mottle({ c: [Col.light(t.mid, 0.2), t.near], size: 0.8, a: 0.14 }));
    const rows = [flat({ name: 'far hills', z: -6.4, shape: S.hill(W + 12, 4.2, o.seed + 1, 7, 0.45), paint: (p) => p.fill(t.far).facets({ axis: 'h', strength: 0.28 }).stripes({ angle: 9, w: 0.06, gap: 0.5, c: Col.dark(t.far, 0.35), a: 0.4 }) }),
      flat({ name: 'hills', z: -4.4, shape: S.hill(W + 12, 2.6, o.seed + 2, 8, 0.5), paint: (p) => p.fill(Col.mix(t.far, t.mid, 0.6)).facets({ axis: 'h', strength: 0.3 }).dots({ r: 0.05, gap: 0.5, c: Col.light(t.mid, 0.3), a: 0.35 }) }),
      flat({ name: 'rise', z: -2.6, shape: S.hill(W + 12, 1.2, o.seed + 3, 9, 0.4), paint: (p) => p.fill(t.mid).facets({ axis: 'h', strength: 0.3 }) })];
    const wings = o.wings === false ? [] : [-1, 1].map((s) => {
      const h = K.H - 0.5, lean = s * -1.4, tr = S.move(trunk(h, 0.9, R, lean), 0, 0), crown = S.blob(3.0, o.seed + 7 + s, 11, 0.2, lean, h - 1.2);
      const a = flat({ name: 'tree', z: 1.5, x: s * (W / 2 + 0.2), haze: false, sway: { amp: 0.25, period: 7 }, pivot: 0, shape: tr, paint: (p) => p.fill(t.near).facets({ strength: 0.25 }).woodgrain({ a: 0.3, c: Col.light(t.near, 0.3) }) });
      const b = flat({ name: 'crown', z: 1.6, x: s * (W / 2 + 0.2), haze: false, sway: { amp: 0.5, period: 6 }, pivot: 0, shape: crown, paint: (p) => p.fill(Col.mix(t.near, t.mid, 0.35)).facets({ strength: 0.3 }).scatter(26, (x, y, i, r) => p.poly(S.move(S.rot(S.leaf(0.6, 0.3), r() * 360), x, y), i % 5 ? Col.mix(t.near, t.mid, 0.7) : t.accent, 0.8)) });
      return [a, b];
    }).flat();
    const lip = o.lip === false ? [] : [flat({ name: 'grass', z: 2.0, x: -W * 0.28, y: -0.1, haze: false, shape: S.peaks(W * 0.5, 0.9, Math.round(W), o.seed + 4, -0.8), paint: (p) => p.fill(t.near).facets({ axis: 'h', strength: 0.2 }) }), flat({ name: 'grass2', z: 2.1, x: W * 0.36, y: -0.2, haze: false, shape: S.peaks(W * 0.34, 0.7, Math.round(W * 0.7), o.seed + 5, -0.8), paint: (p) => p.fill(Col.dark(t.near, 0.2)).facets({ axis: 'h', strength: 0.2 }) })];
    const sky = o.clouds === false ? [] : clouds(K, t, 3, o.seed, Col.mix(t.sky[1], '#f3e6c8', 0.45));
    return { rows, wings, lip, clouds: sky, air: o.air === false ? null : stage.ambient(o.air || (n ? 'fireflies' : 'dust'), n ? { color: '#d8f0a0' } : {}), tone: t };
  },
  // deep wood: trunks at three depths, a canopy hanging in from the top, ferns at the lip
  forest(K, o, T) {
    const { flat, W, stage } = K, R = rng(o.seed), n = o.night, hz = K.horizon, H = K.H;
    const t = Object.assign(n ? { sky: ['#2c5650', '#10262a'], far: '#2a4d47', mid: '#1c382f', near: '#0c1714', accent: '#e3c75a', glow: '#cfe0d8' } : { sky: ['#7d9270', '#dcd3a0'], far: '#5f7a62', mid: '#3a5446', near: '#15211c', accent: '#c2543a', glow: '#f6e6a8' }, T);
    K.backcloth((p) => p.gradient(t.sky[0], t.sky[1], 90).mottle({ c: [Col.light(t.sky[1], 0.2), Col.dark(t.sky[0], 0.3)], size: 1.3, a: 0.2 }).rays({ x: 0, y: hz + 14, n: 22, c: t.glow, a: n ? 0.07 : 0.14, start: 180, sweep: 180 }).glow(0, hz + 6, 6.5, t.glow, n ? 0.25 : 0.45));
    K.floor((p) => p.gradient(Col.dark(t.mid, 0.3), t.mid, 90).mottle({ c: [t.far, t.near], size: 0.7, a: 0.22 }).scatter(40, (x, y, i, r) => p.poly(S.move(S.rot(S.leaf(0.5, 0.26), r() * 360), x, y), i % 4 ? t.far : t.accent, 0.45)));
    const rows = [];
    for (const [z, col, cnt, hgt] of [[-6.2, t.far, 7, 1], [-4.2, Col.mix(t.far, t.mid, 0.6), 5, 1.1], [-2.4, t.mid, 4, 1.25]]) {
      for (let i = 0; i < cnt; i++) { const x = -W / 2 - 2 + ((i + 0.2 + R() * 0.6) / cnt) * (W + 4); rows.push(flat({ name: 'trunk', z: z + R.range(-0.3, 0.3), x, seed: o.seed + i + z * 7, shape: trunk((H + 6) * hgt, R.range(0.5, 1.1), R, R.range(-0.8, 0.8)), paint: (p) => p.fill(col).facets({ strength: 0.25 }).woodgrain({ a: 0.25 }).stripes({ w: 0.05, gap: R.range(0.5, 0.9), c: Col.dark(col, 0.35), a: 0.4 }) })); }
      rows.push(flat({ name: 'undergrowth', z: z + 0.5, shape: S.hill(W + 12, 1.1 + (z + 7) * 0.08, o.seed + z * 3, 11, 0.6), paint: (p) => p.fill(Col.dark(col, 0.15)).facets({ axis: 'h', strength: 0.25 }) }));
    }
    const canopy = flat({ name: 'canopy', z: 1.7, y: H + 0.6, haze: false, sway: { amp: 0.3, period: 8 }, pivot: 0, shape: flip(S.hill(W + 10, 3.2, o.seed + 9, 12, 0.7, -3)), paint: (p) => p.fill(t.near).facets({ axis: 'h', strength: 0.2 }).scatter(60, (x, y, i, r) => p.poly(S.move(S.rot(S.leaf(0.7, 0.34), r() * 360), x, y), i % 6 ? Col.mix(t.near, t.mid, 0.6) : t.accent, 0.7)) });
    const wings = o.wings === false ? [] : [-1, 1].map((s) => flat({ name: 'near trunk', z: 1.5, x: s * (W / 2 + 0.5), haze: false, shape: trunk(H + 6, 1.7, R, s * -0.9), paint: (p) => p.fill(t.near).facets({ strength: 0.22 }).woodgrain({ a: 0.35, c: Col.light(t.near, 0.3), knots: 2 }) }));
    const lip = o.lip === false ? [] : [-1, 1].map((s) => flat({ name: 'ferns', z: 2.05, x: s * W * 0.33, y: -0.15, haze: false, sway: { amp: 0.6, period: 5 }, pivot: 0, shape: S.peaks(W * 0.38, 1.3, Math.round(W * 0.8), o.seed + 12 + s, -0.8, s * 0.6), paint: (p) => p.fill(Col.mix(t.near, t.mid, 0.25)).facets({ axis: 'h', strength: 0.2 }) }));
    return { rows, wings, lip, canopy, air: o.air === false ? null : stage.ambient(o.air || (n ? 'fireflies' : 'leaves'), n ? { color: '#d8f0a0' } : { color: t.accent, n: 14 }), tone: t };
  },
  // on the water: wave rows rocking at four depths (act BETWEEN them), rocks at the sides
  sea(K, o, T) {
    const { flat, W, stage } = K, n = o.night, hz = K.horizon;
    const t = Object.assign(n ? { sky: ['#243f55', '#0c1626'], far: '#1f4a5c', mid: '#173a4b', near: '#0b1c2a', accent: '#bfe0d8', glow: '#9fc8d8' } : { sky: ['#d3a466', '#9ec0b8'], far: '#4f8f93', mid: '#35707a', near: '#173644', accent: '#e9e2c4', glow: '#f3dcaa' }, T);
    K.backcloth((p) => { p.gradient(t.sky[0], t.sky[1], 90).mottle({ c: [Col.light(t.sky[1], 0.25), Col.dark(t.sky[0], 0.2)], size: 1.2, a: 0.14 }).glow(-W * 0.15, hz + 2.5, 6, t.glow, n ? 0.25 : 0.5); for (let i = 0; i < 5; i++) p.band(hz + 0.4 + i * 0.5, hz + 0.5 + i * 0.5, t.glow, 0.12); if (n) p.scatter(80, (x, y, i, r) => p.star(x, y, 0.04 + r() * 0.06, '#dfe8f0', { n: 4, a: 0.7 })); });
    K.floor((p) => p.gradient(t.near, t.mid, 90).stripes({ angle: 0, w: 0.08, gap: 0.42, c: t.accent, a: 0.12 }).stripes({ angle: 3, w: 0.05, gap: 0.7, c: t.near, a: 0.4 }));
    // each row is a cut board of curling crests on a rocker: neighbours rock opposite ways and rise as the other falls
    const crest = (w, h, n) => { const pts = [[-w / 2, -2.5]], d = w / n, top = []; for (let k = 0; k < n; k++) { const x = -w / 2 + k * d; top.push([x, h * 0.35], [x + d * 0.5, h * 0.62], [x + d * 0.78, h], [x + d * 0.95, h * 0.8], [x + d * 0.86, h * 0.56]); } top.push([w / 2, h * 0.35]); return { shape: [...pts, [w / 2, -2.5], ...top.reverse()], top }; };
    const row = (z, y, c, i, h = 0.9) => { const cr = crest(W + 16, h, Math.round((W + 16) / (1.7 + i * 0.25))); return flat({ name: 'waves' + i, z, y, haze: z < 0, shape: cr.shape, rock: { x: (i % 2 ? -1 : 1) * (0.6 + i * 0.12), y: 0.18 + i * 0.04, rot: 0.6, period: 3.4 - i * 0.25, phase: i * 1.57 }, paint: (p) => p.gradient(Col.dark(c, 0.3), Col.light(c, 0.12), 90).facets({ axis: 'h', strength: 0.22 }).stripes({ angle: 0, w: 0.04, gap: 0.3, c: t.accent, a: 0.14 }).line(cr.top.map(([x, yy]) => [x, yy - 0.1]), 0.09, t.accent, 0.8).line(cr.top.map(([x, yy]) => [x, yy - 0.3]), 0.04, t.accent, 0.35) }); };
    const rows = [row(-6, 0.5, Col.light(t.far, 0.18), 0, 0.8), row(-3.8, 0.25, t.far, 1, 0.95), row(-1.6, 0, t.mid, 2, 1.05), row(1.9, -0.3, Col.mix(t.mid, t.near, 0.6), 3, 1.2)];
    const wings = o.wings === false ? [] : [-1, 1].map((s) => flat({ name: 'rocks', z: 1.5, x: s * (W / 2 + 0.6), y: -0.2, haze: false, seed: o.seed + s, shape: S.rough(S.peaks(5, 5.5 + s, 4, o.seed + 6 + s, -1.5, s * -0.5), 0.12, o.seed), paint: (p) => p.fill(Col.dark(t.near, 0.25)).facets({ strength: 0.35 }).stripes({ angle: 70 * s, w: 0.06, gap: 0.6, c: t.mid, a: 0.3 }) }));
    const sky = o.clouds === false ? [] : clouds(K, t, 3, o.seed, Col.mix(t.sky[1], t.accent, 0.35));
    return { rows, wings, lip: [rows[3]], clouds: sky, air: o.air ? stage.ambient(o.air) : null, tone: t };
  },
  // under the surface: light falling from above, weed swaying from the bed, rock arches, bubbles
  underwater(K, o, T) {
    const { flat, W, stage } = K, R = rng(o.seed), n = o.night, hz = K.horizon, H = K.H;
    const t = Object.assign(n ? { sky: ['#0e2a33', '#061218'], far: '#12363c', mid: '#0f2b33', near: '#071519', accent: '#d9805e', glow: '#6fbfb0' } : { sky: ['#1c5560', '#6fb5a8'], far: '#2a6a70', mid: '#1f5058', near: '#0c2a32', accent: '#d9805e', glow: '#c8f0d8' }, T);
    K.backcloth((p) => p.gradient(t.sky[0], t.sky[1], 90).rays({ x: W * 0.1, y: hz + H + 6, n: 30, c: t.glow, a: n ? 0.08 : 0.16, start: 215, sweep: 110, r: H * 2.4 }).mottle({ c: [Col.light(t.sky[1], 0.2), Col.dark(t.sky[0], 0.3)], size: 1.4, a: 0.16 }).glow(W * 0.05, hz + H, 7, t.glow, n ? 0.2 : 0.4));
    K.floor((p) => p.gradient(Col.mix(t.mid, '#c9b98a', 0.35), Col.mix(t.far, '#c9b98a', 0.25), 90).stripes({ angle: 5, w: 0.06, gap: 0.34, c: t.near, a: 0.22 }).stripes({ angle: -4, w: 0.04, gap: 0.5, c: t.glow, a: 0.14 }));
    const rows = [flat({ name: 'far reef', z: -6.3, shape: S.rough(S.peaks(W + 12, 5, 7, o.seed + 1, -1), 0.2, o.seed), paint: (p) => p.fill(t.far).facets({ strength: 0.25 }) }), flat({ name: 'reef', z: -3.8, shape: S.hill(W + 12, 2.2, o.seed + 2, 10, 0.7), paint: (p) => p.fill(t.mid).facets({ axis: 'h', strength: 0.3 }).dots({ r: 0.07, gap: 0.5, c: t.far, a: 0.5 }) })];
    const weed = (x, z, h, col, seed) => flat({ name: 'weed', z, x, haze: z < 0, seed, sway: { amp: 3 + R() * 2, period: 4 + R() * 3 }, pivot: 0, shape: [[-0.2, -0.6], [0.2, -0.6], [0.34, h * 0.25], [0.1, h * 0.5], [0.32, h * 0.75], [0, h], [-0.26, h * 0.78], [-0.06, h * 0.52], [-0.3, h * 0.27]], paint: (p) => p.fill(col).facets({ strength: 0.3 }).line([[0, -0.6], [0.05, h * 0.5], [0, h]], 0.05, Col.light(col, 0.3), 0.5) });
    const weeds = []; for (let i = 0; i < Math.round(W * 0.9); i++) { const z = [-5.2, -2.8, -1.8][i % 3]; weeds.push(weed(-W / 2 - 1 + R() * (W + 2), z, R.range(3, 7.5), Col.mix([t.far, t.mid, t.mid][i % 3], '#3f8a5a', 0.3), o.seed + 20 + i)); }
    const wings = o.wings === false ? [] : [-1, 1].map((s) => flat({ name: 'arch rock', z: 1.5, x: s * (W / 2 + 0.4), haze: false, seed: o.seed + s, shape: S.rough(s < 0 ? [[-3.5, -1.5], [2.2, -1.5], [1.6, 2.5], [0.7, 5.2], [1.3, 8.6], [2.6, 11.4], [4.4, H + 3], [-3.5, H + 3]] : [[-2.2, -1.5], [3.5, -1.5], [3.5, H + 3], [-4.4, H + 3], [-2.6, 11.4], [-1.3, 8.6], [-0.7, 5.2], [-1.6, 2.5]], 0.15, o.seed + 3), paint: (p) => p.fill(t.near).facets({ strength: 0.3 }).mottle({ c: [t.mid, Col.dark(t.near, 0.3)], size: 0.8, a: 0.3 }).scatter(10, (x, y, i, r) => p.circle(x, y, 0.12 + r() * 0.14, t.accent, 0.55)) }));
    const lip = o.lip === false ? [] : [flat({ name: 'coral', z: 2.05, x: -W * 0.24, y: -0.2, haze: false, shape: S.scallops(W * 0.4, 0.9, Math.max(4, Math.round(W * 0.45)), -0.8, 5), paint: (p) => p.fill(Col.mix(t.near, t.accent, 0.3)).facets({ axis: 'h', strength: 0.25 }).dots({ r: 0.05, gap: 0.26, c: t.near, a: 0.5 }) }), weed(W * 0.3, 2.0, 2.6, Col.dark(t.near, 0.1), o.seed + 90), weed(W * 0.36, 2.1, 1.8, t.near, o.seed + 91)];
    const fish = o.fish === false ? [] : shoal(K, t, o.fish ?? 6, o.seed);
    return { rows, weeds, fish, wings, lip, air: o.air === false ? null : stage.ambient(o.air || 'bubbles', { color: t.glow }), tone: t };
  },
  // indoors: a papered wall with a dado, floorboards, heavy drapes at the sides, a window to hang or light
  room(K, o, T) {
    const { flat, W, stage } = K, n = o.night, hz = K.horizon, H = K.H;
    const t = Object.assign(n ? { sky: ['#2a2238', '#1a1626'], far: '#3a2e4a', mid: '#2a2030', near: '#120e18', accent: '#c9a45a', glow: '#ffd08a' } : { sky: ['#7a5a48', '#9a7a5c'], far: '#5a3d33', mid: '#6a4a32', near: '#241812', accent: '#c9a45a', glow: '#ffe2a8' }, T);
    K.backcloth((p) => { p.gradient(t.sky[0], t.sky[1], 90).stripes({ angle: 90, w: 0.5, gap: 0.9, c: Col.dark(t.sky[0], 0.18), a: 0.5 }).diamonds({ size: [1.4, 2.2], c: t.accent, a: 0.1 }).mottle({ c: [Col.light(t.sky[1], 0.2), Col.dark(t.sky[0], 0.3)], size: 1.5, a: 0.12 }); p.band(hz - 1, hz + 2.6, t.far).band(hz + 2.6, hz + 2.85, t.accent, 0.8).band(hz + 2.3, hz + 2.4, Col.dark(t.far, 0.4)); p.clip([[-W * 2, hz - 1], [W * 2, hz - 1], [W * 2, hz + 2.3], [-W * 2, hz + 2.3]], () => p.stripes({ angle: 90, w: 0.07, gap: 1.3, c: Col.dark(t.far, 0.4), a: 0.7 })); p.glow(0, hz + 6, 6, t.glow, n ? 0.16 : 0.3); });
    K.floor((p) => p.gradient(Col.dark(t.mid, 0.3), t.mid, 90).stripes({ angle: 90, w: 0.05, gap: 0.9, c: Col.dark(t.mid, 0.5), a: 0.6 }).woodgrain({ angle: 90, a: 0.2 }));
    const win = o.window === false ? null : (() => { const x = o.windowX ?? W * 0.2, y = 5.2, lit = n ? '#6f8fb8' : t.glow; const pane = flat({ name: 'window light', z: -7.0, x, y, glow: true, edge: 'none', haze: false, shape: S.arch(2.6, 4.2, 'round'), paint: (p) => { p.gradient(Col.dark(lit, 0.2), lit, 90); if (n) p.circle(0.5, 3, 0.45, '#eef0d8').scatter(8, (px, py) => p.star(px, py, 0.07, '#eef0d8', { n: 4 })); } }); const fr = flat({ name: 'window', z: -6.9, x, y: y - 0.25, haze: false, shape: S.move(S.arch(3.1, 4.7, 'round'), 0, 0), holes: [S.move(S.arch(1.1, 3.6, 'square'), -0.65, 0.45), S.move(S.arch(1.1, 3.6, 'square'), 0.65, 0.45)], paint: (p) => p.fill(t.near).facets({ strength: 0.3 }) }); return { pane, frame: fr, bloom: K.glow({ z: -6.8, x, y: y + 2, r: 4.2, color: lit, opacity: n ? 0.22 : 0.3 }) }; })();
    const wings = o.wings === false ? [] : [-1, 1].map((s) => { const sh = [[-1.9, -1], [0.6, -1], [1.0, H * 0.22], [1.1, H * 0.42], [0.5, H * 0.5], [1.2, H * 0.62], [2.0, H * 0.85], [2.6, H + 3], [-1.9, H + 3]]; return flat({ name: 'drape', z: 1.6, x: s * (W / 2 + 0.5), haze: false, shape: s < 0 ? sh : S.mirror(sh), paint: (p) => p.fill(Col.mix(t.near, t.far, 0.5)).stripes({ angle: 90, w: 0.2, gap: 0.4, c: t.near, a: 0.55 }).stripes({ angle: 90, w: 0.08, gap: 0.5, c: Col.light(t.far, 0.25), a: 0.4, offset: 0.2 }).band(H * 0.47, H * 0.53, t.accent) }); });
    return { rows: [], wings, lip: [], window: win, air: o.air === false ? null : stage.ambient(o.air || 'dust'), tone: t };
  },
  // underground: a rock wall, teeth of stone above and below, pillars at the sides
  cave(K, o, T) {
    const { flat, W, stage } = K, hz = K.horizon, H = K.H;
    const t = Object.assign({ sky: ['#4a3f4c', '#231e28'], far: '#5c4f5e', mid: '#3d3442', near: '#16121a', accent: '#6fc0b0', glow: '#f0a868' }, T);
    K.backcloth((p) => p.gradient(t.sky[0], t.sky[1], 90).mottle({ c: [t.far, Col.dark(t.sky[1], 0.3)], size: 1.6, a: 0.4 }).stripes({ angle: 62, w: 0.1, gap: 1.6, c: t.far, a: 0.25 }).glow(0, hz + 4, 6, t.glow, 0.3));
    K.floor((p) => p.gradient(t.near, t.mid, 90).mottle({ c: [t.far, t.near], size: 0.9, a: 0.3 }));
    const rows = [flat({ name: 'far stones', z: -6, shape: S.peaks(W + 12, 4.5, 8, o.seed + 1, -1), paint: (p) => p.fill(t.far).facets({ strength: 0.3 }) }), flat({ name: 'stones', z: -3.2, shape: S.peaks(W + 12, 2.2, 10, o.seed + 2, -1), paint: (p) => p.fill(t.mid).facets({ strength: 0.32 }) }),
      flat({ name: 'far teeth', z: -5, y: H + 2.4, shape: flip(S.peaks(W + 12, 5, 9, o.seed + 3, -3)), paint: (p) => p.fill(t.far).facets({ strength: 0.28 }) }), flat({ name: 'teeth', z: 1.7, y: H + 1.4, haze: false, shape: flip(S.peaks(W + 10, 3.4, 8, o.seed + 4, -3)), paint: (p) => p.fill(t.near).facets({ strength: 0.25 }) })];
    const wings = o.wings === false ? [] : [-1, 1].map((s) => flat({ name: 'pillar', z: 1.5, x: s * (W / 2 + 0.8), haze: false, seed: o.seed + s, shape: S.rough([[-2.4, -1.5], [2.4, -1.5], [1.4, 3], [1.0, 6.5], [1.7, 10], [2.6, H + 3], [-2.6, H + 3], [-1.7, 10], [-1.0, 6.5], [-1.4, 3]], 0.18, o.seed + s), paint: (p) => p.fill(t.near).facets({ strength: 0.3 }).scatter(7, (x, y, i, r) => p.poly(S.ngon(6, 0.14 + r() * 0.12, r() * 60, x, y), t.accent, 0.6)) }));
    const lip = o.lip === false ? [] : [flat({ name: 'rubble', z: 2.05, x: -W * 0.3, y: -0.2, haze: false, shape: S.peaks(W * 0.36, 1.0, 5, o.seed + 6, -0.8), paint: (p) => p.fill(Col.dark(t.near, 0.1)).facets({ strength: 0.3 }) })];
    return { rows, wings, lip, air: o.air === false ? null : stage.ambient(o.air || 'dust', { color: t.glow }), torch: K.glow({ z: -2, x: -K.W * 0.18, y: 3.2, r: 3.4, color: t.glow, opacity: 0.45 }), tone: t };
  },
  // winter: drifts, pines carrying snow, a pale sky, flakes
  snow(K, o, T) {
    const { flat, W, stage } = K, R = rng(o.seed), n = o.night, hz = K.horizon;
    const t = Object.assign(n ? { sky: ['#30485e', '#101c30'], far: '#5a7388', mid: '#8fa5b5', near: '#16222e', accent: '#b5404a', glow: '#cfe0f0' } : { sky: ['#b9c9cc', '#8fb0bd'], far: '#a9bcc4', mid: '#d5dedd', near: '#2a3d4a', accent: '#b5404a', glow: '#fdeccb' }, T);
    K.backcloth((p) => { p.gradient(t.sky[0], t.sky[1], 90).mottle({ c: [Col.light(t.sky[0], 0.3), Col.dark(t.sky[1], 0.2)], size: 1.3, a: 0.14 }).glow(-W * 0.15, hz + 5, 6, t.glow, n ? 0.25 : 0.45); if (n) p.scatter(80, (x, y, i, r) => p.star(x, y, 0.04 + r() * 0.06, '#eef2f6', { n: 4, a: 0.7 })); });
    K.floor((p) => p.gradient(Col.dark(t.mid, 0.25), t.mid, 90).stripes({ angle: 5, w: 0.06, gap: 0.7, c: t.far, a: 0.3 }));
    const pine = (x, z, h, col, seed) => { const pts = [[-0.14, -0.6], [0.14, -0.6], [0.14, h * 0.12]]; const tiers = 4; for (let i = 0; i < tiers; i++) { const y0 = h * (0.12 + (i / tiers) * 0.8), w = h * 0.32 * (1 - i / (tiers + 0.6)); pts.push([w, y0], [w * 0.35, y0 + h * 0.2]); } pts.push([0, h]); for (let i = tiers - 1; i >= 0; i--) { const y0 = h * (0.12 + (i / tiers) * 0.8), w = h * 0.32 * (1 - i / (tiers + 0.6)); pts.push([-w * 0.35, y0 + h * 0.2], [-w, y0]); } pts.push([-0.14, h * 0.12]); return flat({ name: 'pine', z, x, haze: z < 0, seed, sway: { amp: 0.3, period: 6 + R() * 2 }, pivot: 0, shape: pts, paint: (p) => { p.fill(col).facets({ strength: 0.3 }); for (let i = 0; i < 4; i++) p.band(h * (0.3 + i * 0.2), h * (0.34 + i * 0.2), t.mid, 0.75); } }); };
    const rows = [flat({ name: 'far drifts', z: -6.3, shape: S.hill(W + 12, 3.6, o.seed + 1, 6, 0.4), paint: (p) => p.fill(t.far).facets({ axis: 'h', strength: 0.25 }) })];
    for (let i = 0; i < Math.round(W * 0.7); i++) rows.push(pine(-W / 2 - 1 + ((i + R()) / (W * 0.7)) * (W + 2), -5.6 + (i % 2) * 1.2, R.range(3, 5.5), Col.mix(t.near, t.far, 0.45), o.seed + 30 + i));
    rows.push(flat({ name: 'drifts', z: -3, shape: S.hill(W + 12, 1.5, o.seed + 2, 8, 0.45), paint: (p) => p.fill(Col.mix(t.far, t.mid, 0.6)).facets({ axis: 'h', strength: 0.25 }) }));
    const wings = o.wings === false ? [] : [-1, 1].map((s) => pine(s * (W / 2 + 0.6), 1.5, K.H + 1.5, t.near, o.seed + 50 + s));
    const lip = o.lip === false ? [] : [flat({ name: 'bank', z: 2.05, x: W * 0.25, y: -0.3, haze: false, shape: S.hill(W * 0.6, 0.9, o.seed + 5, 5, 0.4, -0.8), paint: (p) => p.fill(Col.mix(t.mid, t.near, 0.55)).facets({ axis: 'h', strength: 0.25 }) })];
    const sky = o.clouds === false ? [] : clouds(K, t, 2, o.seed, Col.mix(t.sky[1], t.mid, 0.6));
    return { rows, wings, lip, clouds: sky, air: o.air === false ? null : stage.ambient(o.air || 'snow'), tone: t };
  },
  // a street: a far skyline, a row of houses with lit windows, a lamp and a corner at the sides
  town(K, o, T) {
    const { flat, W, stage } = K, R = rng(o.seed), n = o.night, hz = K.horizon;
    const t = Object.assign(n ? { sky: ['#33405e', '#111a30'], far: '#28324a', mid: '#3a3348', near: '#0e101a', accent: '#f2c46a', glow: '#b8c8e8' } : { sky: ['#c99a5a', '#d9c08a'], far: '#9a7a5a', mid: '#8a5a44', near: '#2a1c18', accent: '#2f6b68', glow: '#f6e0a8' }, T);
    K.backcloth((p) => { p.gradient(t.sky[0], t.sky[1], 90).mottle({ c: [Col.light(t.sky[1], 0.25), Col.dark(t.sky[0], 0.2)], size: 1.2, a: 0.14 }).glow(W * 0.1, hz + 4, 6, t.glow, n ? 0.25 : 0.5); if (n) p.scatter(80, (x, y, i, r) => p.star(x, y, 0.04 + r() * 0.06, '#e6ecf6', { n: 4, a: 0.7 })); });
    K.floor((p) => p.gradient(Col.dark(t.mid, 0.4), Col.mix(t.mid, t.far, 0.5), 90).checker({ size: 0.55, c: t.near, a: 0.14, angle: 45 }));
    const skyline = [[-W / 2 - 6, -1], [W / 2 + 6, -1]]; for (let x = W / 2 + 6; x > -W / 2 - 6;) { const w = R.range(0.9, 1.8), h = R.range(2.6, 5.4), roof = R() < 0.6; skyline.push([x, h]); if (roof) skyline.push([x - w / 2, h + w * 0.6]); skyline.push([x - w, h]); x -= w; }
    const rows = [flat({ name: 'skyline', z: -6.4, shape: skyline, paint: (p) => { p.fill(t.far).facets({ strength: 0.2, axis: 'h' }); p.scatter(60, (x, y, i, r) => y < 2.4 && p.rect(x, y, 0.16, 0.24, n ? t.accent : Col.dark(t.far, 0.4), 0.7)); } })];
    const house = (x, z, w, h, col, seed) => { rows.push(flat({ name: 'house', z, x, seed, shape: [[-w / 2, -1], [w / 2, -1], [w / 2, h], [w / 2 + 0.2, h], [0, h + w * 0.55], [-w / 2 - 0.2, h], [-w / 2, h]], paint: (p) => { p.fill(col).facets({ strength: 0.3 }); p.clip([[-w, h], [w, h], [0, h + w * 0.6]], () => p.fill(Col.dark(col, 0.35)).scales({ r: 0.2, c: t.near, a: 0.5 })); p.rect(-0.3, -1, 0.6, 2.2, t.near, 0.9); for (const wx of [-w * 0.27, w * 0.27]) p.rect(wx - 0.24, h * 0.52, 0.48, 0.66, n ? t.accent : Col.dark(col, 0.5)); } })); if (n) for (const wx of [-w * 0.27, w * 0.27]) rows.push(K.glow({ z: z + 0.1, x: x + wx, y: h * 0.62, r: 0.9, color: t.accent, opacity: 0.4 })); };
    for (let i = 0, x = -W / 2 - 1; x < W / 2 + 1; i++) { const w = R.range(2.2, 3.2); house(x + w / 2, -4.2 + (i % 2) * 1.3, w, R.range(3, 4.6), Col.mix(t.mid, i % 2 ? t.far : t.accent, 0.25), o.seed + 40 + i); x += w * R.range(0.95, 1.25); }
    const wings = o.wings === false ? [] : [flat({ name: 'corner', z: 1.5, x: -(W / 2 + 1.1), haze: false, shape: [[-2.5, -1.5], [1.6, -1.5], [1.6, K.H + 3], [-2.5, K.H + 3]], paint: (p) => p.fill(t.near).facets({ strength: 0.2 }).stripes({ w: 0.05, gap: 0.5, c: Col.light(t.near, 0.2), a: 0.5 }) }), flat({ name: 'lamp', z: 1.4, x: W / 2 - 0.1, haze: false, sway: { amp: 0.3, period: 6 }, pivot: 0, shape: [[-0.1, -1], [0.1, -1], [0.08, 5.6], [0.4, 5.9], [0.46, 6.6], [0.22, 6.9], [-0.22, 6.9], [-0.46, 6.6], [-0.4, 5.9], [-0.08, 5.6]], paint: (p) => p.fill(t.near).facets({ strength: 0.25 }).poly([[-0.28, 6], [0.28, 6], [0.32, 6.6], [-0.32, 6.6]], '#ffe2a0') }), K.glow({ z: 1.5, x: W / 2 - 0.1, y: 6.3, r: 1.6, color: '#ffcf7a', opacity: n ? 0.7 : 0.3 })];
    const sky = o.clouds === false ? [] : clouds(K, t, 2, o.seed, Col.mix(t.sky[1], t.far, 0.4));
    return { rows, wings, lip: [], clouds: sky, air: o.air ? stage.ambient(o.air) : null, tone: t };
  },
  // aloft: cloud banks at every depth and no ground (puppets fly: place them with a y, walk: 'float')
  sky(K, o, T) {
    const { flat, W, stage } = K, R = rng(o.seed), n = o.night, hz = K.horizon;
    const t = Object.assign(n ? { sky: ['#2f3f66', '#0e1630'], far: '#44547a', mid: '#5f6f92', near: '#1c2440', accent: '#f0dca0', glow: '#c8d4f0' } : { sky: ['#e0b070', '#8fb8c0'], far: '#e6cfa6', mid: '#efe0c0', near: '#b98a66', accent: '#b5523a', glow: '#fbe6b4' }, T);
    K.backcloth((p) => { p.gradient(t.sky[0], t.sky[1], 90).mottle({ c: [Col.light(t.sky[1], 0.25), Col.dark(t.sky[0], 0.15)], size: 1.3, a: 0.12 }).rays({ x: -W * 0.2, y: hz + 6, n: 26, c: t.glow, a: 0.1 }).glow(-W * 0.2, hz + 6, 6, t.glow, 0.45); if (n) p.scatter(110, (x, y, i, r) => p.star(x, y, 0.04 + r() * 0.07, '#eef0fa', { n: 4, a: 0.75 })); });
    K.floor((p) => p.gradient(t.near, t.mid, 90).mottle({ c: [t.far, t.near], size: 1.2, a: 0.3 }));
    const bank = (z, y, h, col, i) => flat({ name: 'cloud bank', z, y, haze: z < 0, shape: S.scallops(W + 14, h, Math.round((W + 14) / 2.6), -3, 7), rock: { x: (i % 2 ? -1 : 1) * 0.9, y: 0.1, period: 8 + i * 2, phase: i * 1.7 }, paint: (p) => p.fill(col).facets({ axis: 'h', strength: 0.22 }).stripes({ w: 0.05, gap: 0.45, c: Col.dark(col, 0.25), a: 0.25 }) });
    const rows = [bank(-6.2, 0.6, 1.5, t.far, 0), bank(-3.4, 0.2, 1.3, Col.mix(t.far, t.mid, 0.6), 1), bank(-1.6, -0.2, 1.1, t.mid, 2)];
    for (let i = 0; i < 4; i++) rows.push(flat({ name: 'cloud', z: -6.6 + i * 0.9, x: -W / 2 + 1 + ((i * 0.37 + 0.1) % 1) * (W - 2), y: 6 + R() * 5, hang: true, sway: { amp: 0.6, period: 6 + i }, shape: S.cloud(2.4 + R() * 1.6, 0.9, o.seed + i, 3 + (i % 2)), paint: (p) => p.fill(t.mid).facets({ axis: 'h', strength: 0.25 }) }));
    const lip = o.lip === false ? [] : [bank(1.9, -0.5, 1.3, t.near, 3)];
    return { rows, wings: [], lip, air: o.air ? stage.ambient(o.air) : n ? stage.ambient('stars', { n: 20 }) : null, tone: t };
  },
};

/** build a place into the current set. Returns its handles. */
export function place(K, kind, o = {}) {
  const fn = PLACES[kind];
  if (!fn) throw new Error(`unknown place "${kind}" (have: ${Object.keys(PLACES).join(', ')})`);
  // the nearest layer is a plain dark silhouette: no raw cut rim on it
  const K2 = Object.create(K); K2.flat = (f) => K.flat(f.z >= 1.4 && f.edge == null && !f.glow ? { ...f, edge: 'none' } : f);
  return fn(K2, { seed: 1, ...o }, o.tone || {});
}
