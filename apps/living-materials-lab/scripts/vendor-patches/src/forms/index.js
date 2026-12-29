// The public side of forms. A Form is a light description; the geometry is built when an object needs it.
import { buildForm, pairAnchors } from './build.js';
import { boneMatrices, MOTIONS, readSkeleton, SKELETONS } from './body.js';
import { readGLB } from './glb.js';
import { m4 } from '../core/math.js';
import { TERRAINS } from './geometry.js';

/** A shape that matter can live on. `spec` is plain data (unless you passed functions) and is what gets saved. */
export class Form {
  constructor(type, options = {}) {
    this.type = type;
    this.spec = { type, ...options };
    this.skeleton = null;
    this._ready = null;
  }

  toJSON() {
    const out = {};
    for (const [k, v] of Object.entries(this.spec)) {
      if (typeof v === 'function') throw new Error(`living-materials: the form "${this.type}" uses a function for "${k}", so it cannot be saved. Use a preset name, or build the form in code.`);
      if (k === 'data' || v === undefined) continue;
      out[k] = v instanceof Form ? v.toJSON() : ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) && v[0] instanceof Form ? v.map((f) => f.toJSON()) : v;
    }
    if (this.spec.data && !this.spec.url) throw new Error(`living-materials: a form of type "${this.type}" made from raw data cannot be saved. Give it { url } instead.`);
    return out;
  }

  /** Bone matrices at a time, or null for forms without a skeleton. `pose` is a motion name, a pose object or fn(t) -> pose. */
  bones(time, pose, out) {
    return this._bones ? this._bones(time, pose, out) : null;
  }

  /** Fetch, rasterise and parse whatever needs the page; the result is plain data for the builder. */
  prepare() {
    return this._ready || (this._ready = prepare(this));
  }
}

/** Root `<svg…>` open tag after prolog; skips comments so `<!-- <svg` cannot spoof the root. */
function findRootSvgOpenTag(markup) {
  const s = String(markup);
  let i = 0;
  const limit = Math.min(s.length, 65536);
  while (i < limit) {
    while (i < limit && /\s/.test(s[i])) i += 1;
    if (i >= limit) return null;
    if (s[i] !== '<') return null;
    if (s.startsWith('<!--', i)) {
      const end = s.indexOf('-->', i + 4);
      if (end < 0) return null;
      i = end + 3;
      continue;
    }
    if (s.startsWith('<?xml', i)) {
      const end = s.indexOf('?>', i + 5);
      if (end < 0) return null;
      i = end + 2;
      continue;
    }
    if (s.slice(i, i + 9).toLowerCase() === '<!doctype') {
      const end = s.indexOf('>', i);
      if (end < 0) return null;
      i = end + 1;
      continue;
    }
    if (s.slice(i, i + 4).toLowerCase() === '<svg') {
      const next = s[i + 4];
      if (next && !/[\s/>]/.test(next)) return null;
      const start = i;
      const gt = s.indexOf('>', start);
      if (gt < 0 || gt - start > 8192) return null;
      return { start, end: gt + 1, innerStart: start + 4, innerEnd: gt };
    }
    return null;
  }
  return null;
}

function isSvgMarkup(src) {
  return findRootSvgOpenTag(src) != null;
}

function findSvgOpenTagEnd(markup) {
  return findRootSvgOpenTag(markup);
}

function hasSvgRootXmlns(markup) {
  const tag = findRootSvgOpenTag(markup);
  if (!tag) return false;
  const attrs = String(markup).slice(tag.innerStart, tag.innerEnd);
  return readQuotedAttr(attrs, 'xmlns') != null;
}

function injectSvgXmlns(markup) {
  const tag = findRootSvgOpenTag(markup);
  if (!tag) return String(markup);
  const s = String(markup);
  return `${s.slice(0, tag.innerStart)} xmlns="http://www.w3.org/2000/svg"${s.slice(tag.innerStart)}`;
}

function readSvgViewBoxSize(markup) {
  const tag = findSvgOpenTagEnd(markup);
  let bw = 100;
  let bh = 100;
  if (!tag) return { width: bw, height: bh };
  const attrs = String(markup).slice(tag.innerStart, tag.innerEnd);
  const vb = readQuotedAttr(attrs, 'viewBox');
  if (vb) {
    const parts = vb.trim().split(/[\s,]+/).map(Number);
    if (parts.length >= 4 && parts.every((n) => Number.isFinite(n))) {
      bw = parts[2];
      bh = parts[3];
    }
  }
  return { width: bw, height: bh };
}

function readQuotedAttr(attrs, name) {
  const lower = attrs.toLowerCase();
  const needle = name.toLowerCase();
  let i = 0;
  while (i < lower.length) {
    const at = lower.indexOf(needle, i);
    if (at < 0) return null;
    const before = at === 0 || /\s/.test(lower[at - 1]);
    const after = at + needle.length >= lower.length || /[\s=]/.test(lower[at + needle.length]);
    if (!before || !after) {
      i = at + 1;
      continue;
    }
    let j = at + needle.length;
    while (j < attrs.length && /\s/.test(attrs[j])) j += 1;
    if (attrs[j] !== '=') {
      i = at + 1;
      continue;
    }
    j += 1;
    while (j < attrs.length && /\s/.test(attrs[j])) j += 1;
    const q = attrs[j];
    if (q !== '"' && q !== "'") return null;
    j += 1;
    const v0 = j;
    while (j < attrs.length && attrs[j] !== q) j += 1;
    if (j >= attrs.length) return null;
    return attrs.slice(v0, j);
  }
  return null;
}

function stripSvgWidthHeightAttrs(attrs) {
  let out = '';
  let i = 0;
  while (i < attrs.length) {
    const wsStart = i;
    while (i < attrs.length && /\s/.test(attrs[i])) i += 1;
    out += attrs.slice(wsStart, i);
    if (i >= attrs.length) break;

    const nameStart = i;
    while (i < attrs.length && /[A-Za-z0-9_:.-]/.test(attrs[i])) i += 1;
    const name = attrs.slice(nameStart, i).toLowerCase();
    if (!name) {
      i += 1;
      continue;
    }

  const skipValue = () => {
      while (i < attrs.length && /\s/.test(attrs[i])) i += 1;
      if (attrs[i] !== '=') return;
      i += 1;
      while (i < attrs.length && /\s/.test(attrs[i])) i += 1;
      const q = attrs[i];
      if (q === '"' || q === "'") {
        i += 1;
        while (i < attrs.length && attrs[i] !== q) i += 1;
        if (i < attrs.length) i += 1;
      } else {
        while (i < attrs.length && !/\s/.test(attrs[i])) i += 1;
      }
    };

    if (name === 'width' || name === 'height') {
      skipValue();
      continue;
    }

    const attrStart = nameStart;
    skipValue();
    out += attrs.slice(attrStart, i);
  }
  return out;
}

function resizeSvgRoot(markup, width, height) {
  const tag = findSvgOpenTagEnd(markup);
  if (!tag) return String(markup);
  const attrs = stripSvgWidthHeightAttrs(String(markup).slice(tag.innerStart, tag.innerEnd));
  const open = `<svg${attrs} width="${width}" height="${height}">`;
  return `${String(markup).slice(0, tag.start)}${open}${String(markup).slice(tag.end)}`;
}

const raster = Object.assign(Object.create(null), {
  async text(o) {
    const text = String(o.text ?? 'Hello'), px = 160, font = o.font || '"Arial Black", "Segoe UI Black", "Helvetica Neue", system-ui, sans-serif', weight = o.weight || 900;
    const lines = text.split('\n'), probe = canvas(8, 8), css = `${weight} ${px}px ${font}`;
    if (typeof document !== 'undefined' && document.fonts) await document.fonts.load(css, text).catch(() => {});
    probe.font = css;
    if ('letterSpacing' in probe) probe.letterSpacing = `${(o.spacing ?? 0.02) * px}px`;
    const width = Math.max(...lines.map((l) => probe.measureText(l).width)), lead = px * (o.leading ?? 1.02), pad = px * 0.16;
    const g = canvas(Math.ceil(width + pad * 2), Math.ceil(lead * (lines.length - 1) + px * 0.98 + pad * 2));
    g.font = css;
    if ('letterSpacing' in g) g.letterSpacing = `${(o.spacing ?? 0.02) * px}px`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    lines.forEach((l, i) => g.fillText(l, g.canvas.width / 2, pad + px * 0.78 + i * lead));
    return trim(g, o.size ?? 1, px * 0.74);
  },
  async svg(o) {
    const src = o.markup || o.path || o.svg;
    if (isSvgMarkup(src)) {
      let markup = String(src);
      if (!hasSvgRootXmlns(markup)) {
        markup = injectSvgXmlns(markup);
      }
      const { width: bw, height: bh } = readSvgViewBoxSize(markup);
      const k = 512 / Math.max(bw, bh);
      markup = resizeSvgRoot(markup, Math.round(bw * k), Math.round(bh * k));
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
      await img.decode();
      const g = canvas(img.width + 60, img.height + 60);
      g.drawImage(img, 30, 30);
      return trim(g, o.size ?? 2, null, !!o.colors);
    }
    // a bare path: find its extent, then draw it large
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'), host = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('d', src);
    host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    host.append(el);
    document.body.append(host);
    const b = el.getBBox();
    host.remove();
    const k = 512 / Math.max(b.width, b.height, 1e-6), g = canvas(Math.ceil(b.width * k) + 60, Math.ceil(b.height * k) + 60);
    g.setTransform(k, 0, 0, k, 30 - b.x * k, 30 - b.y * k);
    g.fill(new Path2D(src), o.rule || 'nonzero');
    return trim(g, o.size ?? 2, null);
  },
});

function resolveRaster(type) {
  if (typeof type !== 'string' || !Object.hasOwn(raster, type)) return null;
  const fn = raster[type];
  return typeof fn === 'function' ? fn : null;
}

function canvas(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('living-materials: this page cannot draw 2D pictures, which text and image forms need.');
  return g;
}

/** Alpha of a canvas, cut to its ink plus a margin. `unit` pixels become `size` world units (null: the longer side does). `inks`: keep the colours too. */
function trim(g, size, unit, inks = false) {
  const { width: w, height: h } = g.canvas, d = g.getImageData(0, 0, w, h).data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (x1 < x0) throw new Error('living-materials: this text or drawing has no visible ink.');
  const m = 6, W = x1 - x0 + 1 + m * 2, H = y1 - y0 + 1 + m * 2, cover = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = x + x0 - m, sy = y + y0 - m;
    if (sx >= 0 && sy >= 0 && sx < w && sy < h) cover[y * W + x] = d[(sy * w + sx) * 4 + 3] / 255;
  }
  const k = size / (unit || Math.max(W - m * 2, H - m * 2));
  if (!inks) return { cover, w: W, h: H, height: H * k };
  // the colours of the drawing, spread a little past its edges so that whatever sits on the rim finds one
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const from = ((y + y0 - m) * w + x + x0 - m) * 4;
    if (cover[y * W + x] > 0.6) data.set([d[from], d[from + 1], d[from + 2], 255], (y * W + x) * 4);
  }
  for (let round = 0; round < m; round++) {
    const before = data.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!before[(y * W + x) * 4 + 3]) {
      const near = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].find(([a, b]) => a >= 0 && b >= 0 && a < W && b < H && before[(b * W + a) * 4 + 3]);
      if (near) data.set(before.subarray((near[1] * W + near[0]) * 4, (near[1] * W + near[0]) * 4 + 4), (y * W + x) * 4);
    }
  }
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { cover, w: W, h: H, height: H * k, picture: { w: W, h: H, data } };
}

async function prepare(form) {
  const s = form.spec;
  const rasterFn = resolveRaster(form.type);
  if (rasterFn) return { ...s, raster: await rasterFn(s) };
  if (form.type === 'image') {
    const source = s.data || await loadImage(s.url), w0 = source.width || source.videoWidth, h0 = source.height || source.videoHeight, k = Math.min(1, 512 / Math.max(w0, h0)), g = canvas(Math.max(2, Math.round(w0 * k)), Math.max(2, Math.round(h0 * k)));
    g.drawImage(source, 0, 0, g.canvas.width, g.canvas.height);
    const p = g.getImageData(0, 0, g.canvas.width, g.canvas.height), { data, url, ...rest } = s;
    return { ...rest, image: { w: p.width, h: p.height, data: p.data } };
  }
  if (form.type === 'body' || (s.skeleton && (form.type === 'mesh' || form.type === 'points'))) { // meshes and places with joints of their own move with poses too
    form.skeleton = readSkeleton(s.skeleton || 'human');
    const motions = MOTIONS[typeof s.skeleton === 'string' ? s.skeleton : s.skeleton ? 'custom' : 'human'] || {};
    form._motions = Object.keys(motions);
    form._bones = (time, pose = s.motion, out) => {
      const p = typeof pose === 'function' ? pose(time) : typeof pose === 'string' ? named(motions, pose)(time) : pose || {};
      return boneMatrices(form.skeleton, p, out);
    };
    return s;
  }
  if (form.type === 'glb') {
    const model = await readGLB(s.data || await (await fetchOk(s.url)).arrayBuffer());
    form.clips = model.clips.map((c) => ({ name: c.name, duration: c.duration }));
    if (model.pose) form._bones = (time, pose = s.motion) => {
      const M = model.pose(model.clips.find((c) => c.name === pose) || model.clips[0], time), f = form.fit;
      if (!f) return M;
      // the mesh was centred and scaled, so the bones must be too: F * M * F^-1
      const F = m4.compose(f.offset, [0, 0, 0, 1], f.scale), I = m4.invert(F);
      for (let i = 0; i < M.length; i += 16) M.set(m4.mul(m4.mul(F, M.subarray(i, i + 16)), I), i);
      return M;
    };
    return { type: 'glb', meshes: model.meshes, fit: s.fit ?? 2, flow: s.flow };
  }
  if (form.type === 'merge') return { ...s, forms: await Promise.all(s.forms.map(async (f) => ({ ...await toForm(f).prepare(), at: toForm(f).spec.at, turn: toForm(f).spec.turn, grow: toForm(f).spec.grow }))) };
  return s;
}

const named = (motions, name) => {
  if (!motions[name]) throw new Error(`living-materials: unknown motion "${name}". One of ${Object.keys(motions).join(', ') || '(none for this skeleton)'}.`);
  return motions[name];
};

async function fetchOk(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`living-materials: cannot load ${url} (${r.status}).`);
  return r;
}

const loadImage = async (url) => createImageBitmap(await (await fetchOk(url)).blob());

// ---- building, in workers when possible

/** Half the cores, at most four workers; `crew` is false where there are none. */
const CREW = Math.max(1, Math.min(4, Math.floor((globalThis.navigator?.hardwareConcurrency || 2) / 2)));
let crew = [], ticket = 0;
const queue = [];
const waiting = new Map();

function hire() {
  const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    w.busy = false;
    if (data.error) job.no(new Error(data.error));
    else job.ok(data.result);
    next();
  };
  w.onerror = (e) => { // no module workers here: finish the open jobs on the page
    e.preventDefault?.();
    crew = false;
    for (const [id, job] of waiting) {
      waiting.delete(id);
      job.here();
    }
  };
  return w;
}

/** Give waiting jobs to free workers, several side by side. Jobs that nobody wants any more, because their object is gone, are left out. */
function next() {
  while (crew && queue.length) {
    const id = queue[0], job = waiting.get(id);
    if (!job || !job.wanted()) {
      queue.shift();
      waiting.delete(id);
      job?.ok(null);
      continue;
    }
    let w = crew.find((x) => !x.busy);
    if (!w && crew.length >= CREW) return;
    try {
      if (!w) crew.push(w = hire());
    } catch {
      crew = false;
      for (const j of waiting.values()) j.here();
      waiting.clear();
      return;
    }
    queue.shift();
    w.busy = true;
    w.postMessage({ id, job: job.job, args: job.args });
  }
}

function run(job, args, wanted = () => true) {
  const here = () => (job === 'build' ? buildForm(...args) : pairAnchors(...args));
  if (!crew) return Promise.resolve().then(here);
  return new Promise((ok, no) => {
    const id = ++ticket;
    waiting.set(id, { ok, no, job, args, wanted, here: () => { try { ok(here()); } catch (e) { no(e); } } });
    queue.push(id);
    next();
  });
}

const hasFunction = (o) => typeof o === 'function' || (o && typeof o === 'object' && !ArrayBuffer.isView(o) && Object.values(o).some(hasFunction));

/** Build a form with `count` anchors. Always resolves to the same data for the same input. */
export async function build(form, count, bound = false, wanted) {
  const plain = await form.prepare(), result = hasFunction(plain) ? buildForm(plain, count, bound) : await run('build', [plain, count, bound], wanted);
  if (!result) return null; // not wanted any more
  form.fit = result.fit;
  return result;
}

export const pair = (now, next, count) => run('pair', [now, next, count]);

/** Anything form-like (a Form, a type name, a plain spec) to a Form. */
export function toForm(x) {
  if (x instanceof Form) return x;
  if (typeof x === 'string') return new Form(x);
  if (x && x.type) {
    const { type, ...rest } = x;
    if (type === 'merge') rest.forms = rest.forms.map(toForm);
    return new Form(type, rest);
  }
  throw new Error('living-materials: a form is needed, e.g. forms.sphere() or { type: "sphere" }.');
}

/**
 * Every form. All are about two units across and centred, unless their size options say otherwise.
 * Common options: `detail` (mesh resolution), `flow` ('down' | 'up' | 'out' | 'around' | [x, y, z]: where unit tips point).
 */
export const forms = {
  /** @param {{radius?:number, squash?:number}} [o] */
  sphere: (o) => new Form('sphere', o),
  /** @param {{size?:number|number[], round?:number}} [o] */
  box: (o) => new Form('box', o),
  /** @param {{radius?:number, tube?:number}} [o] */
  torus: (o) => new Form('torus', o),
  /** @param {{p?:number, q?:number, radius?:number, tube?:number}} [o] */
  torusKnot: (o) => new Form('torusKnot', o),
  /** @param {{puff?:number}} [o] */
  heart: (o) => new Form('heart', o),
  /** @param {{radius?:number, width?:number, thickness?:number}} [o] */
  ring: (o) => new Form('ring', o),
  /** @param {{size?:number|number[], height?:string|Function, amount?:number, facing?:'up'|'front'}} [o] */
  plane: (o) => new Form('plane', o),
  /** Hills to walk on. @param {string|((x:number,z:number)=>number)|object} [height] */
  terrain: (height, o) => new Form('terrain', typeof height === 'object' ? height : { ...(height ? { height } : {}), ...o }),
  /** @param {number[][]} points @param {{radius?:number|number[], taper?:number, closed?:boolean}} [o] */
  tube: (points, o) => new Form('tube', Array.isArray(points) ? { points, ...o } : points),
  /** @param {number[][]} profile [radius, height] from bottom to top */
  revolve: (profile, o) => new Form('revolve', Array.isArray(profile) ? { profile, ...o } : profile),
  /** @param {string} text @param {{font?:string, weight?:number, size?:number, depth?:number, round?:number, puff?:number, spacing?:number}} [o] size is the height of a capital */
  text: (text = 'Hello', o) => new Form('text', { text, ...o }),
  /** @param {string} svg a path ("M0 0L...") or whole <svg> markup @param {{size?:number, depth?:number, round?:number, puff?:number, colors?:boolean}} [o] colors: units take the colours of the drawing */
  svg: (svg, o) => new Form('svg', { svg, ...o }),
  /** @param {string|CanvasImageSource} source @param {{mode?:'relief'|'cutout', height?:number, relief?:number, depth?:number}} [o] units take the picture's colours */
  image: (source, o) => new Form('image', typeof source === 'string' ? { url: source, ...o } : { data: source, ...o }),
  /** With joints, weights (four each per vertex) and a `skeleton` ({ joints } as in forms.body) it moves with object.pose. @param {{positions:ArrayLike<number>, indices?:ArrayLike<number>, normals?:ArrayLike<number>, uvs?:ArrayLike<number>, joints?:ArrayLike<number>, weights?:ArrayLike<number>, skeleton?:object}} data */
  mesh: (data) => new Form('mesh', data),
  /** @param {ArrayBuffer|string} source bytes or url @param {{fit?:number, motion?:string}} [o] */
  glb: (source, o) => new Form('glb', typeof source === 'string' ? { url: source, ...o } : { data: source, ...o }),
  /** @param {string|((x:number,y:number,z:number)=>number)} fn a named shape (see shapes.js: flower, fruit, star, drop, moon, cloud, leaf, lens), or a distance, negative inside @param {{bounds?:number[][], res?:number}} [o] */
  sdf: (fn, o) => new Form('sdf', typeof fn === 'string' ? { shape: fn, ...o } : { fn, ...o }),
  /** @param {{skeleton?:string|object, motion?:string, thickness?:number}} [o] skeleton: 'human' | 'horse' | 'quadruped' | 'serpent' or { joints, flesh } */
  body: (o) => new Form('body', typeof o === 'string' ? { skeleton: o } : o),
  /** One unit at each given place, e.g. stones in a setting. A place is [x, y, z] or { at, normal, up, size, joint }. `count` is ignored. With a `skeleton` (as in forms.body) every place is carried by its `joint`, so things can be set on a moving body. @param {(number[]|{at:number[], normal?:number[], up?:number[], size?:number, joint?:string})[]} points @param {{spacing?:number, skeleton?:string|object}} [o] spacing: world size of a unit of size 1 */
  points: (points, o) => new Form('points', { points, ...o }),
  /** Several forms as one. Each may carry at, turn and grow. */
  merge: (list) => new Form('merge', { forms: list.map(toForm) }),
};

export const formTypes = Object.keys(forms);
export { MOTIONS as motions, SKELETONS as skeletons, TERRAINS as terrains };
