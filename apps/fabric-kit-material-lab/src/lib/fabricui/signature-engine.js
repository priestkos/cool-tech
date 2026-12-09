/*
 * signature-engine.js — Signature (signature.css). A pad to sign on, and five
 * ways to erase what's on it.
 *
 *   const s = new SignatureEngine(root, { onChange });   // root holds .sig__pad
 *   s.erase("dust");           // a promise, settled once it's gone
 *   s.write(strokes);          // draws strokes in, as if being signed
 *   s.isEmpty; s.strokes; s.toDataURL();
 *
 * The ink: each stroke is the points the pointer passed, drawn as a smooth
 * curve through their midpoints. It thins as the pen speeds up and thickens
 * as it slows (a pen's pressure is used where there is one), like ink from a
 * nib. It's drawn in the pad's text colour, and again when the theme changes.
 *
 * The erasers (all but rewind and wipe take the ink's own pixels and move them):
 *   dust     every pixel of ink lifts off as a mote of dust, a wave crossing
 *            from left to right, drifting up and away as it fades
 *   wipe     a sheet of the library's cloth (cloth-sheet.js) is drawn across,
 *            the ink going with it, then gathers itself up and is carried off
 *   dither   the ink dissolves in the library's 4×4 ordered dither, left to right
 *   melt     the ink runs: each thread of it drips down at its own pace,
 *            stretching as it falls, and fades
 *   rewind   the signature unwrites itself, last stroke first, back to the start
 * With reduced motion, each just fades.
 */
import { Dither } from "./dither";
import { ClothSheet } from "./cloth-sheet";

const smooth = t => t * t * (3 - 2 * t);
const clamp01 = t => Math.min(1, Math.max(0, t));
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// any CSS colour → [r, g, b] (0–255), read through a canvas
let probe = null;
function rgbOf(c) {
  probe ??= document.createElement("canvas").getContext("2d");
  probe.fillStyle = "#000";
  probe.fillStyle = c || "#e0e0e0";
  const s = probe.fillStyle;
  if (s[0] === "#") { const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const m = s.match(/[\d.]+/g).map(Number);
  return [m[0], m[1], m[2]];
}

export class SignatureEngine {
  static MIN = 0.9;   // the line's width, thinnest (fast) to thickest (slow), css px
  static MAX = 3.1;
  static EFFECTS = ["dust", "wipe", "dither", "melt", "rewind"];

  /**
   * @param {HTMLElement} root  the component (holds .sig__pad)
   * @param {{ onChange?: (signed: boolean) => void }} [options]
   */
  constructor(root, { onChange } = {}) {
    this.root = root;
    this.pad = root.querySelector(".sig__pad");
    this.onChange = onChange;
    this.strokes = [];
    this.cur = null;
    this.busy = false;
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)");
    this.ink = document.createElement("canvas");
    this.ink.className = "sig__ink";
    this.pad.appendChild(this.ink);
    this.g = this.ink.getContext("2d");
    this.#size();
    this.ro = new ResizeObserver(() => this.#size());
    this.ro.observe(this.pad);
    this.#events();
    // the theme switched (on the page, or a wrapper above this): the ink takes the new colour
    this.themes = new MutationObserver(recs => {
      if (!recs.some(r => r.target.contains(this.root))) return;
      this.rgb = null;
      if (!this.busy) this.#redraw();
    });
    this.themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
    root.setAttribute("data-empty", "");
  }

  get isEmpty() { return this.strokes.length === 0; }

  /** The ink, as an image (transparent around it). */
  toDataURL(type = "image/png") { return this.ink.toDataURL(type); }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.themes.disconnect();
    this.cloth?.clear();
    this.clothCanvas?.remove();
  }

  // ------------------------------------------------------------ the pad

  #size() {
    const r = this.pad.getBoundingClientRect();
    this.W = r.width; this.H = r.height;
    this.dpr = Math.max(1, Math.min(2, devicePixelRatio || 1));   // (2 at most: the erasers move every pixel)
    this.ink.width = Math.round(this.W * this.dpr);
    this.ink.height = Math.round(this.H * this.dpr);
    if (!this.busy) this.#redraw();
  }

  #colour() {
    this.rgb ??= rgbOf(getComputedStyle(this.pad).color);
    return this.rgb;
  }

  #pen(g = this.g) {
    const [r, gg, b] = this.#colour();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.strokeStyle = g.fillStyle = `rgb(${r} ${gg} ${b})`;
    g.lineCap = "round";
    g.lineJoin = "round";
  }

  #events() {
    const c = this.ink;
    c.addEventListener("pointerdown", e => {
      if (this.busy || e.button !== 0) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch {}
      this.pid = e.pointerId;
      const p = this.#point(e);
      p.w = (SignatureEngine.MIN + SignatureEngine.MAX) / 2;
      this.cur = [p];
      this.strokes.push(this.cur);
      this.#pen();
      this.#dot(p);
      this.#signed();
    });
    c.addEventListener("pointermove", e => {
      if (!this.cur || e.pointerId !== this.pid) return;
      const all = e.getCoalescedEvents?.() ?? [];
      for (const ev of all.length ? all : [e]) this.#add(this.#point(ev));
    });
    const end = e => {
      if (e.pointerId !== this.pid || !this.cur) return;
      this.#pen();
      this.#tail(this.cur);
      this.cur = null;
      this.pid = null;
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
  }

  #point(e) {
    const r = this.ink.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp, w: 0, pr: e.pointerType === "pen" ? e.pressure : 0 };
  }

  // faster is thinner; a pen's pressure, where there is one, decides instead
  #add(p) {
    const s = this.cur, a = s[s.length - 1];
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    if (d < 0.7) return;
    const { MIN, MAX } = SignatureEngine;
    const v = d / Math.max(1, p.t - a.t);                       // px per ms
    const target = p.pr > 0 ? MIN + (MAX - MIN) * p.pr : MAX - Math.min(1, v / 2.4) * (MAX - MIN);
    p.w = a.w + (target - a.w) * 0.32;
    s.push(p);
    this.#pen();
    this.#segment(s, s.length - 1);
  }

  // one piece of the curve: from the midpoint before point i-1 to the one after it
  #segment(s, i, g = this.g) {
    const a = s[i - 1], b = s[i];
    const m0 = i > 1 ? mid(s[i - 2], a) : a, m1 = mid(a, b);
    g.lineWidth = (a.w + b.w) / 2;
    g.beginPath();
    g.moveTo(m0.x, m0.y);
    g.quadraticCurveTo(a.x, a.y, m1.x, m1.y);
    g.stroke();
  }

  // the stroke's last half piece, to where the pen lifted
  #tail(s, g = this.g) {
    if (s.length < 2) return;
    const a = s[s.length - 2], b = s[s.length - 1], m = mid(a, b);
    g.lineWidth = b.w;
    g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(b.x, b.y); g.stroke();
  }

  #dot(p, g = this.g) {
    g.beginPath(); g.arc(p.x, p.y, p.w / 2, 0, Math.PI * 2); g.fill();
  }

  /** Draws the strokes again; `upTo` (px of line) stops partway, for rewind and write. */
  #redraw(upTo = Infinity, strokes = this.strokes) {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.ink.width, this.ink.height);
    if (!strokes.length) return;
    this.#pen();
    let left = upTo;
    for (const s of strokes) {
      if (left <= 0) break;
      this.#dot(s[0]);
      for (let i = 1; i < s.length; i++) {
        left -= Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
        if (left <= 0) break;
        this.#segment(s, i);
      }
      if (left > 0) this.#tail(s);
    }
  }

  #length(strokes = this.strokes) {
    let L = 0;
    for (const s of strokes) for (let i = 1; i < s.length; i++) L += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
    return L;
  }

  #signed() {
    if (!this.root.hasAttribute("data-empty")) return;
    this.root.removeAttribute("data-empty");
    this.onChange?.(true);
  }

  // runs step(seconds since start) each frame while it returns true
  #run(step) {
    return new Promise(done => {
      const t0 = performance.now();
      const tick = now => {
        if (this.dead) return done();
        if (step((now - t0) / 1000)) this.raf = requestAnimationFrame(tick);
        else done();
      };
      this.raf = requestAnimationFrame(tick);
    });
  }

  /**
   * Draws strokes in as if being signed (points in css px, each { x, y, w? });
   * resolves when they're all down.
   */
  async write(strokes, { duration } = {}) {
    if (this.busy) return;
    const S = strokes.map(s => s.map(p => ({ x: p.x, y: p.y, w: p.w ?? 2, t: 0, pr: 0 })));
    this.strokes = S;
    this.#signed();
    if (this.reduce.matches) { this.#redraw(); return; }
    this.busy = true;
    const L = this.#length(S), D = duration ?? Math.min(1.8, 0.6 + L / 900);
    await this.#run(t => { const p = clamp01(t / D); this.#redraw(L * (1 - (1 - p) ** 1.6)); return p < 1; });
    this.busy = false;
    this.#redraw();
  }

  // ------------------------------------------------------------ erasing

  /** Erases the signature with an effect; resolves once it's gone. */
  async erase(effect = "dust") {
    if (this.busy || !this.strokes.length) return;
    if (!SignatureEngine.EFFECTS.includes(effect)) effect = "dust";
    this.busy = true;
    this.cur = null;
    this.root.setAttribute("data-erasing", effect);
    if (this.reduce.matches) await this.#fade();
    else if (effect === "rewind") await this.#rewind();
    else if (effect === "wipe") await this.#wipe();
    else await this.#pixels(effect);
    if (this.dead) return;
    this.strokes = [];
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.ink.width, this.ink.height);
    this.ink.style.opacity = "";
    this.busy = false;
    this.root.removeAttribute("data-erasing");
    this.root.setAttribute("data-empty", "");
    this.onChange?.(false);
  }

  #fade() {
    return this.#run(t => { const p = clamp01(t / 0.2); this.ink.style.opacity = String(1 - p); return p < 1; });
  }

  #rewind() {
    const L = this.#length(), D = Math.min(1.1, 0.5 + L / 2600);
    // eased in and out: it gathers pace, then slows into the first stroke's start
    return this.#run(t => { const p = clamp01(t / D); this.#redraw(L * (1 - smooth(p))); return p < 1; });
  }

  // dust, dither and melt: every pixel of ink, moved and faded on its own
  #pixels(effect) {
    const w = this.ink.width, h = this.ink.height, dpr = this.dpr;
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    const src = this.g.getImageData(0, 0, w, h).data;
    let n = 0;
    for (let i = 3; i < src.length; i += 4) if (src[i] > 10) n++;
    if (!n) return Promise.resolve();
    const X = new Float32Array(n), Y = new Float32Array(n), A = new Uint8Array(n);
    let k = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = src[(y * w + x) * 4 + 3];
      if (a <= 10) continue;
      X[k] = x; Y[k] = y; A[k] = a; k++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const spanX = Math.max(1, x1 - x0), spanY = Math.max(1, y1 - y0);
    const [r, gg, b] = this.#colour();
    const rgb = (b << 16) | (gg << 8) | r;
    const img = this.g.createImageData(w, h), buf = new Uint32Array(img.data.buffer);
    // one pixel of ink at (x, y), at alpha a (where two land on one pixel, the stronger shows)
    const put = (x, y, a) => {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= w || y >= h || a < 1) return;
      const i = y * w + x;
      if (a > buf[i] >>> 24) buf[i] = ((a << 24) | rgb) >>> 0;
    };
    const rnd = new Float32Array(n * 3);
    for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();
    const show = () => { this.g.putImageData(img, 0, 0); };

    if (effect === "dither") {
      // ordered dissolve on the library's dither (2px cells), a soft edge crossing left to right
      const cell = 2 * dpr, D = 0.95;
      return this.#run(t => {
        buf.fill(0);
        const p = t / D;
        for (let i = 0; i < n; i++) {
          const u = (X[i] - x0) / spanX;
          const local = p * 1.6 - u * 0.6;
          if (Dither.at((X[i] / cell) | 0, (Y[i] / cell) | 0) > local) put(X[i], Y[i], A[i]);
        }
        show();
        return p < 1;
      });
    }

    if (effect === "melt") {
      // the ink runs like goo: each thread of it (a 3px column) sags at its own
      // pace, the lower ink furthest, so the strokes stretch down into drips
      // that stay joined to where they were (a fading trail behind each
      // underside), each with a bead at its tip; then it fades
      const col = 3 * dpr, cols = Math.ceil(w / col) + 1;
      const pace = new Float32Array(cols), wait = new Float32Array(cols), drips = new Uint8Array(cols);
      let drift = Math.random() * 10;
      for (let c = 0; c < cols; c++) {
        drift += (Math.random() - 0.5) * 0.8;
        pace[c] = 0.45 + 0.55 * (Math.sin(drift) * 0.5 + 0.5) + Math.random() * 0.2;
        wait[c] = Math.random() * 0.12;
        // only some threads drip (never two side by side); the rest just sag
        drips[c] = c > 0 && drips[c - 1] ? 0 : Math.random() < 0.3 ? 1 : 0;
        if (drips[c]) pace[c] *= 1.35;
      }
      // the undersides: ink with no ink just below it, which trail the drips
      const under = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const below = Y[i] + 1 < h ? src[((Y[i] + 1) * w + X[i]) * 4 + 3] : 0;
        under[i] = below <= 10 ? 1 : 0;
      }
      const G = 92 * dpr, END = 1.7, TRAIL = 30 * dpr;
      return this.#run(t => {
        buf.fill(0);
        for (let i = 0; i < n; i++) {
          const c = (X[i] / col) | 0, u = (X[i] - x0) / spanX;
          const tau = t - wait[c] - u * 0.25;
          if (tau <= 0) { put(X[i], Y[i], A[i]); continue; }
          const depth = (Y[i] - y0) / spanY;
          const fall = 0.5 * G * pace[c] * (0.3 + 0.7 * depth) * tau * tau;
          const a = A[i] * (1 - smooth(clamp01((tau - 0.6) / 0.75)));
          const yy = Y[i] + fall;
          put(X[i], yy, a);
          if (!under[i] || !drips[c]) continue;
          // the drip: a trail back up towards where it was, thinning, and a bead at the tip
          const run = Math.min(TRAIL, fall);
          for (let d = 1; d <= run; d++) { const k = a * (1 - d / (run + 1)) ** 0.7; put(X[i], yy - d, k); put(X[i] + 1, yy - d, k * 0.6); }
          if (fall > 6 * dpr) { put(X[i] - 1, yy, a * 0.8); put(X[i] + 1, yy, a * 0.8); put(X[i], yy + 1, a * 0.7); }
        }
        show();
        return t < END;
      });
    }

    // dust: a wave crosses from left to right; each mote, as the wave reaches
    // it, lifts and drifts up and to the right, wavering, and fades
    const START = 1.0, LIFE = 0.9, END = START + 0.22 + LIFE + 0.65;
    return this.#run(t => {
      buf.fill(0);
      for (let i = 0; i < n; i++) {
        const r0 = rnd[3 * i], r1 = rnd[3 * i + 1], r2 = rnd[3 * i + 2];
        const u = (X[i] - x0) / spanX, v = (Y[i] - y0) / spanY;
        const tau = t - (u * START + r0 * 0.22 + v * 0.05);
        if (tau <= 0) { put(X[i], Y[i], A[i]); continue; }
        const life = LIFE + r1 * 0.65;
        if (tau >= life) continue;
        const vx = (38 + 80 * r2) * dpr, vy = -(14 + 46 * r1) * dpr;
        const x = X[i] + vx * tau + Math.sin(tau * 5 + r0 * 40) * 5 * dpr * tau;
        const y = Y[i] + vy * tau - 26 * dpr * tau * tau;
        put(x, y, A[i] * (1 - tau / life) ** 1.4);
      }
      show();
      return t < END;
    });
  }

  // a sheet of cloth is drawn across the pad, taking the ink with it, then
  // it gathers itself up and is carried off (as in Hold to delete)
  async #wipe() {
    if (!this.cloth) {
      this.clothCanvas = document.createElement("canvas");
      this.clothCanvas.className = "sig__cloth";
      this.root.appendChild(this.clothCanvas);
      this.cloth = new ClothSheet(this.clothCanvas);
    }
    if (!this.cloth.ok) return this.#pixels("dither");
    // the cloth's canvas reaches past the card (signature.css places it 96px out), so it can be carried off
    const rr = this.root.getBoundingClientRect(), M = 96;
    this.cloth.resize(rr.width + 2 * M, rr.height + 2 * M);
    const cr = this.clothCanvas.getBoundingClientRect(), pr = this.pad.getBoundingClientRect();
    const box = { x: pr.left - cr.left, y: pr.top - cr.top, w: pr.width, h: pr.height, r: parseFloat(getComputedStyle(this.pad).borderTopLeftRadius) || 0 };
    const S = this.cloth.build(box, box.w + 8), off0 = box.w + 8, { nx, ny } = S;
    // the ink as it was, to take away behind the cloth's edge as it passes
    const snap = document.createElement("canvas");
    snap.width = this.ink.width; snap.height = this.ink.height;
    snap.getContext("2d").drawImage(this.ink, 0, 0);
    const COVER = 0.6;
    let phase = "cover", T = 0, last = 0, grow = 0, alpha = 1;
    await this.#run(t => {
      const dt = Math.min(1 / 30, Math.max(0, t - last)); last = t; T += dt;
      const pins = [];
      if (phase === "cover" || phase === "settle") {
        const p = phase === "cover" ? clamp01(T / COVER) : 1;
        const off = (1 - smooth(p)) * off0;
        // the ink goes where the cloth has passed (its leading edge, plus a little: it's sheer)
        const g = this.g;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, this.ink.width, this.ink.height);
        const keep = Math.max(0, Math.round((off + 10) * this.dpr));
        if (keep > 0) g.drawImage(snap, 0, 0, keep, snap.height, 0, 0, keep, snap.height);
        const lift = phase === "cover" ? 7 * (1 - p) + 2 : 0;
        for (let j = 0; j < ny; j++) { const k = j * nx; pins.push([k, S.r[2 * k] + off, S.r[2 * k + 1], lift, 0.6]); }
        if (phase === "settle") {
          const wgt = 0.12 * smooth(Math.min(1, T / 0.16));
          for (let k = 0; k < S.n; k++) if (k % nx) pins.push([k, S.r[2 * k], S.r[2 * k + 1], 0, wgt]);
          if (T > 0.16) { phase = "gather"; T = 0; }
        }
        if (phase === "cover" && p >= 1) { phase = "settle"; T = 0; }
      } else {
        const gx = box.x + box.w * 0.5, gy = box.y + box.h / 2;
        const t1 = Math.min(1, phase === "gather" ? T / 0.42 : 1), e1 = smooth(t1);
        const ramp = phase === "gather" ? smooth(Math.min(1, t1 * 1.6)) : 1;
        grow = 64 * ramp;
        let ax = gx, ay = gy, az = 10 + 30 * e1;
        if (phase === "carry") {
          const t2 = Math.min(1, T / 0.42), e2 = t2 * t2;
          ax += 90 * e2; ay -= 26 * e2; az += 120 * e2;
          alpha = 1 - smooth(Math.min(1, t2 * 1.25));
          if (t2 >= 1) return false;
        }
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          if (i && j && i < nx - 1 && j < ny - 1) continue;
          const k = j * nx + i, rx = S.r[2 * k], ry = S.r[2 * k + 1];
          const wgt = i === 0 ? 0.6 + (0.35 - 0.6) * ramp : 0.35 * ramp;
          pins.push([k, rx + (ax + (rx - gx) * 0.08 - rx) * e1, ry + (ay + (ry - gy) * 0.08 - ry) * e1, az * e1, wgt]);
        }
        if (phase === "gather" && t1 >= 1) { phase = "carry"; T = 0; }
      }
      this.cloth.step(dt, pins);
      const clip = phase === "carry" ? null : { x: box.x - grow, y: box.y - grow, w: box.w + 2 * grow, h: box.h + 2 * grow, r: box.r + grow };
      this.cloth.draw({ alpha, clip, round: box.r });
      return true;
    });
    this.cloth.clear();
  }
}
