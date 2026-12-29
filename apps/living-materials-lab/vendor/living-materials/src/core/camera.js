// The camera and the hands on it: drag to turn, right-drag or two fingers to move, wheel or pinch to come closer, arrow keys and +/-.
import { clamp, v3 } from './math.js';

export class Camera {
  constructor(options = {}) {
    this.position = [0, 0.3, 4];
    this.target = [0, 0, 0];
    this.up = [0, 1, 0];
    this.fov = 35;
    this.aperture = 0;
    this.focus = null;
    this.near = null;
    this.set(options);
  }

  /** @param {{position?:number[], target?:number[], up?:number[], fov?:number, aperture?:number, focus?:number|null, near?:number}} o fov is vertical, in degrees */
  set(o) {
    for (const k of ['position', 'target', 'up', 'fov', 'aperture', 'focus', 'near']) if (o[k] !== undefined) this[k] = Array.isArray(o[k]) ? [...o[k]] : o[k];
    return this;
  }

  toJSON() {
    const { position, target, fov, aperture, focus } = this;
    return { position: [...position], target: [...target], fov, aperture, focus };
  }

  /** Everything the renderer needs. `shift` moves the eye on the lens disc (world units) while the focus plane stays put. */
  view(aspect, shift = [0, 0], jitter = [0, 0]) {
    const F = v3.norm(v3.sub(this.target, this.position)), R = v3.norm(v3.cross(F, Math.abs(v3.dot(F, v3.norm(this.up))) > 0.9995 ? [0, 0, F[1] > 0 ? 1 : -1] : this.up)), U = v3.cross(R, F);
    const th = Math.tan((this.fov * Math.PI) / 360), tx = th * aspect, focus = this.focus ?? v3.len(v3.sub(this.target, this.position)), near = this.near ?? Math.max(0.01, focus * 0.02);
    const eye = v3.add(v3.add(this.position, R, shift[0]), U, shift[1]), sx = shift[0] / focus, sy = shift[1] / focus;
    // rows of the projection: reversed depth, far plane at infinity
    const make = (jx, jy) => {
      const x = v3.add(v3.mul(R, 1 / tx), F, jx + sx / tx), y = v3.add(v3.mul(U, 1 / th), F, jy + sy / th), w = F;
      return new Float32Array([x[0], y[0], 0, w[0], x[1], y[1], 0, w[1], x[2], y[2], 0, w[2], -v3.dot(x, eye), -v3.dot(y, eye), near, -v3.dot(w, eye)]);
    };
    return { eye, right: R, up: U, forward: F, tx, ty: th, near, focus, viewProj: make(jitter[0], jitter[1]), viewProjNow: make(0, 0), height: 1 / th };
  }

  /** World ray through a point of the picture, uv from the top left. */
  ray(u, v, aspect) {
    const c = this.view(aspect), x = (u * 2 - 1) * c.tx, y = (1 - v * 2) * c.ty;
    return { origin: this.position, direction: v3.norm(v3.add(v3.add(c.forward, c.right, x), c.up, y)) };
  }

}

export class Controls {
  constructor(stage, element) {
    this.stage = stage;
    this.element = element;
    this.enabled = true;
    this.pointers = new Map();
    this.spin = [0, 0];
    this.zoom = 0;
    this.slide = [0, 0];
    this.min = 0.2;
    this.max = 200;
    this.minPitch = -0.6;
    this.maxPitch = 1.5;
    this.off = [];
    const on = (type, fn, options) => {
      element.addEventListener(type, fn, options);
      this.off.push(() => element.removeEventListener(type, fn, options));
    };
    element.style.touchAction = 'none';
    if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) element.tabIndex = 0;
    on('pointerdown', (e) => {
      if (!this.enabled) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
      try { element.setPointerCapture(e.pointerId); } catch { /* synthetic events have no pointer to capture */ }
    });
    on('pointermove', (e) => this.move(e));
    const up = (e) => this.pointers.delete(e.pointerId);
    on('pointerup', up);
    on('pointercancel', up);
    on('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });
    on('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.zoom += clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * 0.0016;
    }, { passive: false });
    on('keydown', (e) => {
      if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = { ArrowLeft: [0.09, 0], ArrowRight: [-0.09, 0], ArrowUp: [0, 0.07], ArrowDown: [0, -0.07] }[e.key];
      if (k) this.spin = [this.spin[0] + k[0], this.spin[1] + k[1]];
      else if (e.key === '+' || e.key === '=') this.zoom -= 0.16;
      else if (e.key === '-' || e.key === '_') this.zoom += 0.16;
      else return;
      e.preventDefault();
    });
  }

  /** While a finger stirs matter (touch field, one pointer on an object) the camera holds still. */
  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p || !this.enabled) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, h = this.element.clientHeight || 1;
    if (this.pointers.size === 2) {
      const other = [...this.pointers].find(([id]) => id !== e.pointerId)[1], before = Math.hypot(p.x - other.x, p.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      this.zoom -= Math.log(after / Math.max(before, 1));
      this.slide = [this.slide[0] - dx / h / 2, this.slide[1] + dy / h / 2];
    } else if (p.stirs) { /* this finger belongs to the matter */
    } else if (p.button === 2 || p.button === 1 || e.shiftKey) this.slide = [this.slide[0] - dx / h, this.slide[1] + dy / h];
    else this.spin = [this.spin[0] - (dx / h) * 4.2, this.spin[1] + (dy / h) * 3.4];
    p.x = e.clientX;
    p.y = e.clientY;
  }

  /** Ease the camera towards what the hands asked for. */
  update(dt) {
    const k = 1 - Math.exp(-dt * 11), c = this.stage.camera, take = (v) => v * k;
    if (Math.abs(this.spin[0]) + Math.abs(this.spin[1]) + Math.abs(this.zoom) + Math.abs(this.slide[0]) + Math.abs(this.slide[1]) < 1e-5) return false;
    let d = v3.sub(c.position, c.target), r = v3.len(d), yaw = Math.atan2(d[0], d[2]), pitch = Math.asin(clamp(d[1] / r, -1, 1));
    yaw += take(this.spin[0]);
    pitch = clamp(pitch + take(this.spin[1]), Math.min(this.minPitch, pitch), Math.max(this.maxPitch, pitch));
    r = clamp(r * Math.exp(take(this.zoom)), this.min, this.max);
    if (this.slide[0] || this.slide[1]) {
      const v = c.view(1), s = 2 * v.ty * r;
      c.target = v3.add(v3.add(c.target, v.right, take(this.slide[0]) * s), v.up, take(this.slide[1]) * s);
    }
    this.spin = this.spin.map((v) => v * (1 - k));
    this.slide = this.slide.map((v) => v * (1 - k));
    this.zoom *= 1 - k;
    c.position = v3.add(c.target, [Math.sin(yaw) * Math.cos(pitch) * r, Math.sin(pitch) * r, Math.cos(yaw) * Math.cos(pitch) * r]);
    return true;
  }

  dispose() {
    this.off.forEach((f) => f());
    this.off = [];
  }
}
