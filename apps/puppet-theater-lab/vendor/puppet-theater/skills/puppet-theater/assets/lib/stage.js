// Puppet Theater (c) 2026 nqkane, https://github.com/nqkane. MIT License, see LICENSE.
// stage.js — the toy theatre: a booth front with an arch, curtains, a raked floor, a backcloth, wings, a warm
// pool of light, and FLATS (painted cut pieces) flown, slid, rocked and hung at different depths behind the arch.
//
// Coordinates: x right, y up, z toward the audience. The opening is W wide and H tall with its floor line at y = 0
// on the proscenium plane (z = ZF). The floor is RAKED: it climbs toward the back, so `y` for anything you place is
// measured from the floor AT ITS OWN DEPTH (y: 0 always stands on the boards). Depth lanes, back to front:
//     z -7.5 backcloth | -6 .. -2 far and mid flats | -1 .. 1 puppets | 1.5 .. 2 ground row | 2.4 curtain | 3 arch
//
// Exports: Theatre, Flat, ZF, ZB.

import * as THREE from 'three';
import { piece, pieceDefaults, glowDisc, stringMesh, S, Col, rng } from './paint.js';
import { resolveTheme } from './themes.js';

export const ZF = 3, ZB = -7.5, RAKE = 0.2;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (u) => u * u * (3 - 2 * u);

function offsetPoly(pts, d) {
  const n = pts.length, o = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
    let n1 = [b[1] - a[1], -(b[0] - a[0])], n2 = [c[1] - b[1], -(c[0] - b[0])];
    const l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1;
    n1 = [n1[0] / l1, n1[1] / l1]; n2 = [n2[0] / l2, n2[1] / l2];
    let m = [n1[0] + n2[0], n1[1] + n2[1]]; const lm = Math.hypot(...m) || 1; m = [m[0] / lm, m[1] / lm];
    const k = Math.min(2.2, 1 / Math.max(0.3, m[0] * n1[0] + m[1] * n1[1]));
    o.push([b[0] + m[0] * d * k, b[1] + m[1] * d * k]);
  }
  return o;
}

/** A flat: one painted cut piece standing, hanging or riding a mechanism in the set. Made by stage.flat(). */
export class Flat {
  constructor(stage, mesh, o) {
    this.stage = stage; this.mesh = mesh; this.o = o;
    this.home = { x: o.x ?? 0, y: o.y ?? 0, z: o.z ?? -3, rot: o.rot ?? 0, scale: o.scale ?? 1 };
    this.enter = o.enter || (o.hang ? 'fly' : 'rise');
    this.off = { x: 0, y: 0, vx: 0, vy: 0 }; this.goal = { x: 0, y: 0 }; this.delay = 0; this.isIn = true;
    this.sway = o.sway ? (typeof o.sway === 'number' ? { amp: o.sway } : o.sway) : null;
    this.rock = o.rock || null; this.drift = o.drift ? (typeof o.drift === 'number' ? { speed: o.drift } : o.drift) : null; this.spin = o.spin || 0; this.bob = o.bob ? (typeof o.bob === 'number' ? { amp: o.bob } : o.bob) : null;
    this.ph = (o.phase ?? stage.R() * TAU); this.spinA = 0; this.kick = 0; this.strings = [];
    const box = mesh.userData.box;
    if (o.hang) {
      const pts = Array.isArray(o.hang) ? o.hang : box.w > 1.6 ? [[box.x0 + box.w * 0.22, box.y1 - 0.04], [box.x1 - box.w * 0.22, box.y1 - 0.04]] : [[box.cx, box.y1 - 0.03]];
      for (const at of pts) { const m = stringMesh(stage.theme.pal.string, 0.02, 0.5); stage.stringsG.add(m); this.strings.push({ at, m }); }
    }
    if (o.out) { this.isIn = false; const p = this._outPos(); this.off.x = this.goal.x = p.x; this.off.y = this.goal.y = p.y; }
    this._apply(0);
  }
  _outPos() {
    const st = this.stage, b = this.mesh.userData.box, s = this.home.scale;
    if (this.enter === 'fly') return { x: 0, y: st.H + 3 - this.home.y - b.y0 * s };
    if (this.enter === 'slide-left') return { x: -(st.W / 2 + 2.5 + this.home.x + b.x1 * s), y: 0 };
    if (this.enter === 'slide-right') return { x: st.W / 2 + 2.5 - this.home.x - b.x0 * s, y: 0 };
    return { x: 0, y: -(this.home.y + b.y1 * s + 1.2) };
  }
  /** bring it on by its mechanism (fly: lowered on strings; slide-left / slide-right: pushed from a wing; rise: up through the floor) */
  in(delay = 0) { this.isIn = true; this.goal.x = 0; this.goal.y = 0; this.delay = delay; this.mesh.visible = true; return this; }
  /** take it off the same way */
  out(delay = 0) { this.isIn = false; const p = this._outPos(); this.goal.x = p.x; this.goal.y = p.y; this.delay = delay; return this; }
  /** move / turn / resize its home over `secs`: to({ x, y, z, rot, scale }, 2) */
  to(t, secs = 1.2, easing = ease) {
    const from = { ...this.home };
    this.stage.tween(secs, (u) => { for (const k in t) this.home[k] = lerp(from[k], t[k], u); }, easing);
    return this;
  }
  /** give it a knock: it swings and settles */
  nudge(deg = 6) { this.kick = deg; return this; }
  show() { this.mesh.visible = true; return this; }
  hide() { this.mesh.visible = false; for (const s of this.strings) s.m.visible = false; return this; }
  /** finish any entrance at once */
  settle() { this.delay = 0; this.off.x = this.goal.x; this.off.y = this.goal.y; this.off.vx = this.off.vy = 0; this.kickV = 0; this.kick = 0; this._apply(0); return this; }
  step(dt, t) {
    if (this.delay > 0) this.delay -= dt;
    else {
      const f = this.off, w = TAU * (this.enter === 'fly' ? 0.9 : 1.1), z = this.enter === 'fly' ? 0.5 : 0.68;
      f.vx += (w * w * (this.goal.x - f.x) - 2 * z * w * f.vx) * dt; f.x += f.vx * dt;
      f.vy += (w * w * (this.goal.y - f.y) - 2 * z * w * f.vy) * dt; f.y += f.vy * dt;
    }
    if (this.spin) this.spinA += this.spin * dt;
    // a knock decays as a damped swing
    if (this.kick || this.kickV) { const w = TAU * 0.8; this.kickV = (this.kickV || 0) + (-w * w * this.kick - 2 * 0.12 * w * (this.kickV || 0)) * dt; this.kick += this.kickV * dt; if (Math.abs(this.kick) < 0.01 && Math.abs(this.kickV) < 0.05) this.kick = this.kickV = 0; }
    this._apply(t);
  }
  _apply(t) {
    const st = this.stage, h = this.home, m = this.mesh;
    let x = h.x + this.off.x, y = st.floorY(h.z) + h.y + this.off.y, rot = h.rot + this.spinA;
    if (this.drift) { const span = st.W + (this.drift.margin ?? 7); x = ((((x + t * this.drift.speed + span / 2) % span) + span) % span) - span / 2; this._dx = x - h.x - this.off.x; }
    const L = this.o.pivot ?? (this.o.hang ? st.flyY - y : 0);
    let th = this.kick || 0;
    if (this.sway) th += (this.sway.amp ?? 1.2) * Math.sin((t * TAU) / (this.sway.period ?? 4.2) + this.ph);
    th += this.off.vx * -1.2 + (this.o.hang ? this.off.vy * 0.25 * Math.sin(this.ph) : 0);
    x += Math.sin(th * DEG) * L; y += (1 - Math.cos(th * DEG)) * L; rot += th * (this.o.hang ? 2.2 : 1);
    if (this.rock) { const r = this.rock, a = (t * TAU) / (r.period ?? 3) + (r.phase ?? this.ph); x += (r.x ?? 0.3) * Math.sin(a); y += (r.y ?? 0.1) * Math.cos(a); rot += (r.rot ?? 0) * Math.sin(a); }
    if (this.bob) y += (this.bob.amp ?? 0.1) * Math.sin((t * TAU) / (this.bob.period ?? 3) + this.ph);
    m.position.set(x, y, h.z); m.rotation.z = rot * DEG; m.scale.setScalar(h.scale);
    if (this.strings.length) {
      m.updateMatrixWorld(true); const v = new THREE.Vector3();
      for (const s of this.strings) { v.set(s.at[0], s.at[1], 0); m.localToWorld(v); s.m.visible = m.visible; s.m.set(v.x, v.y, v.z, h.x + this.off.x + (this._dx || 0) + (s.at[0] - (m.userData.box.cx)) * 0.9, st.flyY + 1, v.z); }
    }
  }
  dispose() {
    const m = this.mesh; m.parent && m.parent.remove(m);
    m.geometry.dispose(); for (const mat of [].concat(m.material)) { mat.map && mat.map.dispose(); mat.dispose(); }
    for (const s of this.strings) { s.m.parent && s.m.parent.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); }
  }
}

export class Theatre {
  /**
   * new Theatre({ mount, theme, w, h, arch, seed, capture, wings, motes })
   *   w, h     the opening in units (9 x 13 portrait; try 16 x 10 for a wide stage)
   *   theme    a THEMES name, a theme object, or { base: 'carnival', pal: {...} }
   *   capture  true: no pointer parallax, drawing buffer kept, nothing depends on wall time
   */
  constructor({ mount = document.body, theme, w = 9, h = 13, arch, seed = 1, capture = false, wings = true, motes = true, frame = 'booth', minW = 9, maxW = 24, curtain = 'rise' } = {}) {
    this.curtainStyle = curtain;
    this.frame = frame; this.autoW = w === 'auto'; this.minW = minW; this.maxW = maxW; this.H = h;
    mount.classList.add('pt-mount');
    if (this.autoW) w = this._fitW(mount);
    this.mount = mount; this.theme = resolveTheme(theme); this.W = w; this.H = h; this.capture = capture;
    this.archKind = arch || this.theme.arch; this.R = rng(seed); this.seed = seed;
    this.flyY = h + 3; this.t = 0; this.acc = 0;
    const pal = this.theme.pal;
    pieceDefaults({ edge: this.theme.edge, edgePale: pal.cream, edgeDark: pal.ink, pal });

    mount.classList.add('pt-mount');
    mount.style.setProperty('--pt-ink', pal.ink); mount.style.setProperty('--pt-cream', pal.cream);
    mount.style.setProperty('--pt-trim', pal.trim); mount.style.setProperty('--pt-lead', pal.lead);
    mount.style.setProperty('--pt-curtain', pal.curtain[1]); mount.style.setProperty('--pt-wall', pal.wall);
    mount.style.setProperty('--pt-font', this.theme.font);
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: capture, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.outputColorSpace = THREE.SRGBColorSpace;
    r.domElement.className = 'pt-canvas'; mount.appendChild(r.domElement);
    this.vig = document.createElement('div'); this.vig.className = 'pt-vignette'; mount.appendChild(this.vig);
    const G = this.theme.grade; r.domElement.style.filter = `saturate(${G.sat}) contrast(1.05)`;
    this.gradeEl = document.createElement('div'); this.gradeEl.className = 'pt-grade'; this.gradeEl.style.opacity = G.amount; this.gradeEl.style.background = `radial-gradient(ellipse 70% 60% at 50% 42%, ${G.light}, ${G.shadow} 85%)`; mount.appendChild(this.gradeEl);
    this.grain = document.createElement('div'); this.grain.className = 'pt-grain'; mount.appendChild(this.grain);

    const sc = (this.scene = new THREE.Scene()); sc.background = new THREE.Color(pal.wall);
    this.camera = new THREE.PerspectiveCamera(22, 1, 1, 400);
    this.house = new THREE.Group(); this.setG = new THREE.Group(); this.puppetsG = new THREE.Group(); this.stringsG = new THREE.Group();
    sc.add(this.house, this.setG, this.puppetsG, this.stringsG);
    this.flats = []; this.puppets = []; this.tweens = []; this.tickers = [];

    // light: a low ambient in the world's shadow colour, one warm key from the upper left through the arch, a
    // frontal fill so faces never go dead, and the footlights.
    this.amb = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); sc.add(this.amb);
    const key = (this.key = new THREE.SpotLight('#ffffff', 2.5, 0, 0.42, 0.85, 0));
    key.position.set(-w * 0.45, h + 7, 24); key.target.position.set(0, h * 0.42, -1.5);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 6; key.shadow.blurSamples = 16;
    key.shadow.camera.near = 8; key.shadow.camera.far = 60;
    key.angle = Math.atan2(Math.max(w, h) * 0.8, 26);
    sc.add(key, key.target);
    this.fill = new THREE.DirectionalLight('#ffffff', 0.5); this.fill.position.set(2, 3, 20); sc.add(this.fill);
    this.foot = new THREE.PointLight(pal.halo, 1, 0, 0); this.foot.position.set(0, -2.5, ZF + 7); sc.add(this.foot);

    this.cam = { zoom: 1, x: 0, y: h / 2, tz: 1, tx: 0, ty: h / 2, k: 1.4 }; this.par = { x: 0, y: 0, tx: 0, ty: 0 };
    this.moodNow = null; this.ambients = []; if (frame === 'open') { this.footGlows = []; this.halo = glowDisc(h * 0.62, pal.halo, 0.5); this.halo.position.set(0, h * 0.52, ZB + 0.25); this.house.add(this.halo); } else this._buildHouse(wings); if (motes) this._motes();
    this.backcloth(); this.floor(); this.mood(this.theme.mood, 0);
    this.curtainO = 0; this.curtainT = 0; this.curtainV = 0; this._curtain();

    this.resize = this.resize.bind(this); window.addEventListener('resize', this.resize); this.resize();
    if (!capture) {
      const onMove = (e) => { const b = mount.getBoundingClientRect(); this.par.tx = ((e.clientX - b.left) / b.width) * 2 - 1; this.par.ty = ((e.clientY - b.top) / b.height) * 2 - 1; };
      mount.addEventListener('pointermove', onMove);
      window.addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; this.par.tx = Math.max(-1, Math.min(1, e.gamma / 25)); this.par.ty = Math.max(-1, Math.min(1, (e.beta - 55) / 30)); });
    }
  }

  /** the opening width that fills this screen (w: 'auto'): portrait phones get ~9, a desktop 20+ */
  _fitW(mount) {
    const b = mount.getBoundingClientRect(), asp = Math.max(0.3, (b.width || 9) / (b.height || 16));
    const m = this.frame === 'open' ? 4.6 : 8, side = this.frame === 'open' ? 0 : 2.3;
    return Math.round(Math.max(this.minW, Math.min(this.maxW, (this.H + m) * asp - side)) * 2) / 2;
  }
  /** open stage only: refit the width to the screen and rebuild cloth, boards and curtain. Returns true if it changed. */
  refit() {
    if (!this.autoW || this.frame !== 'open') return false;
    const w = this._fitW(this.mount); if (Math.abs(w - this.W) < 1) return false;
    this.W = w; for (const s of this.strips) { this.house.remove(s.m); s.m.geometry.dispose(); s.m.material[0].map.dispose(); } if (this.drape) { this.house.remove(this.drape); this.drape.geometry.dispose(); this.drape.material[0].map.dispose(); }
    this._curtain(); this.backcloth(); this.floor(); this.halo.scale.setScalar(1); this.resize(); return true;
  }
  /** height of the boards at depth z */
  floorY(z) { return (ZF - z) * RAKE; }
  /** where the floor meets the backcloth, in backcloth paint coordinates */
  get horizon() { return this.floorY(ZB); }

  // ------------------------------------------------------------ the house (built once)
  _buildHouse(wings) {
    const { W, H } = this, T = this.theme, pal = T.pal, mx = 3.6, top = 5.2, bot = 6.5;
    // auditorium wall, with a window for the booth
    {
      const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
      x.fillStyle = pal.wall; x.fillRect(0, 0, n, n);
      x.setTransform(n / 4, 0, 0, -n / 4, 0, n);
      const P = { poly: (pts, col, a = 1) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); x.fill(); x.globalAlpha = 1; return P; } };
      const d = Col.light(pal.wall, 0.09);
      for (const [cx, cy] of [[1, 1], [3, 3]]) P.poly([[cx, cy - 0.9], [cx + 0.55, cy], [cx, cy + 0.9], [cx - 0.55, cy]], d).poly([[cx, cy - 0.5], [cx + 0.3, cy], [cx, cy + 0.5], [cx - 0.3, cy]], pal.wall);
      for (const [cx, cy] of [[3, 1], [1, 3]]) P.poly(S.star(4, 0.3, 0.1, 45, cx, cy), d);
      const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
      const sh = new THREE.Shape([[-90, -60], [90, -60], [90, 80], [-90, 80]].map(([a, b]) => new THREE.Vector2(a, b)));
      sh.holes.push(new THREE.Path([[-W / 2 - mx + 0.4, -bot + 0.4], [-W / 2 - mx + 0.4, H + top - 1.2], [W / 2 + mx - 0.4, H + top - 1.2], [W / 2 + mx - 0.4, -bot + 0.4]].map(([a, b]) => new THREE.Vector2(a, b))));
      const g = new THREE.ShapeGeometry(sh); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex })); m.position.z = ZF - 0.3; this.house.add(m);
    }
    // the booth front: one board with the arch cut out of it
    const hole = S.arch(W, H, this.archKind), x0 = -W / 2 - mx, x1 = W / 2 + mx, yT = H + top;
    const outer = [[x0, -bot], [x1, -bot], [x1, yT - 1.5], [x1 - 0.9, yT - 1.5], [x1 - 0.9, yT - 0.7], [W * 0.3, yT - 0.7], [W * 0.16, yT], [-W * 0.16, yT], [-W * 0.3, yT - 0.7], [x0 + 0.9, yT - 0.7], [x0 + 0.9, yT - 1.5], [x0, yT - 1.5]];
    const front = piece({ shape: outer, holes: [hole], ppu: 80, thick: 0.3, grain: 0.4, shadow: false, seed: this.seed + 1, edgeW: 0.035, paint: (p) => this._paintFront(p, hole, { x0, x1, yT, bot }) });
    front.position.z = ZF; front.receiveShadow = false; this.house.add(front); this.front = front;
    // valance: the swag across the top of the opening, deeper toward the sides
    {
      const n = 5, d = Math.min(2.4, H * 0.19), w = W + 1.6, pts = [], top_ = [[-w / 2, d * 0.9], [w / 2, d * 0.9]];
      const base = (x) => -d * 0.15 - d * 0.75 * (2 * x / w) ** 2;
      for (let i = 0; i < n; i++) for (let k = 0; k <= 7; k++) { const tt = k / 7, x = w / 2 - ((i + tt) / n) * w; pts.push([x, base(x) - d * 0.34 * Math.sin(tt * Math.PI)]); }
      const shape = top_.reverse().concat(pts.reverse());
      const v = piece({ shape, ppu: 96, thick: 0.05, shadow: false, seed: this.seed + 2, paint: (p) => { this._cloth(p, pal.curtain, 0.62); p.line(pts, 0.2, pal.trim).line(S.move(pts, 0, 0.26), 0.05, pal.trim, 0.8); for (let i = 0; i <= n; i++) { const x = -w / 2 + (i / n) * w; p.circle(x, base(x) + 0.02, 0.17, pal.trim).circle(x, base(x) + 0.02, 0.07, pal.curtain[0]); } } });
      v.position.set(0, H - d * 0.55, ZF - 0.22); v.receiveShadow = false; this.house.add(v);
    }
    // tied-back side drapes
    for (const s of [-1, 1]) {
      const a = W / 2, shape = [[-a - 1.4, -0.4], [-a + 0.55, -0.4], [-a + 1.05, H * 0.2], [-a + 1.12, H * 0.4], [-a + 0.62, H * 0.5], [-a + 1.1, H * 0.6], [-a + 1.75, H * 0.8], [-a + 2.3, H + 0.6], [-a - 1.4, H + 0.6]];
      const d = piece({ shape: s < 0 ? shape : S.mirror(shape), ppu: 96, thick: 0.05, shadow: false, seed: this.seed + 3 + s, paint: (p) => { this._cloth(p, pal.curtain, 0.55); const x = s * (-a + 0.2); p.poly([[x - 1.6, H * 0.47], [x + 1.6, H * 0.47], [x + 1.6, H * 0.53], [x - 1.6, H * 0.53]], pal.trim).circle(s * (-a + 0.66), H * 0.5, 0.2, pal.trim).circle(s * (-a + 0.66), H * 0.5, 0.08, pal.curtain[0]); } });
      d.position.z = ZF - 0.3; d.receiveShadow = false; this.house.add(d);
    }
    // wings: dark legs inside the arch that hide the edges of the set and step the depth
    if (wings) for (const [z, inset, k] of [[1.2, 0.2, 0.75], [-1.8, 0.6, 0.6], [-4.6, 1.0, 0.45]]) for (const s of [-1, 1]) {
      const wv = 3.2, col = Col.mix(Col.mix(pal.frame[0], pal.curtain[0], 0.25), pal.ink, k);
      const m = piece({ shape: S.rect(wv, H + 8, 0, H / 2), ppu: 40, thick: 0.05, edge: 'none', bevel: 0, seed: this.seed + 9 + z, paint: (p) => { p.fill(col).stripes({ angle: 90, w: 0.22, gap: 0.5, c: Col.light(col, 0.12), a: 0.5 }).stripes({ angle: 90, w: 0.16, gap: 0.56, c: pal.ink, a: 0.35, offset: 0.3 }); } });
      m.position.set(s * (W / 2 + wv / 2 - inset + 0.5), 0, z); this.house.add(m);
    }
    // footlights along the lip
    this.footGlows = [];
    const nF = T.footlights;
    for (let i = 0; i < nF; i++) {
      const x = nF === 1 ? 0 : -W / 2 + 1 + (i / (nF - 1)) * (W - 2);
      const shell = piece({ shape: S.scallops(0.78, 0.36, 1, -0.12, 8), thick: 0.06, shadow: false, seed: i + 40, paint: (p) => { p.fill(pal.frame[0]).facets({ strength: 0.4 }); for (let k = -2; k <= 2; k++) p.line([[k * 0.03, -0.12], [k * 0.15, 0.34]], 0.025, pal.trim, 0.75); p.band(-0.12, -0.04, pal.trim); } });
      shell.position.set(x, 0.1, ZF + 0.25); shell.receiveShadow = false; this.house.add(shell);
      const g = glowDisc(1.15, pal.halo, 0.3); g.position.set(x, 0.42, ZF + 0.12); this.house.add(g); this.footGlows.push(g);
    }
    // the halo: a soft additive glow on the backcloth behind the action
    this.halo = glowDisc(Math.max(W, H) * 0.62, pal.halo, 0.5); this.halo.position.set(0, H * 0.52, ZB + 0.25); this.house.add(this.halo);
  }
  _cloth(p, cols, k = 0.6) {
    p.fill(cols[1]);
    p.stripes({ angle: 90, w: 0.34 * k, gap: 0.62 * k, c: cols[0], a: 0.55 }).stripes({ angle: 90, w: 0.16 * k, gap: 0.8 * k, c: cols[2], a: 0.45, offset: 0.3 * k }).stripes({ angle: 90, w: 0.05, gap: 0.91 * k, c: cols[0], a: 0.5, offset: 0.52 * k });
    return p;
  }
  _paintFront(p, hole, { x0, x1, yT, bot }) {
    const { W, H } = this, T = this.theme, pal = T.pal, F = pal.frame, orn = T.ornament;
    p.fill(F[1]).woodgrain({ angle: 90, a: 0.2, w: 0.03 }).mottle({ c: [F[0], F[2]], size: 1.5, a: 0.16 });
    // sunburst behind the crest
    p.clip([[x0, H - 1], [x1, H - 1], [x1, yT], [x0, yT]], () => p.rays({ x: 0, y: H + 0.6, n: 26, c: F[2], a: 0.32, start: 0, sweep: 180 }));
    // pilasters
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + 1.75), hw = 0.95;
      p.vband(x - hw, x + hw, F[0], 0.9);
      p.clip([[x - hw + 0.16, -0.3], [x + hw - 0.16, -0.3], [x + hw - 0.16, H + 1], [x - hw + 0.16, H + 1]], () => {
        p.rect(x - hw, -1, hw * 2, H + 3, F[2], 0.55).diamonds({ size: [0.82, 1.5], c: F[0], a: 0.6, ox: x }).diamonds({ size: [0.82, 1.5], c: pal.trim, a: 0.5, ox: x + 0.41, oy: 0.75 });
      });
      p.vband(x - hw, x - hw + 0.12, pal.trim, 0.9).vband(x + hw - 0.12, x + hw, pal.trim, 0.9);
      for (let y = 1.6, i = 0; y < H; y += 3.1, i++) { p.circle(x, y, 0.5, F[0]); p.ring(x, y, 0.44, 0.06, pal.trim); orn(p, x, y, 0.28, i); }
      // capital and base
      p.rect(x - hw - 0.2, H + 0.9, hw * 2 + 0.4, 0.5, pal.trim).rect(x - hw - 0.1, H + 1.4, hw * 2 + 0.2, 0.22, F[0]).rect(x - hw - 0.2, -0.3, hw * 2 + 0.4, 0.34, pal.trim);
    }
    // mouldings round the arch, outermost first
    const body = hole.slice(1), ring = (d, c, a = 1) => p.poly([[hole[0][0] - d, -0.05], [hole[1][0] + d, -0.05]].concat(offsetPoly(hole, d).slice(2)), c, a);
    ring(0.86, F[0], 0.85); ring(0.74, pal.trim); ring(0.62, F[0]); ring(0.55, pal.curtain[1]); ring(0.2, F[0]); ring(0.13, pal.trim);
    // ornament beads on the coloured band
    const mid = [[hole[1][0] + 0.375, 0.6]].concat(offsetPoly(hole, 0.375).slice(2), [[hole[0][0] - 0.375, 0.6]]);
    let acc = 0.5, i = 0;
    for (let k = 0; k < mid.length - 1; k++) {
      const a = mid[k], b = mid[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let dpos = acc;
      while (dpos < L) { const u = dpos / L, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; if (i % 2) p.circle(x, y, 0.07, pal.trim, 0.9); else orn(p, x, y, 0.13, i); i++; dpos += 0.62; }
      acc = dpos - L;
    }
    // spandrels and crest
    for (const s of [-1, 1]) { const x = s * (W / 2 - 0.25), y = H + 0.1; p.circle(x, y, 0.62, F[0], 0.9); p.ring(x, y, 0.55, 0.07, pal.trim); orn(p, x, y, 0.34, s + 2); }
    const cy = H + 1.95;
    if (T.crest) T.crest(p, 0, cy, 1.1);
    else {
      p.poly(S.star(16, 1.45, 1.08, 0, 0, cy), pal.trim, 0.95).circle(0, cy, 1.0, F[0]); p.ring(0, cy, 0.84, 0.08, pal.curtain[2]); p.circle(0, cy, 0.7, pal.curtain[1]); orn(p, 0, cy, 0.46, 0);
      for (const s of [-1, 1]) { p.poly([[s * 1.6, cy + 0.42], [s * 4.0, cy + 0.2], [s * 3.7, cy - 0.08], [s * 4.1, cy - 0.38], [s * 1.6, cy - 0.42]], pal.curtain[1]).poly([[s * 1.6, cy + 0.42], [s * 4.0, cy + 0.2], [s * 3.82, cy + 0.03], [s * 1.6, cy + 0.1]], pal.curtain[2], 0.7); orn(p, s * 2.7, cy - 0.08, 0.18, 5); }
    }
    p.band(yT - 1.5, yT - 1.32, pal.trim).band(H + 4.42, H + 4.5, pal.trim, 0.7);
    // the apron: the stage lip and the board under it, where the story card hangs
    p.band(-bot, -0.02, F[0]);
    p.clip([[x0, -bot], [x1, -bot], [x1, -0.36], [x0, -0.36]], () => p.stripes({ angle: 90, w: 0.05, gap: 1.05, c: F[2], a: 0.45 }).woodgrain({ angle: 90, a: 0.16, c: F[2] }));
    p.band(-0.36, -0.02, pal.trim).band(-0.36, -0.28, Col.dark(pal.trim, 0.45)).band(-0.5, -0.42, pal.trim, 0.8);
    p.zigzag({ y: -0.86, h: 0.28, period: 0.56, c: pal.curtain[1], a: 0.95 });
    for (let x = -W / 2 - 2.8, k = 0; x <= W / 2 + 2.8; x += 1.12, k++) orn(p, x, -bot + 0.8, 0.2, k);
    p.band(-bot + 1.3, -bot + 1.38, pal.trim, 0.7);
  }

  // ------------------------------------------------------------ curtain
  _curtain() {
    const { W, H } = this, pal = this.theme.pal, open = this.frame === 'open', half = this.curtHalf = W / 2 + (open ? 2.8 : 0.5), N = Math.max(6, Math.ceil(half / 0.6)), sw = (half / N) * 1.16, drop = open ? 5.2 : 0;
    this.strips = []; this.drape = null;
    if (this.curtainStyle !== 'part') {
      // 'rise': ONE cloth with painted pleats and a scalloped, fringed hem, hauled straight up; nothing can tear or step
      // the hem lands ON the boards at the curtain's depth (never through them): a straight fringed hem, scallops painted above it
      const cz = ZF - 0.62, w = half * 2 + 1.5, top = H + 1.6, y0 = this.floorY(cz) + 0.2 + 0.02, n = Math.max(5, Math.round(w / 2.4)), sc = w / n, dip = 0.5;
      const shape = S.rect(w, top - y0, 0, (top + y0) / 2);
      const hem = (dy) => { const pts = []; for (let k = 0; k < n; k++) for (let j = 0; j <= 10; j++) { const u = j / 10; pts.push([-w / 2 + (k + u) * sc, y0 + 0.95 - dip * Math.sin(u * Math.PI) + dy]); } return pts; };
      const m = piece({
        shape, ppu: 48, thick: 0.04, edge: 'none', bevel: 0, shadow: false, grain: 0.2, seed: this.seed + 60,
        paint: (p) => {
          p.fill(pal.curtain[1]).stripes({ angle: 90, w: 0.34, gap: 0.42, c: pal.curtain[0], a: 0.6 }).stripes({ angle: 90, w: 0.1, gap: 0.66, c: pal.curtain[2], a: 0.45, offset: 0.36 });
          for (let k = 0; k < 5; k++) p.rect(-w, y0, w * 2, 2.6 - k * 0.5, pal.curtain[0], 0.1);
          p.rect(-w, y0, w * 2, 0.34, pal.trim, 0.95).rect(-w, y0 + 0.34, w * 2, 0.07, Col.dark(pal.trim, 0.45), 0.9);
          p.clip([[-w, y0], [w, y0], [w, y0 + 0.3], [-w, y0 + 0.3]], () => p.stripes({ angle: 90, w: 0.05, gap: 0.09, c: Col.dark(pal.trim, 0.4), a: 0.7 }));
          p.line(hem(0.25), 0.22, pal.trim, 0.95).line(hem(0.06), 0.06, Col.dark(pal.trim, 0.45), 0.9).line(hem(0.52), 0.06, pal.trim, 0.8);
          for (let k = 0; k <= n; k++) p.circle(-w / 2 + k * sc, y0 + 1.2, 0.17, pal.trim).circle(-w / 2 + k * sc, y0 + 1.2, 0.07, Col.dark(pal.trim, 0.45));
          const orn = this.theme.curtainMotif || this.theme.ornament;
          for (let x = -w / 2 + 0.8, c = 0; x < w / 2; x += 1.52, c++) for (let y = 3.0, r = 0; y < top - 0.4; y += 2.2, r++) orn(p, x, y + (c % 2) * 1.1, 0.17, c + r);
        },
      });
      m.receiveShadow = false; m.material[0].color.set('#d8d0cc'); this.house.add(m); this.drape = m; this.drapeLift = top - y0 + 1.4;
      this._curtainApply(); return;
    }
    const yb = this.floorY(ZF - 0.62) + 0.22; // hem rests on the boards, never through them
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
      const m = piece({
        shape: S.rect(sw, H + 1.6 - yb, 0, (H + 1.6 + yb) / 2), ppu: 56, thick: 0.04, edge: 'none', bevel: 0, shadow: false, seed: this.seed + 60 + i + (s > 0 ? 10 : 0),
        paint: (p) => {
          p.gradient(pal.curtain[0], pal.curtain[0], 0, pal.curtain[2]).vband(-sw * 0.08, sw * 0.14, pal.curtain[1], 0.5);
          p.band(0.5, 0.95, pal.trim).band(1.05, 1.13, pal.trim, 0.8).band(0.5, 0.58, Col.dark(pal.trim, 0.4));
          for (let y = 2.4, k = 0; y < H + 1; y += 2.2, k++) (this.theme.curtainMotif || this.theme.ornament)(p, ((k + i) % 2 ? 0.12 : -0.12) * sw, y + (i % 2) * 1.1, 0.17, k + i);
        },
      });
      m.receiveShadow = false; m.material[0].color.set('#d8d0cc');
      this.house.add(m); this.strips.push({ m, s, i, N, sw });
    }
    this._curtainApply();
  }
  _curtainApply() {
    const { W, H } = this, o = Math.max(0, Math.min(1, this.curtainO)), open = this.frame === 'open';
    const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
    if (this.drape) {
      // eased haul with a small settle at each end: the cloth dips a touch before it goes and lands softly
      const k = sm(o), m = this.drape; m.position.set(0, -0.2 + this.drapeLift * k, ZF - 0.62); m.visible = k < 0.999; return;
    }
    for (const { m, s, i, N } of this.strips) {
      const closed = ((i + 0.5) / N) * this.curtHalf, d = (i + 0.5) / N;
      if (this.curtainStyle === 'part') {
        const wide = this.curtHalf + 0.25 + i * 0.16, k = sm(o * 1.25 - (1 - i / N) * 0.25);
        m.position.set(s * lerp(closed, wide, k), -0.2, ZF - 0.62 + (i % 2) * 0.05); m.rotation.y = (i % 2 ? 1 : -1) * (0.1 + k * 1.0) * s; m.rotation.z = 0;
      } else {
        // 'rise': the whole cloth is hauled up in one soft swag, the middle leading and the sides following
        const k = sm(o * 1.12 - d * d * 0.12), lift = (H + (open ? 5.2 : 0) + 2.2) * k, gather = Math.sin(Math.min(1, o * 1.1) * Math.PI);
        m.position.set(s * closed * (1 - 0.035 * gather), -0.2 + lift, ZF - 0.62 + (i % 2) * 0.05);
        m.rotation.y = (i % 2 ? 1 : -1) * (0.1 + 0.16 * gather) * s; m.rotation.z = -s * 0.012 * gather * d; m.visible = k < 0.999;
      }
    }
  }
  /** open (true) or close (false) the main curtain. Returns seconds it takes. */
  curtain(open = true, instant = false) { this.curtainT = open ? 1 : 0; if (instant) { this.curtainO = this.curtainT; this.curtainV = 0; this._curtainApply(); } return this.curtainStyle === 'part' ? 1.9 : 2.4; }

  // ------------------------------------------------------------ the set (rebuilt each act)
  /**
   * Paint the backcloth: the far painted sky / wall. paint(p) works in cloth coordinates: x across (0 = centre),
   * y up, with y = stage.horizon where the floor meets it and y = stage.H + 2 at the top of what the arch shows.
   * With no argument: the theme's sky with a painted glow.
   */
  backcloth(paint) {
    const { W, H } = this, pal = this.theme.pal, w = W + 13, h = H + 10; this.clothW = w;
    if (this.cloth) { this.house.remove(this.cloth); this.cloth.geometry.dispose(); this.cloth.material[0].map.dispose(); }
    const hz = this.horizon; this._clothCustom = !!paint;
    const m = piece({
      shape: S.rect(w, h, 0, h / 2 - 2), ppu: 64, thick: 0.02, edge: 'none', bevel: 0, grain: 0.45, shadow: false, seed: this.seed + 20,
      paint: paint || ((p) => p.gradient(pal.sky[0], pal.sky[1], 90).mottle({ c: [Col.light(pal.sky[1], 0.3), Col.dark(pal.sky[0], 0.25)], size: 1.1, a: 0.16 }).glow(0, hz + H * 0.42, H * 0.6, Col.light(pal.sky[1], 0.5), 0.5)),
    });
    m.position.set(0, 0, ZB); this.house.add(m); this.cloth = m; return m;
  }
  /**
   * Paint the boards. paint(p) works in floor coordinates: x across (0 = centre), y = 0 at the footlights to
   * y = stage.floorDepth at the backcloth. With no argument: planks and a painted medallion.
   */
  floor(paint) {
    const { W } = this, pal = this.theme.pal, w = W + 12, ang = Math.atan(RAKE), len = (ZF - ZB + 0.6) / Math.cos(ang), fore = this.frame === 'open' ? 9 : 0;
    this.floorDepth = len; this.floorFore = fore; this._floorCustom = !!paint;
    if (this.boards) { this.house.remove(this.boards); this.boards.geometry.dispose(); this.boards.material[0].map.dispose(); }
    const m = piece({
      shape: S.rect(w, len + fore, 0, (len - fore) / 2), ppu: 72, thick: 0.02, edge: 'none', bevel: 0, grain: 0.4, shadow: false, seed: this.seed + 21,
      paint: paint || ((p) => {
        p.gradient(pal.floor[1], pal.floor[0], 90).stripes({ angle: 90, w: 0.05, gap: 0.95, c: Col.dark(pal.floor[0], 0.5), a: 0.55 }).woodgrain({ angle: 90, a: 0.18 });
        p.stripes({ angle: 0, w: 0.04, gap: 2.3, c: Col.dark(pal.floor[0], 0.5), a: 0.4 }).mottle({ c: [Col.light(pal.floor[1], 0.2), pal.ink], size: 0.9, a: 0.12 });
      }),
    });
    m.rotation.x = -(Math.PI / 2 - ang); m.position.set(0, 0, ZF + 0.05); m.castShadow = false; m.receiveShadow = true;
    this.house.add(m); this.boards = m; return m;
  }
  /**
   * Add a flat to the set. Takes everything piece() takes (shape, paint, seed, thick, edge, glow ...) plus:
   *   x, y, z     where: x across, y above the boards at that depth, z depth lane (-7 far .. 2 near)
   *   rot, scale
   *   hang        true | [[x,y]...] hang it on strings from the flies (it then sways as a pendulum)
   *   sway        degrees or { amp, period }: idle pendulum swing        rock  { x, y, rot, period, phase }: wave rows, boats
   *   bob         units or { amp, period }                              spin  degrees per second (gears, suns, wheels)
   *   drift       units per second or { speed, margin }: crosses the stage and comes round again (clouds, fish, birds)
   *   enter       'fly' | 'slide-left' | 'slide-right' | 'rise': its mechanism for in() / out()
   *   out         true: start off stage and wait for .in()
   *   haze        0..1 how far it sinks into the theme's haze colour (default: by depth); false for none
   */
  flat(o) {
    const mesh = o.mesh || piece({ seed: (o.name || '') + this.flats.length, ...o });
    const z = o.z ?? -3;
    if (o.haze !== false && !o.glow && mesh.material[0].isMeshLambertMaterial) {
      const k = o.haze ?? Math.max(0, Math.min(0.55, (-z - 1.5) / 11));
      mesh.material[0].color.set(Col.mix('#ffffff', this.theme.pal.haze, k));
    }
    this.setG.add(mesh);
    const f = new Flat(this, mesh, { ...o, z }); this.flats.push(f); return f;
  }
  /** an additive glow in the set (a lamp bloom, moon haze, a magic spark). Returns a Flat. */
  glow({ r = 1, color, opacity = 0.5, ...o } = {}) {
    const m = glowDisc(r, color || this.theme.pal.halo, opacity); m.userData.box = { x0: -r, x1: r, y0: -r, y1: r, cx: 0, cy: 0, w: r * 2, h: r * 2 };
    m.material = [m.material]; m.geometry.addGroup(0, Infinity, 0); return this.flat({ ...o, mesh: m, haze: false });
  }
  /** put a puppet into this theatre (it starts hidden: place() or enter() it) */
  add(puppet) { puppet.stage = this; this.puppetsG.add(puppet.root); this.puppets.push(puppet); return puppet; }
  /** strike the set: every flat, tween and ticker goes; puppets stay but are reset and hidden */
  clear() {
    for (const f of this.flats) f.dispose(); this.flats = []; this.tweens = []; this.tickers = [];
    for (const a of this.ambients) { this.setG.remove(a.pts); a.pts.geometry.dispose(); a.pts.material.dispose(); } this.ambients = [];
    for (const p of this.puppets) p.reset();
    if (this._clothCustom) this.backcloth(); if (this._floorCustom) this.floor();
    this.cam.tz = 1; this.cam.tx = 0; this.cam.ty = this.H / 2; this.spot(0, this.H * 0.52);
  }

  // ------------------------------------------------------------ light and lens
  /** fade to a lighting state: a theme mood name, or { amb, key, foot, halo, vig } (missing keys keep their value) */
  mood(m, secs = 1.6) {
    const M = typeof m === 'string' ? this.theme.moods[m] : m;
    if (!M) throw new Error(`unknown mood "${m}" (have: ${Object.keys(this.theme.moods).join(', ')})`);
    const cur = this.moodNow || M, to = { ...cur, ...M }; this.moodName = typeof m === 'string' ? m : 'custom';
    const from = { amb: [cur.amb[0], cur.amb[1]], key: [cur.key[0], cur.key[1]], foot: cur.foot, halo: [cur.halo[0], cur.halo[1]], vig: cur.vig };
    const apply = (u) => {
      const s = { amb: [Col.mix(from.amb[0], to.amb[0], u), lerp(from.amb[1], to.amb[1], u)], key: [Col.mix(from.key[0], to.key[0], u), lerp(from.key[1], to.key[1], u)], foot: lerp(from.foot, to.foot, u), halo: [Col.mix(from.halo[0], to.halo[0], u), lerp(from.halo[1], to.halo[1], u)], vig: lerp(from.vig, to.vig, u) };
      this.moodNow = s;
      this.amb.color.set(s.amb[0]); this.amb.groundColor.set(Col.mix(s.amb[0], this.theme.pal.ink, 0.35)); this.amb.intensity = s.amb[1];
      this.key.color.set(s.key[0]); this.key.intensity = s.key[1]; this.fill.color.set(Col.mix(s.key[0], s.amb[0], 0.5)); this.fill.intensity = 0.22 * s.key[1];
      this.foot.intensity = s.foot * 0.55; for (const g of this.footGlows) g.material.opacity = 0.12 + s.foot * 0.32;
      this.halo.material.color.set(s.halo[0]); this.halo.material.opacity = s.halo[1];
      this.vig.style.opacity = s.vig;
    };
    if (secs <= 0) apply(1); else this.tween(secs, apply);
    return secs;
  }
  /** aim the pool of light and the halo at a point of the acting plane */
  spot(x = 0, y = this.H * 0.5, secs = 1) {
    const kt = this.key.target.position, hp = this.halo.position, f = { x: kt.x, y: kt.y, hx: hp.x, hy: hp.y };
    const ap = (u) => { kt.x = lerp(f.x, x * 0.8, u); kt.y = lerp(f.y, y * 0.8, u); hp.x = lerp(f.hx, x, u); hp.y = lerp(f.hy, y, u); };
    if (secs <= 0) ap(1); else this.tween(secs, ap); return this;
  }
  /** move the lens: view({ zoom: 1.5, x: 1, y: 5 }) pushes in on that point; view() returns to the full stage. */
  view({ zoom = 1, x = 0, y = this.H / 2, speed = 1.4 } = {}) { this.cam.tz = zoom; this.cam.tx = x; this.cam.ty = y; this.cam.k = speed; return this; }
  /** a quick jolt (thunder, a fall, a slammed door) */
  shake(amount = 0.25, secs = 0.5) { this._shake = { a: amount, t: secs, d: secs }; return this; }

  // ------------------------------------------------------------ time
  /** run fn(u) with u going 0 -> 1 over `secs` of stage time */
  tween(secs, fn, easing = ease) { const tw = { t: 0, d: Math.max(1e-4, secs), fn, easing }; this.tweens.push(tw); return tw; }
  /** run fn(dt, t) every step until the set is cleared (for your own mechanisms) */
  tick(fn) { this.tickers.push(fn); return fn; }
  /** advance the world by dt seconds, in fixed 1/60 s substeps (deterministic) */
  step(dt) {
    this.acc += dt; let n = 0;
    while (this.acc >= 1 / 60 - 1e-9 && n < 600) { this._sub(1 / 60); this.acc -= 1 / 60; n++; }
  }
  _sub(dt) {
    this.t += dt; const t = this.t;
    this.tweens = this.tweens.filter((tw) => { tw.t += dt; const u = Math.min(1, tw.t / tw.d); tw.fn(tw.easing(u)); return u < 1; });
    for (const fn of this.tickers) fn(dt, t);
    for (const f of this.flats) f.step(dt, t);
    for (const p of this.puppets) if (p.root.visible) p.step(dt);
    if (this.curtainStyle === 'part') { const w = TAU * 0.62; this.curtainV += (w * w * (this.curtainT - this.curtainO) - 2 * 1.0 * w * this.curtainV) * dt; this.curtainO += this.curtainV * dt; }
    else { const d = this.curtainT - this.curtainO, st = dt / 2.3; this.curtainV = Math.abs(d) > 1e-4 ? 1 : 0; this.curtainO = Math.abs(d) <= st ? this.curtainT : this.curtainO + Math.sign(d) * st; }
    if (Math.abs(this.curtainV) > 1e-4 || Math.abs(this.curtainT - this.curtainO) > 1e-4) this._curtainApply();
    const c = this.cam, k = Math.min(1, dt * c.k * 2.2); c.zoom += (c.tz - c.zoom) * k; c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k;
    this.par.x += (this.par.tx - this.par.x) * Math.min(1, dt * 3); this.par.y += (this.par.ty - this.par.y) * Math.min(1, dt * 3);
    if (this.motes) { const a = this.motes.geometry.attributes.position, s = this.motes.userData.seeds; for (let i = 0; i < a.count; i++) { a.setX(i, s[i * 4] + Math.sin(t * 0.21 + s[i * 4 + 3] * 9) * 0.7); a.setY(i, ((s[i * 4 + 1] + t * (0.05 + s[i * 4 + 3] * 0.09)) % (this.H + 1))); } a.needsUpdate = true; }
    for (const a of this.ambients) a.step(dt, t);
    if (this._shake) { this._shake.t -= dt; if (this._shake.t <= 0) this._shake = null; }
    this._camera();
  }
  /**
   * Weather and small life in the air, as drifting specks: 'dust' | 'snow' | 'rain' | 'bubbles' | 'leaves' | 'fireflies'
   * | 'embers' | 'stars'. { n, color, size, opacity, speed }. Cleared with the set.
   */
  ambient(kind = 'dust', o = {}) {
    const K = { dust: [40, 0.12, 0.35, 0.06, 1], snow: [90, 0.16, 0.85, -0.9, 0], rain: [140, 0.09, 0.5, -11, 0], bubbles: [45, 0.2, 0.5, 0.8, 0], leaves: [26, 0.24, 0.9, -0.7, 0], fireflies: [30, 0.22, 0.95, 0.05, 1], embers: [40, 0.13, 0.9, 0.9, 1], stars: [60, 0.14, 0.9, 0, 1] }[kind] || [40, 0.12, 0.4, 0.06, 1];
    const n = o.n ?? K[0], R = rng(this.seed + 31 + this.ambients.length), W = this.W + 6, H = this.H + 2, pos = new Float32Array(n * 3), sd = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { sd[i * 4] = R.range(-W / 2, W / 2); sd[i * 4 + 1] = R.range(0, H); sd[i * 4 + 2] = R.range(-5, 2.4); sd[i * 4 + 3] = R(); pos[i * 3 + 2] = sd[i * 4 + 2]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
    if (kind === 'bubbles') { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(16, 16, 11, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fill(); }
    else if (kind === 'leaves') { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(16, 16, 13, 6, 0.6, 0, 7); x.fill(); }
    else if (kind === 'rain') { x.fillStyle = '#fff'; x.fillRect(14, 0, 3, 32); }
    else { const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(kind === 'snow' ? 0.6 : 0.3, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); }
    const glowy = K[4] || kind === 'bubbles';
    const mat = new THREE.PointsMaterial({ size: o.size ?? K[1], map: new THREE.CanvasTexture(c), color: o.color || (kind === 'leaves' ? this.theme.pal.accent : glowy ? this.theme.pal.halo : this.theme.pal.cream), transparent: true, opacity: o.opacity ?? K[2], blending: K[4] ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false });
    const pts = new THREE.Points(g, mat); this.setG.add(pts);
    const vy = (o.speed ?? 1) * K[3], a = g.attributes.position;
    const amb = { pts, kind, step: (dt, t) => {
      for (let i = 0; i < n; i++) {
        const s = sd[i * 4 + 3], wob = kind === 'rain' ? 0 : Math.sin(t * (0.3 + s) + s * 20) * (kind === 'fireflies' ? 0.9 : 0.5);
        let y = sd[i * 4 + 1] + t * vy * (0.6 + s * 0.8) + (kind === 'fireflies' || kind === 'stars' ? Math.sin(t * 0.5 + s * 30) * 0.6 : 0);
        y = ((y % H) + H) % H; a.setXYZ(i, sd[i * 4] + wob + (kind === 'rain' ? -y * 0.12 : 0), y, sd[i * 4 + 2]);
      }
      a.needsUpdate = true; if (kind === 'fireflies' || kind === 'stars') mat.opacity = (o.opacity ?? K[2]) * (0.75 + 0.25 * Math.sin(t * 2.1));
    } };
    amb.step(0, this.t); this.ambients.push(amb); return amb;
  }
  _motes() {
    const n = 46, pos = new Float32Array(n * 3), seeds = new Float32Array(n * 4), R = rng(this.seed + 5);
    for (let i = 0; i < n; i++) { seeds[i * 4] = R.range(-this.W / 2, this.W / 2); seeds[i * 4 + 1] = R.range(0, this.H); seeds[i * 4 + 3] = R(); pos[i * 3] = seeds[i * 4]; pos[i * 3 + 1] = seeds[i * 4 + 1]; pos[i * 3 + 2] = R.range(-3, 2.2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.13, map: new THREE.CanvasTexture(c), color: this.theme.pal.halo, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.motes.userData.seeds = seeds; this.house.add(this.motes);
  }

  // ------------------------------------------------------------ camera and frame
  /** margins of the composed frame round the opening, in units */
  get frameBox() { const m = this.frame === 'open' ? { side: 0, top: 0.3, bottom: 4.3 } : { side: 1.15, top: 3.0, bottom: 5.0 }; return { ...m, w: this.W + m.side * 2, h: this.H + m.top + m.bottom, cy: (this.H + m.top - m.bottom) / 2 }; }
  resize() {
    const b = this.mount.getBoundingClientRect(), w = Math.max(2, b.width), h = Math.max(2, b.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.capture ? 1 : 2)); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.vw = w; this.vh = h;
    const f = this.frameBox, tan = Math.tan((this.camera.fov * DEG) / 2);
    this.dist = Math.max(f.h, f.w / this.camera.aspect) / (2 * tan);
    this._camera(); if (this.onResize) this.onResize();
  }
  _camera() {
    const f = this.frameBox, c = this.cam, k = 1 - 1 / c.zoom, t = this.t;
    const lx = c.x * k, ly = f.cy + (c.y - f.cy) * k;
    let px = this.par.x * 1.7 + Math.sin(t * 0.23) * 0.22, py = -this.par.y * 0.9 + Math.sin(t * 0.17 + 1) * 0.12;
    if (this._shake) { const a = this._shake.a * (this._shake.t / this._shake.d); px += Math.sin(t * 91) * a; py += Math.sin(t * 77 + 2) * a; }
    this.camera.position.set(lx + px, ly + py, ZF + this.dist / c.zoom); this.camera.lookAt(lx, ly, ZF);
  }
  /** stage point -> CSS pixels inside the mount */
  project(x, y, z = ZF) { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.vw, y: (-v.y * 0.5 + 0.5) * this.vh }; }
  /** CSS rectangle of the apron panel under the stage, where the story card sits */
  apronRect() { const hw = this.frame === 'open' ? Math.min(this.W / 2 - 0.35, 5.2) : this.W / 2 + 0.45, o = this.frame === 'open', a = this.project(-hw, o ? -0.45 : -1.2), b = this.project(hw, o ? -3.05 : -3.72); return { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y }; }
  render() { this.renderer.render(this.scene, this.camera); }
  dispose() { window.removeEventListener('resize', this.resize); this.renderer.dispose(); this.renderer.domElement.remove(); this.vig.remove(); this.grain.remove(); }
}
