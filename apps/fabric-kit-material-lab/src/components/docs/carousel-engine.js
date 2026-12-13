/*
 * carousel-engine.js — the docs' variations carousel: one example per screen,
 * switched by the dot tabs (the same carousel as the Cloth UI pages).
 *
 *   new Carousel(slidesEl, dotsEl, { onChange: i => … });
 *
 * The dots switch screens (← → move between them too); a horizontal drag or
 * swipe follows the pointer 1:1, resists past either end, and settles on
 * release by distance or by flick speed. A drag that starts on a control
 * (a slider, a field, anything marked data-no-swipe) is left to the control.
 */
export class Carousel {
  static CONTROLS = '[data-no-swipe], [role="slider"], input, textarea, select, [contenteditable="true"]';

  constructor(root, dots, { onChange } = {}) {
    this.root = root;
    this.track = root.querySelector(".docs-track");
    this.slides = [...root.querySelectorAll(".docs-slide")];
    this.dots = [...dots.querySelectorAll(".docs-dot")];
    this.onChange = onChange;
    this.i = 0;
    this.ac = new AbortController();
    const sig = { signal: this.ac.signal };
    this.dots.forEach((d, i) => d.addEventListener("click", () => this.go(i), sig));
    dots.addEventListener("keydown", e => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      this.go(this.i + step);
      this.dots[this.i].focus();
    }, sig);
    root.addEventListener("pointerdown", e => this.#down(e), sig);
  }

  /** stop listening (when the carousel leaves the page) */
  destroy() { this.ac.abort(); }

  go(i) {
    i = Math.max(0, Math.min(this.slides.length - 1, i));
    const changed = i !== this.i;
    this.i = i;
    this.track.removeAttribute("data-dragging");
    this.track.style.transform = `translateX(${-100 * i}%)`;
    this.slides.forEach((s, k) => { s.inert = k !== i; });
    this.dots.forEach((d, k) => {
      d.setAttribute("aria-selected", String(k === i));
      d.tabIndex = k === i ? 0 : -1;
    });
    if (changed) this.onChange?.(i);
  }

  #down(e) {
    if (e.button !== 0 || e.target.closest(Carousel.CONTROLS)) return;
    const W = this.root.clientWidth, x0 = e.clientX, y0 = e.clientY;
    let dx = 0, dragging = false, last = [{ x: x0, t: e.timeStamp }];
    const move = ev => {
      dx = ev.clientX - x0;
      if (!dragging) {
        // only a clearly sideways drag takes over (taps and vertical moves don't)
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(ev.clientY - y0)) return;
        dragging = true;
        this.root.setPointerCapture(e.pointerId);
        this.track.setAttribute("data-dragging", "");
        this.onChange?.(this.i); // hides the tooltip
      }
      // rubber-band past either end
      const atEdge = (this.i === 0 && dx > 0) || (this.i === this.slides.length - 1 && dx < 0);
      const off = atEdge ? Math.sign(dx) * W * 0.12 * (1 - Math.exp(-Math.abs(dx) / (W * 0.2))) : dx;
      this.track.style.transform = `translateX(${-this.i * W + off}px)`;
      last.push({ x: ev.clientX, t: ev.timeStamp });
      if (last.length > 5) last.shift();
    };
    const up = () => {
      this.root.removeEventListener("pointermove", move);
      this.root.removeEventListener("pointerup", up);
      this.root.removeEventListener("pointercancel", up);
      if (!dragging) return;
      // swallow the click a drag ends with (if one comes; it's dispatched
      // right after pointerup, before any timer)
      const eat = ev => { ev.stopPropagation(); ev.preventDefault(); };
      this.root.addEventListener("click", eat, { capture: true });
      setTimeout(() => this.root.removeEventListener("click", eat, { capture: true }), 0);
      const a = last[0], b = last[last.length - 1];
      const v = (b.x - a.x) / Math.max(1, b.t - a.t); // px/ms
      let next = this.i;
      if (dx < -W * 0.2 || v < -0.4) next++;
      else if (dx > W * 0.2 || v > 0.4) next--;
      this.go(next);
    };
    this.root.addEventListener("pointermove", move);
    this.root.addEventListener("pointerup", up);
    this.root.addEventListener("pointercancel", up);
  }
}
