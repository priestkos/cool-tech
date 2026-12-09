/*
 * sortable-engine.js — a drag-to-reorder list whose picked-up row is cloth
 * (see sortable.css). Needs cloth-drop.js (for the embedded font).
 *
 *   const list = new ClothSort(listEl, { onChange: order => … });
 *
 * Press a row and it lifts off the list as a piece of fabric, pinched where
 * you hold it. Drag it and it follows your hand, the far end trailing and
 * swinging with your speed, bending and rucking up when you change
 * direction. The other rows slide aside (plain motion). Let go and it lands
 * in its new place, flattens out and settles, and hands back to the real row.
 *
 * The cloth is a small simulated sheet (stretch, shear and bend constraints)
 * held to its own shape by a pull that's strong where you pinch it and weak
 * at the far end; that's what makes the end lag and swing. It's drawn in
 * WebGL with the row's real rendering as its picture (HTML + CSS through an
 * SVG foreignObject, like cloth-drop.js), with the library's dithered fold light. A flat cloth is exactly its picture, so the hand-off is unseen.
 *
 * Keyboard: each row's grip is a button; ↑ / ↓ move the row.
 */
import { ClothDrop } from "./cloth-drop";
import { Dither } from "./dither";

export class ClothSort {
  static SP = 8;            // particle spacing, px
  static HZ = 120;          // simulation rate
  static ITERS = 8;
  static G = 700;           // gravity into the list, px/s²
  static F = 900;           // perspective, px
  static LIFT = 16;         // how high a picked-up row rides, px
  static NEAR = 0.45;       // hold on its shape near the pinch, per substep
  static FAR = 0.022;       // … and at the far end (lower = more trail)
  static REACH = 60;        // px over which the hold fades from near to far
  static BEND = 0.7;       // stiff enough to fold in broad curves, not crumple
  static PAD = 120;         // canvas overflow around the list, px

  /**
   * @param {HTMLElement} list the .so-list (its parent holds the cloth canvas)
   * @param {{ onChange?: (rows: HTMLElement[]) => void }} [options]
   */
  constructor(list, { onChange = () => {} } = {}) {
    this.list = list;
    this.onChange = onChange;
    this.rows = [...list.children];
    this.tex = new Map();         // row → { canvas, key }
    this.drag = null;
    this.running = false;
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.canvas = document.createElement("canvas");
    this.canvas.className = "so-canvas";
    list.parentElement.appendChild(this.canvas);
    const gl = this.canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true, alpha: true, depth: true });
    this.gl = gl;
    if (gl) this.#initGL();
    this.#layout();
    new ResizeObserver(() => { if (!this.drag) this.#layout(); }).observe(list);
    this.#events();
    // pictures of every row, made ahead so a pick-up is instant
    this.ready = (async () => { for (const r of this.rows) await this.#texture(r); })();
  }

  // ------------------------------------------------------------ layout

  #layout() {
    const host = this.list.parentElement.getBoundingClientRect();
    const lr = this.list.getBoundingClientRect();
    this.lx = lr.left - host.left;
    this.ly = lr.top - host.top;
    const PAD = ClothSort.PAD;
    // the canvas covers the list and a margin round it; its origin sits PAD
    // up and left of the list
    this.cw = lr.width + 2 * PAD;
    this.chh = lr.height + 2 * PAD;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = this.canvas;
    c.style.left = this.lx - PAD + "px";
    c.style.top = this.ly - PAD + "px";
    c.style.width = this.cw + "px";
    c.style.height = this.chh + "px";
    c.width = Math.round(this.cw * this.dpr);
    c.height = Math.round(this.chh * this.dpr);
    // row slots, in list coordinates
    const first = this.rows[0].getBoundingClientRect();
    this.rh = first.height;
    this.rw = first.width;
    const second = this.rows[1]?.getBoundingClientRect();
    this.step = second ? second.top - first.top : this.rh;
  }

  #slotY(k) { return k * this.step; }

  // ------------------------------------------------------------ pictures

  async #texture(row) {
    const key = row.innerHTML + this.rw + "x" + this.rh;
    const t = this.tex.get(row);
    if (t && t.key === key) return t;
    const canvas = await this.#rasterize(row);
    const out = { canvas, key };
    this.tex.set(row, out);
    return out;
  }

  // the row's real HTML/CSS, Geist embedded, at the screen's pixel density
  async #rasterize(row) {
    const fontCss = await ClothDrop.fontCss();
    const b = row.getBoundingClientRect();
    const W = b.width, H = b.height;
    const dpr = this.dpr;
    const css = [...document.styleSheets].map(sh => {
      try { return [...sh.cssRules].map(r => r.cssText).join("\n"); } catch { return ""; }
    }).join("\n");
    const clone = row.cloneNode(true);
    clone.removeAttribute("id");
    clone.removeAttribute("data-lifted");
    clone.setAttribute("style", `margin:0;position:relative;transform:none;translate:none;transition:none;width:${W}px;height:${H}px;`);
    const html = new XMLSerializer().serializeToString(clone);
    const rs = getComputedStyle(this.list);
    // the theme the list is shown in, so the lifted row is drawn in it too
    const theme = this.list.closest("[data-theme]")?.getAttribute("data-theme");
    const inherit = ["font-family", "font-size", "font-weight", "line-height", "letter-spacing", "color",
      "-webkit-font-smoothing", "text-rendering", "font-feature-settings"]
      .map(p => `${p}:${rs.getPropertyValue(p)}`).join(";").replace(/"/g, "'");
    const xml = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W * dpr}" height="${H * dpr}">` +
      `<foreignObject width="100%" height="100%">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" class="${this.list.className}" ${theme ? `data-theme="${theme}" ` : ""}style="display:block;position:relative;margin:0;padding:0;gap:0;width:${W}px;height:${H}px;zoom:${dpr};${inherit}">` +
      // the CSS goes into XML: a "<" in it (Tailwind's @property syntax: "<length>") would break the image
      `<style>${xml(fontCss + "\n" + css)}\n* { animation: none !important; transition: none !important; }</style>` +
      html.replace(/^<(\w+) xmlns="http:\/\/www.w3.org\/1999\/xhtml"/, "<$1") +
      `</div></foreignObject></svg>`;
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new Error("row texture failed"));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(W * dpr);
    cv.height = Math.ceil(H * dpr);
    const g = cv.getContext("2d", { willReadFrequently: true });
    // the embedded font can land after the image: redraw until two draws match
    const sig = () => {
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      let a = 0, s = 0;
      for (let i = 0; i < d.length; i += 4) { a = (a + d[i]) % 65521; s = (s + a) % 65521; }
      return a * 65536 + s;
    };
    let last = -1;
    for (let i = 0; i < 20; i++) {
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0);
      const now = sig();
      if (i > 0 && now === last) break;
      last = now;
      await new Promise(r => setTimeout(r, 40));
    }
    return cv;
  }

  // ------------------------------------------------------------ cloth

  // a sheet the size of the row, lying flat in its slot, pinched at (gx, gy)
  // (list coordinates)
  #build(row, y0, gx, gy) {
    const W = this.rw, H = this.rh, SP = ClothSort.SP;
    const nx = Math.max(2, Math.round(W / SP) + 1), ny = Math.max(3, Math.round(H / SP) + 1);
    const n = nx * ny;
    const sx = W / (nx - 1), sy = H / (ny - 1);
    const S = {
      nx, ny, n, sx, sy, W, H,
      p: new Float32Array(3 * n), q: new Float32Array(3 * n), pp: new Float32Array(3 * n),
      o: new Float32Array(3 * n),     // where each particle sits relative to the pinch, flat
      k: new Float32Array(n),         // how hard it's held to that shape
      rp: new Float32Array(3 * n),
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = i * sx, y = y0 + j * sy;
      S.p[3 * k] = x; S.p[3 * k + 1] = y; S.p[3 * k + 2] = 0;
      S.o[3 * k] = x - gx; S.o[3 * k + 1] = y - gy;
      const d = Math.hypot(x - gx, y - gy);
      S.k[k] = ClothSort.FAR + (ClothSort.NEAR - ClothSort.FAR) * Math.exp(-d / ClothSort.REACH);
      // a picked-up row rides high where it's held and a touch lower at the far end
      S.o[3 * k + 2] = -Math.min(1, d / W) * 4;
    }
    S.q.set(S.p); S.pp.set(S.p);
    const c = [];
    const add = (a, b, k) => c.push(a, b, Math.hypot(S.p[3 * b] - S.p[3 * a], S.p[3 * b + 1] - S.p[3 * a + 1]), k);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i + 1 < nx) add(k, k + 1, 1);
      if (j + 1 < ny) add(k, k + nx, 1);
      if (i + 1 < nx && j + 1 < ny) add(k, k + nx + 1, 0.6);
      if (i > 0 && j + 1 < ny) add(k, k + nx - 1, 0.6);
      if (i + 2 < nx) add(k, k + 2, ClothSort.BEND);
      if (j + 2 < ny) add(k, k + 2 * nx, ClothSort.BEND);
    }
    S.C = new Float32Array(c);
    // the pinch: particles under the finger, held to it
    S.pin = [];
    for (let k = 0; k < n; k++) {
      const d = Math.hypot(S.p[3 * k] - gx, S.p[3 * k + 1] - gy);
      if (d < 14) S.pin.push(k, d < 6 ? 1 : 0.5 * (1 - d / 14));
    }
    // render mesh, smoothed 2×
    S.ux = 2 * nx - 1; S.uy = 2 * ny - 1;
    S.U = new Float32Array(3 * S.ux * S.uy);
    S.T = new Float32Array(3 * S.ux * ny);
    S.V = new Float32Array(8 * S.ux * S.uy);
    const idx = new Uint16Array((S.ux - 1) * (S.uy - 1) * 6);
    let m = 0;
    for (let j = 0; j < S.uy - 1; j++) for (let i = 0; i < S.ux - 1; i++) {
      const a = j * S.ux + i, b2 = a + 1, cc = a + S.ux, d = cc + 1;
      idx[m++] = a; idx[m++] = b2; idx[m++] = cc;
      idx[m++] = b2; idx[m++] = d; idx[m++] = cc;
    }
    S.idx = idx; S.icount = m;
    return S;
  }

  #step(h) {
    const D = this.drag, S = D.S;
    const { p, q, o, k: K, C, n } = S;
    const g = ClothSort.G * h * h;
    for (let i = 0; i < n; i++) {
      const a = 3 * i;
      const vx = (p[a] - q[a]) * 0.985, vy = (p[a + 1] - q[a + 1]) * 0.985, vz = (p[a + 2] - q[a + 2]) * 0.97;
      q[a] = p[a]; q[a + 1] = p[a + 1]; q[a + 2] = p[a + 2];
      p[a] += vx; p[a + 1] += vy; p[a + 2] += vz - g;
    }
    const gx = D.x, gy = D.y, gz = D.z, shape = D.shape;
    const m = C.length / 4;
    for (let it = 0; it < ClothSort.ITERS; it++) {
      for (let c = 0; c < m; c++) {
        const a = 3 * C[4 * c], b = 3 * C[4 * c + 1];
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < 1e-6) continue;
        const f = ((d - C[4 * c + 2]) / d) * 0.5 * C[4 * c + 3];
        p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f;
        p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
      }
      const pin = S.pin;
      for (let t = 0; t < pin.length; t += 2) {
        const a = 3 * pin[t], w = pin[t + 1];
        p[a] += (gx + o[a] - p[a]) * w;
        p[a + 1] += (gy + o[a + 1] - p[a + 1]) * w;
        p[a + 2] += (gz - p[a + 2]) * w;
      }
      for (let i = 0; i < n; i++) if (p[3 * i + 2] < 0) p[3 * i + 2] = 0;
    }
    // held to its own shape: hard near the pinch, loosely at the far end
    for (let i = 0; i < n; i++) {
      const a = 3 * i, w = Math.min(1, K[i] * shape);
      p[a] += (gx + o[a] - p[a]) * w;
      p[a + 1] += (gy + o[a + 1] - p[a + 1]) * w;
      p[a + 2] += (Math.max(0, gz + o[a + 2] * (gz / ClothSort.LIFT)) - p[a + 2]) * w * 0.5;
      if (p[a + 2] < 0) p[a + 2] = 0;
    }
  }

  // ------------------------------------------------------------ hands

  #events() {
    const pos = e => {
      const b = this.list.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    };
    this.list.addEventListener("pointerdown", e => {
      if (e.button !== 0 || this.drag?.phase === "drag") return;
      const row = e.target.closest(".so-row");
      if (!row || !this.list.contains(row)) return;
      if (e.target.closest("button:not(.so-grip), a, input")) return;
      e.preventDefault();
      if (this.drag) this.#finish();
      const t = this.tex.get(row);
      if (!t || !this.gl || this.reduce) return this.#plainDrag(e, row);
      this.list.setPointerCapture(e.pointerId);
      const [x, y] = pos(e);
      const from = this.rows.indexOf(row);
      const y0 = this.#slotY(from);
      const S = this.#build(row, y0, x, y);
      this.drag = {
        row, from, to: from, S, phase: "drag", id: e.pointerId,
        x, y, z: 0, zv: 0, fx: x, fy: y, px: x, py: y, dy: y - y0, gx0: x,
        shape: 1, vx: 0, vy: 0,
      };
      this.#upload(t.canvas);
      row.setAttribute("data-lifted", "");
      this.list.setAttribute("data-dragging", "");
      this.#kick();
    });
    this.list.addEventListener("pointermove", e => {
      const D = this.drag;
      if (!D || D.phase !== "drag" || e.pointerId !== D.id) return;
      const [x, y] = pos(e);
      // it stays on the list: sideways and past either end it only gives a
      // little, and pulls harder the further you go (a rubber band)
      const band = (d, L) => Math.sign(d) * L * (1 - Math.exp(-Math.abs(d) / L));
      D.px = D.gx0 + band(x - D.gx0, 26);
      const lo = D.dy, hi = this.#slotY(this.rows.length - 1) + D.dy;
      D.py = y < lo ? lo + band(y - lo, 18) : y > hi ? hi + band(y - hi, 18) : y;
      this.#reflow();
    });
    const up = e => {
      const D = this.drag;
      if (!D || D.phase !== "drag" || e.pointerId !== D.id) return;
      this.#drop();
    };
    this.list.addEventListener("pointerup", up);
    this.list.addEventListener("pointercancel", up);
    this.list.addEventListener("lostpointercapture", up);
    // keyboard: the grip moves its row up and down
    this.list.addEventListener("keydown", e => {
      const grip = e.target.closest(".so-grip");
      if (!grip || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      e.preventDefault();
      const row = grip.closest(".so-row"), from = this.rows.indexOf(row);
      const to = Math.max(0, Math.min(this.rows.length - 1, from + (e.key === "ArrowUp" ? -1 : 1)));
      if (to === from) return;
      this.#move(row, from, to, true);
      grip.focus();
    });
  }

  // where the lifted row would go, and the others slide aside to make room
  #reflow() {
    const D = this.drag;
    const center = D.py - D.dy + this.rh / 2;
    let to = Math.round((center - this.rh / 2) / this.step);
    to = Math.max(0, Math.min(this.rows.length - 1, to));
    if (to === D.to) return;
    D.to = to;
    this.rows.forEach((r, k) => {
      if (r === D.row) return;
      let shift = 0;
      if (D.from < to && k > D.from && k <= to) shift = -this.step;
      if (D.from > to && k >= to && k < D.from) shift = this.step;
      r.style.transform = shift ? `translateY(${shift}px)` : "";
    });
  }

  #drop() {
    const D = this.drag;
    D.phase = "land";
    D.landT = 0;
    // the new order, in the page: the others' slides become their real places
    const { row, from, to } = D;
    if (to !== from) {
      for (const r of this.rows) { r.style.transition = "none"; r.style.transform = ""; }
      this.rows.splice(from, 1);
      this.rows.splice(to, 0, row);
      for (const r of this.rows) this.list.appendChild(r);
      void this.list.offsetHeight;
      for (const r of this.rows) r.style.transition = "";
      this.onChange(this.rows.slice());
    }
    // land: the pinch heads for its place in the new slot
    D.tx = D.gx0; D.ty = this.#slotY(to) + D.dy;
    D.lvx = 0; D.lvy = 0;
    this.#kick();
  }

  #finish() {
    const D = this.drag;
    if (!D) return;
    D.row.removeAttribute("data-lifted");
    this.list.removeAttribute("data-dragging");
    this.drag = null;
    this.#clear();
  }

  // a row moved without cloth (keyboard, reduced motion): the rows between
  // slide over, the row itself slides to its place
  #move(row, from, to, announce) {
    const before = new Map(this.rows.map(r => [r, r.getBoundingClientRect().top]));
    this.rows.splice(from, 1);
    this.rows.splice(to, 0, row);
    for (const r of this.rows) this.list.appendChild(r);
    for (const r of this.rows) {
      const d = before.get(r) - r.getBoundingClientRect().top;
      if (!d) continue;
      r.style.transition = "none";
      r.style.transform = `translateY(${d}px)`;
    }
    void this.list.offsetHeight;
    for (const r of this.rows) { r.style.transition = ""; r.style.transform = ""; }
    if (announce) this.onChange(this.rows.slice());
  }

  #plainDrag(e, row) {
    // no cloth (no WebGL, or reduced motion): drag the real row
    const from = this.rows.indexOf(row);
    const y0 = e.clientY;
    row.setPointerCapture(e.pointerId);
    row.style.transition = "none";
    row.style.zIndex = 3;
    const move = ev => { row.style.transform = `translateY(${ev.clientY - y0}px)`; };
    const end = ev => {
      row.removeEventListener("pointermove", move);
      row.removeEventListener("pointerup", end);
      row.removeEventListener("pointercancel", end);
      const to = Math.max(0, Math.min(this.rows.length - 1, from + Math.round((ev.clientY - y0) / this.step)));
      row.style.zIndex = "";
      row.style.transition = "";
      row.style.transform = "";
      if (to !== from) this.#move(row, from, to, true);
    };
    row.addEventListener("pointermove", move);
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", end);
  }

  // ------------------------------------------------------------ frame

  #kick() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    const tick = now => {
      const dt = Math.min(1 / 30, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      if (!this.drag) { this.running = false; return; }
      this.#frame(dt);
      if (this.drag) requestAnimationFrame(tick);
      else this.running = false;
    };
    requestAnimationFrame(tick);
  }

  #frame(dt) {
    const D = this.drag, S = D.S;
    // where the pinch should be by the end of this frame
    let hx, hy;
    if (D.phase === "drag") {
      hx = D.px; hy = D.py;
      D.zt = ClothSort.LIFT;
    } else {
      // landing: the pinch glides into its slot on a soft spring, the row
      // comes down and its hold on its shape firms up so it lies flat
      D.landT += dt;
      const w = 24, z = 1;
      D.lvx += (-(2 * z * w) * D.lvx - w * w * (D.x - D.tx)) * dt;
      D.lvy += (-(2 * z * w) * D.lvy - w * w * (D.y - D.ty)) * dt;
      hx = D.x + D.lvx * dt; hy = D.y + D.lvy * dt;
      D.zt = 0;
      D.shape = 1 + 14 * Math.min(1, D.landT / 0.35) ** 2;
    }
    const h = 1 / ClothSort.HZ;
    this.acc = Math.min(4 * h, this.acc + dt);
    const N = Math.floor(this.acc / h + 1e-6);
    this.acc -= N * h;
    const fx = D.x, fy = D.y;
    for (let s = 0; s < N; s++) {
      const t = (s + 1) / N;
      D.x = fx + (hx - fx) * t;
      D.y = fy + (hy - fy) * t;
      // the pinch rises and settles on a spring
      const w = 30, z = 0.85;
      D.zv += (-(2 * z * w) * D.zv - w * w * (D.z - D.zt)) * h;
      D.z += D.zv * h;
      if (D.z < 0) { D.z = 0; D.zv = 0; }
      S.pp.set(S.p);
      this.#step(h);
    }
    if (!N) { D.x = fx; D.y = fy; }
    this.#draw();
    // landed: flat, in place, still, so the real row takes over
    if (D.phase === "land") {
      let err = 0;
      const { p, o, n } = S;
      for (let i = 0; i < n; i++) {
        err = Math.max(err, Math.abs(p[3 * i] - (D.tx + o[3 * i])), Math.abs(p[3 * i + 1] - (D.ty + o[3 * i + 1])), p[3 * i + 2]);
      }
      if ((err < 0.12 && Math.abs(D.x - D.tx) < 0.05 && Math.abs(D.y - D.ty) < 0.05) || D.landT > 1.6) this.#finish();
    }
  }

  // ------------------------------------------------------------ WebGL

  #initGL() {
    const gl = this.gl;
    const vs = `#version 300 es
      in vec3 aP; in vec3 aN; in vec2 aUV;
      uniform vec2 uCanvas;
      out vec3 vN; out vec2 vUV;
      void main() {
        gl_Position = vec4(aP.x / uCanvas.x * 2.0 - 1.0, 1.0 - aP.y / uCanvas.y * 2.0, clamp(-aP.z / 400.0, -1.0, 1.0), 1.0);
        vN = aN; vUV = aUV;
      }`;
    const fs = `#version 300 es
      precision highp float;
      in vec3 vN; in vec2 vUV;
      uniform sampler2D uTex; uniform float uCell; uniform float uFold;
      out vec4 o;
      ${Dither.GLSL}
      void main() {
        vec4 c = texture(uTex, vUV);
        if (c.a < 0.003) discard;
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        // the library's cloth light (as cloth-drop.js): fold shadows and sheen
        // in ordered-dither dots, nothing at all on a flat sheet, so the
        // hand-off to the real row stays exact
        vec3 L = normalize(vec3(-0.4, -0.55, 1.0));
        float lit = dot(n, L) / L.z;
        float dark = clamp((1.0 - lit) * 1.7 - 0.06, 0.0, 1.0);
        float lite = clamp((lit - 1.0) * 1.5 - 0.05, 0.0, 1.0);
        float b = bayer4(gl_FragCoord.xy / uCell) + 1.0 / 32.0;
        float qd = (floor(dark * 4.0) + step(b, fract(dark * 4.0))) / 4.0;
        float ql = (floor(lite * 3.0) + step(b, fract(lite * 3.0))) / 3.0;
        vec3 rgb = c.rgb * (1.0 - qd * uFold) + vec3(ql * 0.11) * c.a;
        o = vec4(rgb, c.a);
      }`;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.prog = prog;
    this.uCanvas = gl.getUniformLocation(prog, "uCanvas");
    this.uCell = gl.getUniformLocation(prog, "uCell");
    this.uFold = gl.getUniformLocation(prog, "uFold");
    this.vbo = gl.createBuffer();
    this.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    const at = (name, size, off) => {
      const l = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, 32, off * 4);
    };
    this.stride = 8;
    at("aP", 3, 0); at("aN", 3, 3); at("aUV", 2, 6);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.frontFace(gl.CW);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  #upload(cv) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  }

  #clear() {
    const gl = this.gl;
    if (!gl) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  static #cr(a, b, c, d) { return (-a + 9 * b + 9 * c - d) / 16; }

  #draw() {
    const gl = this.gl, D = this.drag, S = D.S;
    const { nx, ny, ux, uy, U, T, V, rp } = S;
    const f = Math.min(1, this.acc * ClothSort.HZ);
    for (let i = 0; i < rp.length; i++) rp[i] = S.pp[i] + (S.p[i] - S.pp[i]) * f;
    const p = rp, cr = ClothSort.#cr;
    for (let j = 0; j < ny; j++) for (let i = 0; i < ux; i++) {
      const o = 3 * (j * ux + i);
      for (let c = 0; c < 3; c++) {
        if (i % 2 === 0) { T[o + c] = p[3 * (j * nx + i / 2) + c]; continue; }
        const i1 = (i - 1) / 2, i0 = Math.max(0, i1 - 1), i2 = i1 + 1, i3 = Math.min(nx - 1, i2 + 1);
        T[o + c] = cr(p[3 * (j * nx + i0) + c], p[3 * (j * nx + i1) + c], p[3 * (j * nx + i2) + c], p[3 * (j * nx + i3) + c]);
      }
    }
    for (let j = 0; j < uy; j++) for (let i = 0; i < ux; i++) {
      const o = 3 * (j * ux + i);
      for (let c = 0; c < 3; c++) {
        if (j % 2 === 0) { U[o + c] = T[3 * ((j / 2) * ux + i) + c]; continue; }
        const j1 = (j - 1) / 2, j0 = Math.max(0, j1 - 1), j2 = j1 + 1, j3 = Math.min(ny - 1, j2 + 1);
        U[o + c] = cr(T[3 * (j0 * ux + i) + c], T[3 * (j1 * ux + i) + c], T[3 * (j2 * ux + i) + c], T[3 * (j3 * ux + i) + c]);
      }
    }
    // perspective about the pinch; canvas origin is PAD up-left of the list
    const F = ClothSort.F, cx = D.x, cy = D.y, PAD = ClothSort.PAD;
    for (let j = 0; j < uy; j++) for (let i = 0; i < ux; i++) {
      const v = j * ux + i, o = 3 * v, w = 8 * v;
      const l = 3 * (j * ux + Math.max(0, i - 1)), r = 3 * (j * ux + Math.min(ux - 1, i + 1));
      const u = 3 * (Math.max(0, j - 1) * ux + i), d = 3 * (Math.min(uy - 1, j + 1) * ux + i);
      const ax = U[r] - U[l], ay = U[r + 1] - U[l + 1], az = U[r + 2] - U[l + 2];
      const bx = U[d] - U[u], by = U[d + 1] - U[u + 1], bz = U[d + 2] - U[u + 2];
      const x = U[o], y = U[o + 1], z = U[o + 2], k = F / (F - z);
      V[w] = cx + (x - cx) * k + PAD;
      V[w + 1] = cy + (y - cy) * k + PAD;
      V[w + 2] = z;
      V[w + 3] = ay * bz - az * by;
      V[w + 4] = az * bx - ax * bz;
      V[w + 5] = ax * by - ay * bx;
      V[w + 6] = i / (ux - 1);
      V[w + 7] = j / (uy - 1);
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    if (this.vlen !== V.length) { gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW); this.vlen = V.length; }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, V);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    if (this.iS !== S) { gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.idx, gl.STATIC_DRAW); this.iS = S; }
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform2f(this.uCanvas, this.cw, this.chh);
    gl.uniform1f(this.uCell, 2 * this.dpr);
    // fold shadows as deep as the theme's (--fabric-fold-shade: gentler on light cloth)
    const fold = parseFloat(getComputedStyle(this.list).getPropertyValue("--fabric-fold-shade"));
    gl.uniform1f(this.uFold, Number.isFinite(fold) ? fold : 0.62);
    // only the top layer of cloth: depth first, then colour
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.colorMask(false, false, false, false);
    gl.drawElements(gl.TRIANGLES, S.icount, gl.UNSIGNED_SHORT, 0);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.colorMask(true, true, true, true);
    gl.drawElements(gl.TRIANGLES, S.icount, gl.UNSIGNED_SHORT, 0);
  }

  /** stop (the component is leaving the page): no frame or GL context left running */
  destroy() {
    this.drag = null;
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
