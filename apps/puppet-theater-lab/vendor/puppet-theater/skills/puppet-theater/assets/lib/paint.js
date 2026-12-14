// Puppet Theater (c) 2026 nqkane, https://github.com/nqkane. MIT License, see LICENSE.
// paint.js — the material of the puppet theater: outlines, painted prints, and cut pieces.
//
// Everything on stage is a PIECE: a flat sheet (thin plywood / heavy card) cut along an outline,
// painted on its face, with a real cut edge. A piece is
//     outline (points, units, y up)  +  paint(p) (a Painter drawing inside the outline)
// and piece() turns that into an extruded mesh with a canvas texture.
//
// Exports: rng, hash, Col, S (shape helpers), Painter, piece, glowDisc, stringMesh.

import * as THREE from 'three';

// ------------------------------------------------------------------ random
export function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed = 1) {
  let a = (typeof seed === 'string' ? hash(seed) : seed >>> 0) || 1;
  const f = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(f.range(lo, hi + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

// ------------------------------------------------------------------ colour
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function parse(c) {
  if (Array.isArray(c)) return c;
  if (c[0] === '#') {
    let h = c.slice(1);
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = c.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map(Number) : [0, 0, 0];
}
const hex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function fromHsl([h, s, l]) {
  const f = (p, q, t) => {
    t = (t + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
}
/** Colour helpers. Colours are '#rrggbb' strings. Light mixes toward a warm cream, dark toward a warm ink: never to
 *  pure white or black (those read as digital, not as paint on wood). */
export const Col = {
  mix(a, b, t) { const A = parse(a), B = parse(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); },
  light(c, t = 0.25) { return Col.mix(c, '#fff1cf', t); },
  dark(c, t = 0.25) { return Col.mix(c, '#150d12', t); },
  a(c, alpha) { const [r, g, b] = parse(c); return `rgba(${r},${g},${b},${alpha})`; },
  hue(c, deg) { const h = toHsl(parse(c)); h[0] = (h[0] + deg / 360 + 1) % 1; return hex(fromHsl(h)); },
  sat(c, k) { const h = toHsl(parse(c)); h[1] = clamp01(h[1] * k); return hex(fromHsl(h)); },
  /** three values of one hue: [dark, mid, light] */
  ramp(c, spread = 0.28) { return [Col.dark(c, spread), c, Col.light(c, spread)]; },
};

// ------------------------------------------------------------------ shapes
// Outlines are arrays of [x, y] in stage units, y up, counter-clockwise. (0,0) is the piece's PIVOT: the point it
// is jointed, hung or stood by. The style is WHITTLED: prefer chamfers and straight cuts to smooth curves.
const TAU = Math.PI * 2;
const rad = (d) => (d * Math.PI) / 180;
export const S = {
  rect(w, h, cx = 0, cy = 0) { return [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]]; },
  /** a rectangle with cut corners (c = chamfer size, or [bottomLeft, bottomRight, topRight, topLeft]) */
  chamfer(w, h, c = 0.15, cx = 0, cy = 0) {
    const k = Array.isArray(c) ? c : [c, c, c, c];
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, o = [];
    k[0] ? o.push([x0, y0 + k[0]], [x0 + k[0], y0]) : o.push([x0, y0]);
    k[1] ? o.push([x1 - k[1], y0], [x1, y0 + k[1]]) : o.push([x1, y0]);
    k[2] ? o.push([x1, y1 - k[2]], [x1 - k[2], y1]) : o.push([x1, y1]);
    k[3] ? o.push([x0 + k[3], y1], [x0, y1 - k[3]]) : o.push([x0, y1]);
    return o;
  },
  ngon(n, r, rotDeg = 0, cx = 0, cy = 0) {
    const o = [];
    for (let i = 0; i < n; i++) { const a = rad(rotDeg) + (i / n) * TAU; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return o;
  },
  circle(r, cx = 0, cy = 0, n = 28) { return S.ngon(n, r, 0, cx, cy); },
  ellipse(rx, ry, cx = 0, cy = 0, n = 28) { return S.ngon(n, 1, 0, 0, 0).map(([x, y]) => [cx + x * rx, cy + y * ry]); },
  star(points, r1, r2, rotDeg = 90, cx = 0, cy = 0) {
    const o = [];
    for (let i = 0; i < points * 2; i++) {
      const a = rad(rotDeg) + (i / (points * 2)) * TAU, r = i % 2 ? r2 : r1;
      o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return o;
  },
  /** a limb segment hanging DOWN from its pivot (0,0) to (0,-len): w0 wide at the pivot, w1 at the far end. */
  limb(len, w0 = 0.34, w1 = 0.24, over = 0.14) {
    const a = w0 / 2, b = w1 / 2, c0 = a * 0.55, c1 = b * 0.55;
    return [[-a, 0], [-b, -len], [-b + c1, -len - over], [b - c1, -len - over], [b, -len], [a, 0], [a - c0, over], [-a + c0, over]];
  },
  /** a soft organic lump: n points on a wobbly circle */
  blob(r, seed = 1, n = 9, jitter = 0.22, cx = 0, cy = 0) {
    const R = rng(seed), o = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = r * (1 + R.range(-jitter, jitter)); o.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]); }
    return o;
  },
  /** a ground-row silhouette: flat base at y=0 from -w/2..w/2, lumpy top around height h. base < 0 extends below. */
  hill(w, h, seed = 1, bumps = 5, rough = 0.35, base = -1) {
    const R = rng(seed), o = [[-w / 2, base], [w / 2, base]];
    for (let i = bumps; i >= 0; i--) {
      const x = -w / 2 + (i / bumps) * w;
      const y = h * (1 - rough + R() * rough) * (0.55 + 0.45 * Math.sin((i / bumps) * Math.PI));
      o.push([x, Math.max(0.05, y)]);
    }
    return o;
  },
  /** jagged peaks (mountains, flames, grass tufts, icicles upside down) */
  peaks(w, h, n = 6, seed = 1, base = -1, lean = 0) {
    const R = rng(seed), o = [[-w / 2, base], [w / 2, base], [w / 2, 0]];
    for (let i = n - 1; i >= 0; i--) {
      const x0 = -w / 2 + ((i + 1) / n) * w, x1 = -w / 2 + (i / n) * w, xm = (x0 + x1) / 2 + lean * (w / n);
      o.push([xm + R.range(-0.15, 0.15) * (w / n), h * R.range(0.55, 1)]);
      o.push([x1, h * R.range(0, 0.18)]);
    }
    return o;
  },
  /** a row of scallops along the TOP edge (waves, clouds from below, shingles); flat base. */
  scallops(w, h, n = 6, base = -1, steps = 6, sharp = false) {
    const o = [[-w / 2, base], [w / 2, base]];
    for (let i = n - 1; i >= 0; i--) {
      const xa = -w / 2 + ((i + 1) / n) * w, xb = -w / 2 + (i / n) * w;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, x = xa + (xb - xa) * t;
        const y = sharp ? h * (1 - Math.abs(Math.cos(t * Math.PI))) : h * Math.sin(t * Math.PI);
        o.push([x, y]);
      }
    }
    return o;
  },
  /** a wave row: crests that curl one way; flat base. Use several rows rocking out of phase. */
  waves(w, h, n = 5, base = -1.5) {
    const o = [[-w / 2, base], [w / 2, base]];
    for (let i = n - 1; i >= 0; i--) {
      const xa = -w / 2 + ((i + 1) / n) * w, L = w / n;
      o.push([xa, h * 0.18], [xa - L * 0.25, h * 0.5], [xa - L * 0.42, h], [xa - L * 0.6, h * 0.78], [xa - L * 0.5, h * 0.55], [xa - L * 0.78, h * 0.2]);
    }
    o.push([-w / 2, h * 0.18]);
    return o;
  },
  cloud(w, h, seed = 1, lobes = 4) {
    const R = rng(seed), o = [[-w / 2, 0], [w / 2, 0]];
    for (let i = lobes - 1; i >= 0; i--) {
      const cx = -w / 2 + ((i + 0.5) / lobes) * w, rx = (w / lobes) * 0.62, ry = h * R.range(0.6, 1);
      for (let k = 0; k <= 5; k++) { const a = (k / 5) * Math.PI; o.push([cx + Math.cos(a) * rx, Math.sin(a) * ry]); }
    }
    return o;
  },
  crescent(r, bite = 0.55, n = 16) {
    const o = [];
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; o.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let i = n; i >= 0; i--) { const a = -Math.PI / 2 + (i / n) * Math.PI; o.push([Math.cos(a) * r * (1 - bite) - r * 0.02, Math.sin(a) * r]); }
    return o.slice(0, -1).filter((p, i, arr) => i === 0 || Math.hypot(p[0] - arr[i - 1][0], p[1] - arr[i - 1][1]) > 1e-4);
  },
  gear(teeth, r1, r2, cx = 0, cy = 0) {
    const o = [];
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * TAU, d = TAU / teeth;
      for (const [t, r] of [[0.05, r2], [0.3, r1], [0.7, r1], [0.95, r2]]) o.push([cx + Math.cos(a + d * t) * r, cy + Math.sin(a + d * t) * r]);
    }
    return o.map((_, i, arr) => arr[(i + 1) % arr.length]);
  },
  /** a leaf / flame / feather / fish body pointing UP from (0,0) to (0,len) */
  leaf(len, w, tip = 0.62) { return [[0, 0], [w / 2, len * (1 - tip)], [w * 0.28, len * 0.82], [0, len], [-w * 0.28, len * 0.82], [-w / 2, len * (1 - tip)]]; },
  heart(r) { return [[0, -r], [r * 0.95, -r * 0.05], [r, r * 0.45], [r * 0.6, r * 0.85], [r * 0.2, r * 0.8], [0, r * 0.5], [-r * 0.2, r * 0.8], [-r * 0.6, r * 0.85], [-r, r * 0.45], [-r * 0.95, -r * 0.05]]; },
  /** the stage opening itself: floor line y=0, sides to `spring`, then the arch. kinds: round, pointed, square, scallop */
  arch(w, h, kind = 'round', n = 20) {
    const a = w / 2, o = [[-a, 0], [a, 0]];
    if (kind === 'square') { const c = Math.min(0.9, w * 0.1); o.push([a, h - c], [a - c, h], [-a + c, h], [-a, h - c]); return o; }
    if (kind === 'pointed') {
      const rise = Math.min(h * 0.42, w * 0.8), sy = h - rise;
      for (let i = 0; i <= n; i++) { const t = i / n; o.push([a * Math.cos((t * Math.PI) / 2) ** 0.85, sy + rise * Math.sin((t * Math.PI) / 2) ** 1.25]); }
      for (let i = n - 1; i >= 0; i--) { const t = i / n; o.push([-a * Math.cos((t * Math.PI) / 2) ** 0.85, sy + rise * Math.sin((t * Math.PI) / 2) ** 1.25]); }
      return o;
    }
    if (kind === 'scallop') {
      const lobes = 5, rise = Math.min(h * 0.3, a), sy = h - rise;
      o.push([a, sy]);
      for (let L = 0; L < lobes; L++) {
        const a0 = (L / lobes) * Math.PI, a1 = ((L + 1) / lobes) * Math.PI;
        for (let k = 1; k <= 5; k++) {
          const t = k / 5, ang = a0 + (a1 - a0) * t, bump = 1 + 0.085 * Math.sin(t * Math.PI);
          o.push([a * Math.cos(ang) * bump, sy + rise * Math.sin(ang) * bump]);
        }
      }
      return o;
    }
    const rise = Math.min(h * 0.36, a), sy = h - rise;
    for (let i = 0; i <= n; i++) { const ang = (i / n) * Math.PI; o.push([a * Math.cos(ang), sy + rise * Math.sin(ang)]); }
    return o;
  },
  // ---- transforms (all return new arrays)
  move(p, dx = 0, dy = 0) { return p.map(([x, y]) => [x + dx, y + dy]); },
  scale(p, sx = 1, sy = sx) { const o = p.map(([x, y]) => [x * sx, y * sy]); return sx * sy < 0 ? o.reverse() : o; },
  rot(p, deg) { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return p.map(([x, y]) => [x * c - y * s, x * s + y * c]); },
  mirror(p) { return p.map(([x, y]) => [-x, y]).reverse(); },
  /** mirror a half outline (points from bottom to top along the RIGHT side, x >= 0) into a full symmetric shape */
  sym(half) { return half.concat(half.slice().reverse().filter(([x]) => Math.abs(x) > 1e-6).map(([x, y]) => [-x, y])); },
  /** Chaikin corner cutting: 1 pass softens, 2 rounds. Whittled shapes rarely want more than 1. */
  smooth(p, iters = 1) {
    let o = p;
    for (let k = 0; k < iters; k++) {
      const q = [];
      for (let i = 0; i < o.length; i++) {
        const a = o[i], b = o[(i + 1) % o.length];
        q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      o = q;
    }
    return o;
  },
  /** add a little hand-cut wobble to an outline */
  rough(p, amt = 0.03, seed = 1) { const R = rng(seed); return p.map(([x, y]) => [x + R.range(-amt, amt), y + R.range(-amt, amt)]); },
  bbox(p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  },
  area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length]; a += x0 * y1 - x1 * y0; } return a / 2; },
};

// ------------------------------------------------------------------ expressions
/** Named feelings for Painter.face(). eyes: open | wide | half | squint | closed | happy | wink. brow: [lift, tilt]
 *  (tilt + = inner ends up: worried, sad; - = inner ends down: angry). mouth: smile | grin | frown | flat | smirk |
 *  wavy | o | gasp | grit. Add your own: EXPRESSIONS.dizzy = { eyes: 'squint', brow: [0.3, 0.4], mouth: 'wavy' }. */
export const EXPRESSIONS = {
  neutral: { eyes: 'open', brow: [0, 0], mouth: 'flat' },
  happy: { eyes: 'open', brow: [0.25, 0.15], mouth: 'smile', blush: true },
  joy: { eyes: 'happy', brow: [0.5, 0.2], mouth: 'grin', blush: true },
  sad: { eyes: 'half', brow: [0.1, 0.9], mouth: 'frown', look: [0, -0.8], tear: true },
  surprised: { eyes: 'wide', brow: [0.9, 0.1], mouth: 'o' },
  scared: { eyes: 'wide', brow: [0.7, 0.8], mouth: 'gasp', sweat: true },
  angry: { eyes: 'squint', brow: [-0.45, -1.0], mouth: 'grit' },
  worried: { eyes: 'open', brow: [0.3, 0.8], mouth: 'wavy', look: [0.5, -0.3], sweat: true },
  sleepy: { eyes: 'half', brow: [-0.1, 0.2], mouth: 'flat', look: [0, -1] },
  asleep: { eyes: 'closed', brow: [0, 0.2], mouth: 'o' },
  smug: { eyes: 'half', brow: [0.2, -0.3], mouth: 'smirk', look: [0.7, 0] },
  wink: { eyes: 'wink', brow: [0.3, 0.1], mouth: 'smirk', blush: true },
};

// ------------------------------------------------------------------ painter
let _noise = null;
function noiseTile() {
  if (_noise) return _noise;
  const n = 192, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), id = x.createImageData(n, n), R = rng(77);
  for (let i = 0; i < n * n; i++) {
    const v = R() < 0.5 ? 0 : 255, a = R() ** 2.2 * 120;
    id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = a;
  }
  x.putImageData(id, 0, 0);
  // a few long fibres
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = R() < 0.5 ? 'rgba(255,240,210,0.16)' : 'rgba(30,15,10,0.16)'; x.lineWidth = R.range(0.5, 1.4);
    const px = R() * n, py = R() * n, a = R.range(-0.25, 0.25) + Math.PI / 2;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * R.range(10, 40), py + Math.sin(a) * R.range(10, 40)); x.stroke();
  }
  return (_noise = c);
}

/**
 * Painter: draws inside one piece's outline, in the piece's own units (y up, same coordinates as the outline).
 * Every call is clipped to the silhouette. Methods return `this`, so prints chain:
 *     p.fill('#a33').facets().diamonds({ size: [0.3, 0.5], c: '#e9c46a', a: 0.6 }).band(-0.1, 0.05, '#222')
 * Order = the order paint goes on: base, facets (the carved planes), ornament, then details on top.
 */
export class Painter {
  constructor(ctx, box, ppu, seed, pal) {
    this.ctx = ctx; this.box = box; this.ppu = ppu; this.R = rng(seed); this.seed = seed; this.pal = pal || {};
    this.base = '#888888';
  }
  get x0() { return this.box.x0; } get x1() { return this.box.x1; } get y0() { return this.box.y0; } get y1() { return this.box.y1; }
  get w() { return this.box.w; } get h() { return this.box.h; } get cx() { return this.box.cx; } get cy() { return this.box.cy; }
  /** point at fractions of the bounding box: at(0,0) bottom-left, at(1,1) top-right */
  at(fx, fy) { return [this.x0 + this.w * fx, this.y0 + this.h * fy]; }
  _path(pts) { const c = this.ctx; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
  _set(c, a = 1) { this.ctx.fillStyle = c; this.ctx.strokeStyle = c; this.ctx.globalAlpha = a; }
  _done() { this.ctx.globalAlpha = 1; return this; }
  _rotated(angle, fn) {
    const c = this.ctx, L = Math.hypot(this.w, this.h) * 0.75 + 0.5;
    c.save(); c.translate(this.cx, this.cy); c.rotate(rad(angle)); fn(L); c.restore();
  }

  fill(c) { this.base = c; this._set(c); this.ctx.fillRect(this.x0 - 1, this.y0 - 1, this.w + 2, this.h + 2); return this._done(); }
  /** linear gradient across the piece; angle 90 = c0 at the bottom to c1 at the top, 0 = left to right. stops optional. */
  gradient(c0, c1, angle = 90, mid) {
    const a = rad(angle), dx = Math.cos(a), dy = Math.sin(a), L = (Math.abs(dx) * this.w + Math.abs(dy) * this.h) / 2;
    const g = this.ctx.createLinearGradient(this.cx - dx * L, this.cy - dy * L, this.cx + dx * L, this.cy + dy * L);
    g.addColorStop(0, c0); if (mid) g.addColorStop(0.5, mid); g.addColorStop(1, c1);
    this.ctx.fillStyle = g; this.ctx.fillRect(this.x0 - 1, this.y0 - 1, this.w + 2, this.h + 2); return this._done();
  }
  /** soft radial light (a painted glow, a blush, a pool of lamplight) */
  glow(x, y, r, c, a = 0.6) {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, Col.a(c, a)); g.addColorStop(0.55, Col.a(c, a * 0.45)); g.addColorStop(1, Col.a(c, 0));
    this.ctx.fillStyle = g; this.ctx.fillRect(x - r, y - r, r * 2, r * 2); return this._done();
  }
  poly(pts, c, a = 1) { this._set(c, a); this._path(pts); this.ctx.fill(); return this._done(); }
  circle(x, y, r, c, a = 1) { this._set(c, a); this.ctx.beginPath(); this.ctx.arc(x, y, r, 0, TAU); this.ctx.fill(); return this._done(); }
  ellipse(x, y, rx, ry, c, a = 1, rot = 0) { this._set(c, a); this.ctx.beginPath(); this.ctx.ellipse(x, y, rx, ry, rad(rot), 0, TAU); this.ctx.fill(); return this._done(); }
  ring(x, y, r, w, c, a = 1) { this._set(c, a); this.ctx.lineWidth = w; this.ctx.beginPath(); this.ctx.arc(x, y, r, 0, TAU); this.ctx.stroke(); return this._done(); }
  arc(x, y, r, a0, a1, w, c, a = 1) { this._set(c, a); this.ctx.lineWidth = w; this.ctx.lineCap = 'butt'; this.ctx.beginPath(); this.ctx.arc(x, y, r, rad(a0), rad(a1)); this.ctx.stroke(); return this._done(); }
  /** an open stroke through points. Keep w >= ~0.03: hairlines vanish at stage distance. */
  line(pts, w, c, a = 1) {
    this._set(c, a); const k = this.ctx; k.lineWidth = w; k.lineJoin = 'miter'; k.lineCap = 'butt';
    k.beginPath(); pts.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.stroke(); return this._done();
  }
  rect(x, y, w, h, c, a = 1) { this._set(c, a); this.ctx.fillRect(x, y, w, h); return this._done(); }
  /** horizontal band between two heights */
  band(y0, y1, c, a = 1) { return this.rect(this.x0 - 1, Math.min(y0, y1), this.w + 2, Math.abs(y1 - y0), c, a); }
  /** vertical band between two x positions */
  vband(x0, x1, c, a = 1) { return this.rect(Math.min(x0, x1), this.y0 - 1, Math.abs(x1 - x0), this.h + 2, c, a); }
  star(x, y, r, c, { n = 5, inner = 0.45, rot = 90, a = 1 } = {}) { return this.poly(S.star(n, r, r * inner, rot, x, y), c, a); }

  /**
   * THE look: carved planes. Straight cuts split the face into a lit plane (toward the key light, upper left),
   * a shade plane (away from it) and a couple of small chips. Call right after fill(), before ornament.
   *   light / dark  colours (default: base lightened / darkened)
   *   strength      0..1 how far the planes depart from the base (0.5)
   *   chips         small extra facets (2)
   *   axis          'auto' | 'v' | 'h': split along the long axis by default
   */
  facets({ light, dark, strength = 0.5, chips = 2, axis = 'auto', seed } = {}) {
    const R = seed != null ? rng(seed) : this.R, c = this.ctx;
    const L = light || Col.light(this.base, 0.42), D = dark || Col.dark(this.base, 0.42);
    const vertical = axis === 'auto' ? this.h >= this.w * 0.9 : axis === 'v';
    const big = (this.w + this.h) * 2 + 2;
    const half = (px, py, normalDeg, col, alpha) => {
      c.save(); c.translate(px, py); c.rotate(rad(normalDeg)); this._set(col, alpha); c.fillRect(0, -big, big, big * 2); c.restore(); c.globalAlpha = 1;
    };
    if (vertical) {
      half(this.x0 + this.w * R.range(0.26, 0.4), this.cy, 180 + R.range(-14, 14), L, strength * 0.75);
      half(this.x0 + this.w * R.range(0.62, 0.76), this.cy, R.range(-14, 14), D, strength * 0.8);
    } else {
      half(this.cx, this.y0 + this.h * R.range(0.6, 0.74), 90 + R.range(-10, 10), L, strength * 0.75);
      half(this.cx, this.y0 + this.h * R.range(0.24, 0.38), 270 + R.range(-10, 10), D, strength * 0.8);
    }
    for (let i = 0; i < chips; i++) {
      const top = R() < 0.5, left = R() < 0.5;
      const px = left ? this.x0 + this.w * R.range(0.05, 0.3) : this.x1 - this.w * R.range(0.05, 0.3);
      const py = top ? this.y1 - this.h * R.range(0.05, 0.25) : this.y0 + this.h * R.range(0.05, 0.25);
      const ang = (top ? (left ? 135 : 45) : left ? 225 : 315) + R.range(-25, 25);
      half(px, py, ang, top === left || top ? L : D, strength * (top ? 0.5 : 0.55));
    }
    return this;
  }
  /** one straight carved plane you place yourself: everything on the `normalDeg` side of the point is tinted. */
  plane(x, y, normalDeg, c, a = 0.5) {
    const k = this.ctx, big = (this.w + this.h) * 2 + 2;
    k.save(); k.translate(x, y); k.rotate(rad(normalDeg)); this._set(c, a); k.fillRect(0, -big, big, big * 2); k.restore(); return this._done();
  }

  // ---- ornament prints (bold, countable; they should CONTRAST with the base)
  stripes({ w = 0.12, gap = 0.12, angle = 0, c = '#000', a = 1, offset = 0 } = {}) {
    this._set(c, a);
    this._rotated(angle, (L) => { for (let y = -L + offset; y < L; y += w + gap) this.ctx.fillRect(-L, y, L * 2, w); });
    return this._done();
  }
  /** harlequin lozenges. size [w, h]; fills every other diamond with c (and the rest with c2 if given) */
  diamonds({ size = [0.3, 0.5], c = '#000', c2 = null, a = 1, angle = 0, ox = 0, oy = 0 } = {}) {
    const [dw, dh] = size;
    this._rotated(angle, (L) => {
      for (let j = Math.floor(-L / dh) - 1; j * dh < L; j++)
        for (let i = Math.floor(-L / dw) - 1; i * dw < L; i++) {
          const x = i * dw + ox, y = j * dh + oy;
          const draw = (cx, cy, col) => { this._set(col, a); this._path([[cx, cy - dh / 2], [cx + dw / 2, cy], [cx, cy + dh / 2], [cx - dw / 2, cy]]); this.ctx.fill(); };
          draw(x, y, c); if (c2) draw(x + dw / 2, y + dh / 2, c2);
        }
    });
    return this._done();
  }
  checker({ size = 0.3, c = '#000', a = 1, angle = 0 } = {}) {
    this._set(c, a);
    this._rotated(angle, (L) => {
      const n = Math.ceil(L / size);
      for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) if ((i + j) & 1) this.ctx.fillRect(i * size, j * size, size, size);
    });
    return this._done();
  }
  dots({ r = 0.05, gap = 0.25, c = '#000', a = 1, stagger = true, angle = 0 } = {}) {
    this._set(c, a);
    this._rotated(angle, (L) => {
      let row = 0;
      for (let y = -L; y < L; y += gap * (stagger ? 0.866 : 1), row++)
        for (let x = -L + (stagger && row % 2 ? gap / 2 : 0); x < L; x += gap) { this.ctx.beginPath(); this.ctx.arc(x, y, r, 0, TAU); this.ctx.fill(); }
    });
    return this._done();
  }
  /** overlapping scallop rows: fish scales, feathers, roof shingles, chain mail. Drawn as outlined arcs. */
  scales({ r = 0.16, c = '#000', a = 0.6, w = 0.03, fill = null, up = false } = {}) {
    const k = this.ctx; k.lineWidth = w;
    let row = 0;
    for (let y = this.y1 + r; y > this.y0 - r; y -= r * 0.9, row++)
      for (let x = this.x0 - r + (row % 2 ? r : 0); x < this.x1 + r; x += r * 2) {
        k.beginPath(); k.arc(x, y, r, up ? 0 : Math.PI, up ? Math.PI : TAU);
        if (fill) { this._set(fill, a * 0.5); k.fill(); }
        this._set(c, a); k.stroke();
      }
    return this._done();
  }
  /** a zigzag band (a collar, a crown edge, a hem) between y and y+h */
  zigzag({ y = 0, h = 0.15, period = 0.2, c = '#000', a = 1, x0 = this.x0 - 0.2, x1 = this.x1 + 0.2 } = {}) {
    const pts = [[x0, y]];
    for (let x = x0, i = 0; x <= x1 + period; x += period / 2, i++) pts.push([x, y + (i % 2 ? h : 0)]);
    pts.push([x1 + period, y]);
    return this.poly(pts, c, a);
  }
  /** paint only inside a sub-region: p.clip(points, () => p.stripes(...)). Regions nest. */
  clip(pts, fn) { const k = this.ctx; k.save(); this._path(pts); k.clip(); fn(this); k.restore(); return this._done(); }
  /** stamp another outline, filled (a patch, a lapel, a window): same as poly but reads better in a recipe */
  patch(pts, c, a = 1) { return this.poly(pts, c, a); }
  /** wood grain: long, slightly wavy lines (plus an occasional knot). The quiet texture under everything wooden. */
  woodgrain({ c, a = 0.22, n, angle = 90, wobble = 0.03, w = 0.022, knots = 0 } = {}) {
    const col = c || Col.dark(this.base, 0.5), R = rng(this.seed + 11), k = this.ctx;
    this._rotated(angle, (L) => {
      const lines = n || Math.max(4, Math.round((L * 2) / 0.13));
      this._set(col, a); k.lineWidth = w;
      for (let i = 0; i < lines; i++) {
        const y = -L + ((i + R.range(-0.3, 0.3)) / lines) * L * 2, ph = R() * 9, f = R.range(1.5, 4);
        k.beginPath();
        for (let x = -L; x <= L; x += 0.12) { const yy = y + Math.sin(x * f + ph) * wobble; x === -L ? k.moveTo(x, yy) : k.lineTo(x, yy); }
        k.stroke();
      }
      for (let i = 0; i < knots; i++) {
        const kx = R.range(-L * 0.5, L * 0.5), ky = R.range(-L * 0.5, L * 0.5);
        for (let r = 0.03; r < 0.12; r += 0.03) { k.beginPath(); k.ellipse(kx, ky, r * 1.8, r, 0, 0, TAU); k.stroke(); }
      }
    });
    return this._done();
  }
  /** sunburst wedges from a point: the toy-theatre backdrop and floor classic */
  rays({ x = this.cx, y = this.y0, n = 14, c = '#000', a = 0.3, r, start = 0, sweep = 360 } = {}) {
    const R0 = r || Math.hypot(this.w, this.h) * 1.2, k = this.ctx, step = sweep / n;
    this._set(c, a);
    for (let i = 0; i < n; i += 2) {
      const a0 = rad(start + i * step), a1 = rad(start + (i + 1) * step);
      k.beginPath(); k.moveTo(x, y); k.lineTo(x + Math.cos(a0) * R0, y + Math.sin(a0) * R0); k.lineTo(x + Math.cos(a1) * R0, y + Math.sin(a1) * R0); k.closePath(); k.fill();
    }
    return this._done();
  }
  /** concentric rings (targets, ripples, tree rings, a turned-wood look) */
  rings({ x = this.cx, y = this.cy, r = 1, n = 4, c = '#000', a = 0.5, w } = {}) {
    for (let i = 1; i <= n; i++) this.ring(x, y, (r * i) / n, w || (r / n) * 0.42, c, a);
    return this;
  }
  spiral({ x = this.cx, y = this.cy, r = 0.4, turns = 2.5, w = 0.05, c = '#000', a = 1, dir = 1 } = {}) {
    const k = this.ctx; this._set(c, a); k.lineWidth = w; k.lineCap = 'round'; k.beginPath();
    for (let t = 0; t <= 1.001; t += 0.02) { const ang = t * turns * TAU * dir, rr = r * t; t === 0 ? k.moveTo(x, y) : k.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); }
    k.stroke(); return this._done();
  }
  /** blotchy painted cloth: jittered hex cells in a few close colours. For backcloths and big quiet areas. */
  mottle({ c = ['#000'], size = 0.6, a = 0.35, jitter = 0.35 } = {}) {
    const R = rng(this.seed + 5), k = this.ctx;
    let row = 0;
    for (let y = this.y0 - size; y < this.y1 + size; y += size * 0.86, row++)
      for (let x = this.x0 - size + (row % 2 ? size / 2 : 0); x < this.x1 + size; x += size) {
        const cx = x + R.range(-jitter, jitter) * size, cy = y + R.range(-jitter, jitter) * size, rr = size * R.range(0.42, 0.62);
        this._set(R.pick(c), a * R.range(0.4, 1));
        this._path(S.ngon(6, rr, R() * 60, cx, cy)); k.fill();
      }
    return this._done();
  }
  /** scatter a motif: fn(x, y, i, R) is called n times at seeded positions inside the bounding box */
  scatter(n, fn, margin = 0.1) {
    const R = rng(this.seed + 23);
    for (let i = 0; i < n; i++) fn(this.x0 + this.w * R.range(margin, 1 - margin), this.y0 + this.h * R.range(margin, 1 - margin), i, R);
    return this._done();
  }
  /** paper / wood tooth: seeded noise over the whole piece. piece() adds this by itself; call only for extra. */
  speckle(a = 0.25) {
    const k = this.ctx, t = noiseTile();
    k.save(); k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = a; k.globalCompositeOperation = 'overlay';
    k.fillStyle = k.createPattern(t, 'repeat'); k.fillRect(0, 0, k.canvas.width, k.canvas.height); k.restore(); return this._done();
  }

  // ---- faces: small helpers for the things every head needs. Angular, flat, two or three tones.
  /** an eye: almond or round white, iris, pupil, optional heavy lid. look: [-1..1, -1..1] */
  eye(x, y, r = 0.12, { white = '#f3e6c8', iris = '#2b1d14', lid = null, look = [0, 0], shape = 'almond', ring = null, tilt = 0 } = {}) {
    const k = this.ctx;
    k.save(); k.translate(x, y); k.rotate(rad(tilt));
    if (ring) { this._set(ring); k.beginPath(); k.ellipse(0, 0, r * 1.5, r * (shape === 'round' ? 1.5 : 1.15), 0, 0, TAU); k.fill(); }
    this._set(white); k.beginPath();
    if (shape === 'round') k.arc(0, 0, r, 0, TAU); else { k.moveTo(-r * 1.25, 0); k.quadraticCurveTo(0, r * 1.25, r * 1.25, 0); k.quadraticCurveTo(0, -r * 1.05, -r * 1.25, 0); }
    k.fill(); k.save(); k.clip();
    this._set(iris); k.beginPath(); k.arc(look[0] * r * 0.45, look[1] * r * 0.35, r * 0.56, 0, TAU); k.fill();
    this._set('#fff6dc', 0.9); k.beginPath(); k.arc(look[0] * r * 0.45 - r * 0.2, look[1] * r * 0.35 + r * 0.22, r * 0.15, 0, TAU); k.fill(); k.globalAlpha = 1;
    if (lid) { this._set(lid); k.fillRect(-r * 2, r * 0.28, r * 4, r * 2); }
    k.restore(); k.restore(); return this._done();
  }

  /**
   * A whole expression in one call: eyes, brows and mouth for a named feeling. Use it inside a head's paint so the
   * head can be listed with `expressions: [...]` and switched on stage with puppet.express(name).
   *   mood   neutral | happy | joy | sad | surprised | angry | sleepy | worried | smug | asleep | wink | scared
   *          (or your own { eyes, brow: [lift, tilt], mouth, look } object: see EXPRESSIONS)
   *   o      x, y (eye line), gap (half the distance between the eyes), r (eye size), mouthY, mouthW,
   *          ink, white, iris, lid, brow (colour), browW, teeth, tongue, side (true: one eye, a profile head)
   */
  face(mood = 'neutral', o = {}) {
    const E = typeof mood === 'string' ? EXPRESSIONS[mood] || EXPRESSIONS.neutral : mood, k = this.ctx;
    const x = o.x ?? 0, y = o.y ?? 0.7, gap = o.gap ?? 0.22, r = o.r ?? 0.13, ink = o.ink || '#1b1114', white = o.white || '#f6ead0';
    const my = o.mouthY ?? y - r * 3.1, mw = o.mouthW ?? gap * 1.5, lw = o.lineW ?? r * 0.42, browC = o.brow || ink, lid = o.lid || ink;
    const eyes = o.side ? [[x, 1]] : [[x - gap, -1], [x + gap, 1]], look = o.look || E.look || [0, 0];
    for (const [ex, s] of eyes) {
      const kind = E.eyes === 'wink' ? (s > 0 ? 'happy' : 'open') : E.eyes;
      if (kind === 'closed' || kind === 'happy') { k.lineCap = 'round'; this._set(ink); k.lineWidth = lw; k.beginPath(); k.moveTo(ex - r * 1.1, y); k.quadraticCurveTo(ex, y + (kind === 'happy' ? r * 1.25 : -r * 0.9), ex + r * 1.1, y); k.stroke(); }
      else {
        const rr = kind === 'wide' ? r * 1.28 : r, sq = kind === 'squint' ? 0.5 : kind === 'half' ? 0.72 : 1;
        k.save(); k.translate(ex, y); k.beginPath(); k.ellipse(0, 0, rr * 1.12, rr * sq, 0, 0, TAU); this._set(white); k.fill(); k.clip();
        this._set(o.iris || ink); k.beginPath(); k.arc(look[0] * rr * 0.4, look[1] * rr * 0.35, rr * (kind === 'wide' ? 0.42 : 0.56), 0, TAU); k.fill();
        this._set('#fff8e4', 0.9); k.beginPath(); k.arc(look[0] * rr * 0.4 - rr * 0.2, look[1] * rr * 0.35 + rr * 0.22, rr * 0.15, 0, TAU); k.fill(); k.globalAlpha = 1;
        if (kind === 'half') { this._set(lid); k.fillRect(-rr * 2, rr * 0.12, rr * 4, rr * 2); }
        k.restore();
        this._set(ink); k.lineWidth = lw * 0.5; k.beginPath(); k.ellipse(ex, y, rr * 1.12, rr * sq, 0, 0, TAU); k.stroke();
      }
      if (E.brow) {
        const [lift, tilt] = E.brow, by = y + r * (1.75 + lift), bw = o.browW ?? r * 1.25, t = -tilt * r * 0.75 * (o.side ? -1 : 1);
        k.lineCap = 'butt'; this._set(browC); k.lineWidth = lw * 1.1; k.beginPath(); k.moveTo(ex - s * bw, by - t); k.lineTo(ex + s * bw * 0.9, by + t); k.stroke();
      }
    }
    // mouth
    const m = E.mouth, mx = o.side ? x + gap * 0.5 : x; k.lineCap = 'round'; this._set(ink); k.lineWidth = lw;
    const curve = (bend, w = mw) => { k.beginPath(); k.moveTo(mx - w, my); k.quadraticCurveTo(mx, my + bend, mx + w, my); k.stroke(); };
    if (m === 'smile') curve(-mw * 0.75);
    else if (m === 'frown') { k.beginPath(); k.moveTo(mx - mw, my - mw * 0.3); k.quadraticCurveTo(mx, my + mw * 0.45, mx + mw, my - mw * 0.3); k.stroke(); }
    else if (m === 'flat') curve(0, mw * 0.7);
    else if (m === 'smirk') { k.beginPath(); k.moveTo(mx - mw * 0.8, my - mw * 0.1); k.quadraticCurveTo(mx + mw * 0.2, my - mw * 0.4, mx + mw, my + mw * 0.35); k.stroke(); }
    else if (m === 'wavy') { k.beginPath(); k.moveTo(mx - mw, my); for (let i = 1; i <= 4; i++) k.lineTo(mx - mw + (i * mw) / 2, my + (i % 2 ? 1 : -1) * mw * 0.18); k.stroke(); }
    else if (m === 'o' || m === 'gasp') { const rx = mw * (m === 'gasp' ? 0.55 : 0.36), ry = mw * (m === 'gasp' ? 0.75 : 0.42); k.beginPath(); k.ellipse(mx, my - ry * 0.3, rx, ry, 0, 0, TAU); this._set(ink); k.fill(); this._set(o.tongue || '#b8503f'); k.beginPath(); k.ellipse(mx, my - ry * 0.85, rx * 0.6, ry * 0.3, 0, 0, TAU); k.fill(); }
    else if (m === 'grin' || m === 'grit') {
      k.beginPath(); k.moveTo(mx - mw, my); if (m === 'grin') { k.quadraticCurveTo(mx, my - mw * 1.35, mx + mw, my); k.quadraticCurveTo(mx, my - mw * 0.1, mx - mw, my); } else { k.rect(mx - mw * 0.8, my - mw * 0.32, mw * 1.6, mw * 0.5); }
      this._set(ink); k.fill(); k.save(); k.clip(); this._set(o.teeth || white); k.fillRect(mx - mw, my - mw * (m === 'grin' ? 0.32 : 0.14), mw * 2, mw * 0.5); if (m === 'grit') { this._set(ink); for (let i = -2; i <= 2; i++) k.fillRect(mx + i * mw * 0.3 - lw * 0.12, my - mw, lw * 0.24, mw * 2); } k.restore();
    }
    if (E.blush && o.blush !== false) { this.circle(x - gap * 1.45, my + r * 1.2, r * 0.8, o.blushC || '#c9644e', 0.5); if (!o.side) this.circle(x + gap * 1.45, my + r * 1.2, r * 0.8, o.blushC || '#c9644e', 0.5); }
    if (E.tear) this.poly(S.move(S.leaf(r * 1.3, r * 0.7), x + gap + r * 0.9, y - r * 2.2), '#8fd0e0', 0.9);
    if (E.sweat) this.poly(S.move(S.leaf(r * 1.2, r * 0.6), x + gap + r * 2.2, y + r * 0.6), '#bfe6ee', 0.9);
    return this._done();
  }
  /** rosy cheek / painted blush disc */
  cheek(x, y, r, c = '#d9644a', a = 0.75) { return this.circle(x, y, r, c, a); }
}

// ------------------------------------------------------------------ pieces
const _defaults = { ppu: 150, thick: 0.07, edge: 'dark', edgeW: 0.02, grain: 0.3, bevel: 0.5, edgePale: '#d9c49a', edgeDark: '#1c1216', pal: {} };
/** set kit-wide piece defaults (the Theatre does this from its theme) */
export function pieceDefaults(o) { Object.assign(_defaults, o); return _defaults; }

function tracePx(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }

/**
 * Cut and paint a piece. Returns a THREE.Mesh whose origin is the outline's (0,0) (its pivot).
 *   shape   outline points [[x,y]...] (y up, units)            holes  optional array of outlines cut out of it
 *   paint   (p: Painter) => void                               seed   number | string, for facets / grain
 *   thick   sheet thickness in units (0.07)                    ppu    texture pixels per unit (150)
 *   edge    'pale' (raw cut wood, the default) | 'dark' (inked) | 'none'
 *   bevel   0..1 strength of the lit / shaded lip inside the cut edge (0.5)
 *   grain   0..1 tooth (0.3)
 *   glow    true: unlit (a lamp, a moon, a window: keeps its painted colour in the dark)
 *   shadow  false to stop it casting
 */
export function piece({ shape, holes = [], paint, seed = 1, thick, ppu, edge, edgeW, bevel, grain, glow = false, shadow = true, receive = true, name = '', tint = null, sideColor = null, mood = 'neutral' } = {}) {
  const D = _defaults;
  thick = thick ?? D.thick; edge = edge ?? D.edge; edgeW = edgeW ?? D.edgeW; bevel = bevel ?? D.bevel; grain = grain ?? D.grain;
  if (S.area(shape) < 0) shape = shape.slice().reverse();
  const box = S.bbox(shape);
  let P = ppu ?? D.ppu;
  const maxPx = 2048;
  P = Math.min(P, maxPx / Math.max(box.w, 0.01), maxPx / Math.max(box.h, 0.01));
  const cw = Math.max(4, Math.ceil(box.w * P)), ch = Math.max(4, Math.ceil(box.h * P));
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d');
  const sd = typeof seed === 'string' ? hash(seed) : seed;
  const unit = () => ctx.setTransform(P, 0, 0, -P, -box.x0 * P, box.y1 * P);
  const outline = (c = ctx) => { tracePx(c, shape); for (const h of holes) { h.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } };
  unit(); ctx.save(); outline(); ctx.clip('evenodd');
  const p = new Painter(ctx, box, P, sd, D.pal);
  if (paint) paint(p, mood); else p.fill('#9a8f80').facets();
  if (grain > 0) p.speckle(grain);
  // the lip: a lit crescent on edges facing the key (upper left), a shaded one opposite
  if (bevel > 0 && cw * ch < 2200 * 2200) {
    const d = Math.max(1.5, 0.03 * P);
    for (const [dx, dy, col, al] of [[d, d, '#fff0cc', 0.34 * bevel * 2], [-d, -d, '#1a0c10', 0.42 * bevel * 2]]) {
      const t = document.createElement('canvas'); t.width = cw; t.height = ch; const tc = t.getContext('2d');
      tc.setTransform(P, 0, 0, -P, -box.x0 * P, box.y1 * P); tc.fillStyle = col; outline(tc); tc.fill('evenodd');
      tc.globalCompositeOperation = 'destination-out'; tc.setTransform(P, 0, 0, -P, -box.x0 * P + dx, box.y1 * P + dy); outline(tc); tc.fill('evenodd');
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, al); ctx.drawImage(t, 0, 0); ctx.restore();
    }
  }
  if (edge !== 'none') {
    unit(); ctx.lineJoin = 'miter'; ctx.lineWidth = edgeW * 2; ctx.globalAlpha = edge === 'pale' ? 0.95 : 0.9;
    ctx.strokeStyle = edge === 'pale' ? D.edgePale : D.edgeDark; outline(); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sh = new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) sh.holes.push(new THREE.Path((S.area(h) > 0 ? h.slice().reverse() : h).map(([x, y]) => new THREE.Vector2(x, y))));
  const uvGen = {
    generateTopUV(g, v, a, b, c) { const f = (i) => new THREE.Vector2((v[i * 3] - box.x0) / box.w, (v[i * 3 + 1] - box.y0) / box.h); return [f(a), f(b), f(c)]; },
    generateSideWallUV() { return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)]; },
  };
  const geo = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, UVGenerator: uvGen });
  geo.translate(0, 0, -thick / 2);
  const side = sideColor || (edge === 'dark' ? D.edgeDark : Col.dark(D.edgePale, 0.25));
  const Mat = glow ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
  const face = new Mat({ map: tex }), wall = new Mat({ color: new THREE.Color(side) });
  if (tint) face.color.set(tint);
  const mesh = new THREE.Mesh(geo, [face, wall]);
  mesh.castShadow = shadow && !glow; mesh.receiveShadow = receive && !glow;
  mesh.name = name; mesh.userData.box = box; mesh.userData.piece = true;
  return mesh;
}

/** an additive soft disc of light (a halo behind the hero, a lamp's bloom, a moon's haze). Unlit, casts nothing. */
export function glowDisc(r, color = '#ffd28a', opacity = 0.6) {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(0.7, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.userData.glow = true;
  return m;
}

/** a puppet string / hanging thread between two points; call .set(ax,ay,az, bx,by,bz) every frame. */
export function stringMesh(color = '#e8dcc0', width = 0.022, opacity = 0.55) {
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.set = (ax, ay, az, bx, by, bz) => {
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-3;
    m.position.set(ax, ay, (az + bz) / 2); m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; m.scale.set(width, len, 1);
  };
  m.renderOrder = 5;
  return m;
}
