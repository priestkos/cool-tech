// The stage: one canvas, its camera, light, objects, clock and picture.
import { GPU, NoWebGPU, drawScreen, openDevice } from './core/gpu.js';
import { Camera, Controls } from './core/camera.js';
import { Environment, readEnvironment } from './core/environment.js';
import { clamp, clone, color, ease, getPath, halton, setPath, v3 } from './core/math.js';
import { lerpValue } from './core/params.js';
import { LivingObject, MAX_SUBSTEPS, SUBSTEP } from './core/object.js';
import { VolumeBaker } from './core/volume.js';
import { DEPTH, HDR, makeLayouts, MOTION, NORMAL } from './core/program.js';
import { ENVIRONMENT, FRAME, FRAME_PLAN, MAX_LIGHTS, put } from './core/wgsl/frame.js';
import { COMMON, FULLSCREEN } from './core/wgsl/common.js';
import { UNIT_BYTES } from './core/wgsl/units.js';
import * as Post from './core/wgsl/post.js';
import { toField } from './fields/index.js';
import { Motion } from './motion.js';

/** What each quality level spends. scale: size of the picture that is computed, compared with the canvas · lod: how much sooner simpler meshes take over · hidden: leave out units behind others. */
const QUALITY = {
  low: { units: 0.3, samples: 1, scale: 0.6, lod: 2.6, hidden: false, shadow: 1024, ao: 0.5, slices: 1, steps: 4, pixels: 1, mirror: 0, dof: false },
  medium: { units: 0.65, samples: 4, scale: 1, lod: 1.4, hidden: true, shadow: 1536, ao: 0.5, slices: 2, steps: 4, pixels: 1.25, mirror: 14, dof: true },
  high: { units: 1, samples: 4, scale: 1, lod: 1, hidden: true, shadow: 2048, ao: 1, slices: 2, steps: 5, pixels: 2, mirror: 22, dof: true },
  ultra: { units: 1.6, samples: 4, scale: 1, lod: 0.6, hidden: true, shadow: 3072, ao: 1, slices: 3, steps: 7, pixels: 2, mirror: 34, dof: true },
};

export const POST = { exposure: 1, bloom: 0.35, vignette: 0.2, grain: 0, ao: 1, aoRadius: 0.5, fog: null, saturation: 1, contrast: 1 };
const MAX_LEVELS = 6;

const BACKDROP = 'diagnostic(off, derivative_uniformity);\n' + COMMON + FULLSCREEN + FRAME + ENVIRONMENT + /* wgsl */`
@fragment fn fs(i: Screen) -> @location(0) vec4f { if (F.sky[4].w > 2.5) { return vec4f(0.0); } let c = lm_background(lm_rayDir(i.uv), i.uv); let far = F.cam.xyz + lm_rayDir(i.uv) * 60.0; return vec4f(select(c, lm_fog(c, far), F.sky[4].w < 0.5), 1.0); }
`;

/** Specks that drift in the light. Each is a small disc out of focus, brighter towards the lamp, never sharp enough to be a dot. */
const DUST = 'diagnostic(off, derivative_uniformity);\n' + COMMON + FRAME + /* wgsl */`
struct Speck { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) light: vec3f }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) id: u32) -> Speck {
  let r = lm_rand4(id + 77u); let s = lm_rand4(id + 5077u); let wide = F.lens.z * 1.5; let t = F.cam.w;
  // they live in a box that travels with the view; whoever leaves it on one side returns on the other
  let drift = vec3f(0.012, 0.020, 0.009) * t * (0.4 + r.w) * vec3f(select(-1.0, 1.0, s.x > 0.4), 1.0, select(-1.0, 1.0, s.y > 0.5)) + 0.02 * sin(vec3f(0.31, 0.23, 0.27) * t * (0.6 + s.x) + s.yzw * TAU);
  let q = fract(r.xyz + drift / wide * 3.0) * 2.0 - 1.0; let middle = F.cam.xyz + F.fwd.xyz * F.lens.z * 1.1; var p = middle + q * vec3f(wide, wide * 0.62, wide); let z = max(lm_viewZ(p), 1e-3);
  p -= (F.right.xyz * F.lightInfo.y + F.up.xyz * F.lightInfo.z) * z / F.lightInfo.w; // stills are taken from many points of the lens; specks bring their own blur
  let edge = smoothstep(vec3f(1.0), vec3f(0.75), abs(q)); let size = F.lens.z * mix(0.0016, 0.0042, s.w * s.w) * (1.0 + 2.2 * abs(z / (F.lens.z * 1.25) - 1.0)); let px = size / lm_pixel(p); let shown = max(px, 0.9);
  let k = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0))[i]; var o: Speck; o.uv = k; let to = normalize(p - F.cam.xyz);
  o.clip = F.viewProj * vec4f(p + (F.right.xyz * k.x + F.up.xyz * k.y) * shown * lm_pixel(p), 1.0); if (z < F.fwd.w * 4.0) { o.clip = vec4f(0.0, 0.0, -1.0, 1.0); }
  let catch_ = 0.35 + 0.65 * pow(0.5 + 0.5 * dot(to, F.keyDir.xyz), 2.0) + 0.5 * pow(0.5 + 0.5 * sin(t * (0.5 + s.z) + s.x * TAU), 6.0); o.light = (F.keyColor.rgb * 0.10 + F.sky[3].rgb * 0.30) * catch_ * edge.x * edge.y * edge.z * min(lm_pow2(px / shown), 1.0) * mix(0.35, 1.0, r.w) / (1.0 + 0.6 * lm_pow2(size / (F.lens.z * 0.004))); return o;
}
@fragment fn fs(i: Speck) -> @location(0) vec4f { let r = length(i.uv); return vec4f(i.light * smoothstep(1.0, 0.45, r), 0.0); }
`;

const OWNER = new WeakMap(); // canvas: the newest stage made on it, the only one that may draw there

export class Stage {
  constructor(canvas, options) {
    this.canvas = canvas;
    if (canvas) OWNER.set(canvas, this);
    this.options = options;
    this.camera = new Camera(options.camera);
    this.post = { ...POST, ...(options.post || {}) };
    this.asked = options.quality || 'auto';
    if (this.asked !== 'auto' && !QUALITY[this.asked]) throw new Error(`living-materials: quality must be auto, ${Object.keys(QUALITY).join(', ')}.`);
    this.quality = this.asked === 'auto' ? 'high' : this.asked;
    this.objects = [];
    this.lights = [];
    /** Keyed movement of the scene (see motion.js), or null. */
    this.motion = null;
    this.time = 0;
    /** How fast the clock runs: 0.05 holds a moment, 0.3 is slow motion, 1 is normal. */
    this.speed = 1;
    this.frame = 0;
    this.lastStep = 1 / 60;
    this.pointer = { active: false, pressed: false, position: null, uv: [0.5, 0.5] };
    this._waiting = 0;
    this.stats = { gpu: null, frame: null, scale: 1, density: 1, units: 0 };
    this.disposed = false;
    this.running = false;
    this._listeners = new Map();
    this._pending = new Set();
    this._cache = new Map();
    this._tweens = [];
    this._linked = new Map();
    this._scale = 1;
    this._fps = { sum: 0, n: 0, calm: 0 };
    const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.reducedMotion = options.motion === 'reduced' || (options.motion !== 'full' && !!media?.matches);
  }

  async _init(shared) {
    const { device, own, info } = await openDevice(shared);
    this.own = own;
    this.device = device;
    this.gpu = new GPU(device, info);
    device.addEventListener('uncapturederror', this._onError = (e) => {
      if (!this.disposed) console.error('living-materials:', e.error.message);
    });
    device.lost.then((why) => this._lost(why, device));
    this.samples = QUALITY[this.quality].samples;
    this.layouts = makeLayouts(device);
    this.baker = new VolumeBaker(this.gpu);
    if (this.canvas) {
      this.format = navigator.gpu.getPreferredCanvasFormat();
      this.context = this.context || this.canvas.getContext('webgpu');
      if (!this.context) throw new NoWebGPU('This canvas is already used by something else, so WebGPU cannot draw on it.');
      if (this._owns) this.context.configure({ device, format: this.format, alphaMode: 'premultiplied', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    } else this.format = 'rgba8unorm';
    const g = this.gpu;
    this.environment = new Environment(g);
    this.empty2 = g.texture(HDR, [1, 1], { usage: 'bind write' });
    this.emptyZ = g.texture('r32float', [1, 1], { usage: 'bind write' });
    this.white = g.texture('r8unorm', [1, 1], { usage: 'bind write' });
    this.emptyDepth = g.texture(DEPTH, [1, 1]);
    this.empty3 = g.texture(HDR, [1, 1, 1], { usage: 'bind write', dimension: '3d' });
    g.queue.writeTexture({ texture: this.white }, new Uint8Array([255]), { bytesPerRow: 256 }, [1, 1]);
    g.queue.writeTexture({ texture: this.emptyZ }, new Float32Array([1e6]), { bytesPerRow: 256 }, [1, 1]);
    this.uFrame = g.buffer(FRAME_PLAN.bytes, 'uniform', 'frame');
    this.uShadow = g.buffer(FRAME_PLAN.bytes, 'uniform', 'frame of the light');
    this.uPick = g.buffer(FRAME_PLAN.bytes, 'uniform', 'frame of a pick');
    this.frameData = new Float32Array(FRAME_PLAN.words);
    this.uAO = g.buffer(16, 'uniform');
    this.uTAA = g.buffer(16, 'uniform');
    this.uDOF = g.buffer(16, 'uniform');
    this.uBloom = g.buffer(16, 'uniform');
    this.uGrade = g.buffer(32, 'uniform');
    if (g.canTime) {
      this.queries = device.createQuerySet({ type: 'timestamp', count: 4 });
      this.queryBuffer = device.createBuffer({ size: 32, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
      this.queryRead = device.createBuffer({ size: 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      g.alive.add(this.queryBuffer).add(this.queryRead);
    }
    this.zRead = device.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    g.alive.add(this.zRead);
    this._readyBusy = this._timeBusy = false;
    await Promise.all([this.environment.init(), this._makePasses()]);
    this._makeShadow();
    this.env = this._env ?? this.options.env ?? 'studio';
    this._size = null;
    this._resize();
    this.valid = false;
  }

  /** Pipelines that depend on nothing but the sample count. */
  async _makePasses() {
    const g = this.gpu, S = this.samples, out = this.format;
    const lay = this.device.createPipelineLayout({ bindGroupLayouts: [this.layouts.frame] });
    const backdrop = async () => {
      const module = await g.module(BACKDROP, 'backdrop');
      return this.device.createRenderPipelineAsync({ label: 'backdrop', layout: lay, vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format: HDR }] }, depthStencil: { format: DEPTH, depthCompare: 'equal', depthWriteEnabled: false }, multisample: { count: S } });
    };
    const dust = async () => {
      const module = await g.module(DUST, 'dust');
      return this.device.createRenderPipelineAsync({ label: 'dust', layout: lay, vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format: HDR, blend: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }] }, depthStencil: { format: DEPTH, depthCompare: 'greater', depthWriteEnabled: false }, multisample: { count: S } });
    };
    const keepDepth = async () => {
      const module = await g.module(Post.KEEP_DEPTH(S), 'keep depth');
      return this.device.createRenderPipelineAsync({ label: 'keep depth', layout: 'auto', vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [] }, depthStencil: { format: DEPTH, depthCompare: 'always', depthWriteEnabled: true }, multisample: { count: S } });
    };
    const make = {
      keepDepth: keepDepth(), backdrop: backdrop(), dust: dust(), gather: g.screen(Post.GATHER(S), 'gather', ['r32float', NORMAL, MOTION]), resolve: g.screen(Post.RESOLVE(S), 'resolve', HDR), halve: g.screen(Post.HALVE, 'halve', HDR),
      farthest: g.compute(Post.FARTHEST(S), 'farthest'), farther: g.compute(Post.FARTHER, 'farther'), ao: g.screen(Post.AO, 'occlusion', 'r8unorm'), aoBlur: g.screen(Post.AO_BLUR, 'occlusion blur', 'r8unorm'), temporal: g.screen(Post.TEMPORAL, 'temporal', HDR), dof: g.screen(Post.DOF, 'depth of field', HDR), calm: g.screen(Post.DOF, 'depth of field', HDR, { entry: 'calm' }),
      bloomFirst: g.screen(Post.BLOOM, 'bloom', HDR, { entry: 'first' }), bloomDown: g.screen(Post.BLOOM, 'bloom', HDR, { entry: 'down' }),
      bloomUp: g.screen(Post.BLOOM, 'bloom', HDR, { entry: 'up', blend: { color: { srcFactor: 'constant', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }),
      final: g.screen(Post.FINAL, 'final', out), finalPixels: g.screen(Post.FINAL, 'final', 'rgba8unorm'), accumulate: g.screen(Post.ACCUMULATE, 'accumulate', 'rgba32float'),
    };
    this.passes = Object.fromEntries(await Promise.all(Object.entries(make).map(async ([k, p]) => [k, await p])));
  }

  _makeShadow() {
    const n = QUALITY[this.quality].shadow, g = this.gpu;
    g.free(this.shadowMap);
    this.shadowMap = g.texture(DEPTH, [n, n], { label: 'shadow' });
    this.shadowSize = n;
  }

  // ---- things on the stage

  /** Put matter on the stage. Returns the object at once; it appears when object.ready resolves. */
  add(spec) {
    if (this.disposed) throw new Error('living-materials: this stage has been disposed.');
    const o = new LivingObject(this, spec);
    this.objects.push(o);
    return o;
  }

  remove(object) {
    object.dispose();
  }

  _remove(object) {
    this.objects = this.objects.filter((o) => o !== object);
    this._tweens = this._tweens.filter((t) => t.owner !== object || (t.end(true), false));
  }

  /** A point light. Returns a handle: light.set({...}), light.remove(). Up to 16. */
  addLight({ position = [0, 1, 1], color: c = '#ffffff', intensity = 2, radius = 4 } = {}) {
    if (this.lights.length >= MAX_LIGHTS) throw new Error(`living-materials: at most ${MAX_LIGHTS} point lights.`);
    const light = { position: [...position], color: c, intensity, radius };
    Object.defineProperties(light, {
      set: { value: (v) => Object.assign(light, v) }, remove: { value: () => { this.lights = this.lights.filter((l) => l !== light); } },
    });
    this.lights.push(light);
    return light;
  }

  get env() {
    return this._env;
  }

  /** A preset name or a description; may be changed at any time. */
  set env(spec) {
    this._env = spec;
    this._light = readEnvironment(spec);
    this.environment?.bake(this._light);
    this.valid = false;
  }

  // ---- events

  /** 'frame' (seconds, dt) before each step · 'pointer' ({type, x, y, position, object, unit}) · 'lost' · 'restored' · 'resize'. Returns a function that stops listening. */
  on(name, fn) {
    if (!this._listeners.has(name)) this._listeners.set(name, new Set());
    this._listeners.get(name).add(fn);
    return () => this.off(name, fn);
  }

  off(name, fn) {
    this._listeners.get(name)?.delete(fn);
  }

  _emit(name, ...a) {
    for (const fn of this._listeners.get(name) || []) fn(...a);
  }

  // ---- values and time

  /** set({ 'post.exposure': 1.2, 'camera.position': [0, 1, 3], env: 'dusk' }) */
  set(values) {
    for (const [path, v] of Object.entries(values)) {
      if (path === 'env') this.env = v;
      else if (path === 'camera') this.camera.set(v);
      else if (path === 'post') Object.assign(this.post, v);
      else setPath(this, path, Array.isArray(v) ? [...v] : v);
    }
    return this;
  }

  get(path) {
    return getPath(this, path);
  }

  /** Move camera or picture values over time: animate({ 'camera.position': [0, 1, 2] }, { duration: 2 }). */
  animate(targets, options) {
    return this._animate(this, targets, options);
  }

  _type(path) {
    const v = getPath(this, path);
    return Array.isArray(v) ? 'vec3' : typeof v === 'string' ? 'color' : 'number';
  }

  _animate(owner, targets, { duration = 1, ease: curve, delay = 0 } = {}) {
    const fn = ease(curve), paths = Object.keys(targets);
    let done;
    const promise = new Promise((ok) => { done = ok; });
    // whoever comes last leads
    for (const t of this._tweens) if (t.owner === owner) for (const p of paths) t.items.delete(p);
    const tween = { owner, time: -delay, duration: this.reducedMotion ? Math.min(duration, 0.01) : Math.max(duration, 1e-6), fn, items: new Map(), started: false, end: (cancelled) => { promise.cancelled = cancelled; done(owner); } };
    for (const p of paths) tween.items.set(p, { to: targets[p] });
    this._tweens.push(tween);
    promise.cancelled = false;
    promise.cancel = () => {
      if (!this._tweens.includes(tween)) return;
      this._tweens = this._tweens.filter((t) => t !== tween);
      tween.end(true);
    };
    return promise;
  }

  _tick(h) {
    if (!this._tweens.length) return;
    const over = [];
    for (const t of this._tweens) {
      if (t.owner.isReady === false && t.owner !== this) continue; // wait until there is something to move
      t.time += h;
      if (t.time < 0) continue;
      const k = Math.min(1, t.time / t.duration), e = k >= 1 ? 1 : t.fn(k);
      for (const [path, item] of t.items) {
        if (item.from === undefined) {
          item.from = clone(t.owner.get(path));
          item.type = t.owner._type(path);
          if (item.from === undefined) throw new Error(`living-materials: nothing to animate at "${path}".`);
        }
        t.owner.set({ [path]: k >= 1 ? item.to : lerpValue(item.type, item.from, item.to, e) });
      }
      if (k >= 1) over.push(t);
    }
    if (over.length) {
      this._tweens = this._tweens.filter((t) => !over.includes(t));
      over.forEach((t) => t.end(false));
    }
  }

  /**
   * Advance the world by dt seconds. The simulation runs in equal substeps as close to 1/120 s as fits, so equal calls give equal results.
   * Objects that are still being built join when they are ready; \`await stage.settled()\` first when that matters.
   */
  step(dt = 1 / 60) {
    if (this.disposed || this.lost) return;
    dt *= this.speed;
    this.motion?.advance(dt);
    this._emit('frame', this.time, dt);
    const total = Math.max(1, Math.round(dt / SUBSTEP - 1e-6)), h = dt / total, live = this.objects.filter((o) => o.isReady && !o.paused);
    this.lastStep = dt;
    this._waiting += ((this.objects.some((o) => !o.isReady && o.visible) ? 1 : 0) - this._waiting) * (1 - Math.exp(-dt * 6));
    if (this._waiting < 0.002) this._waiting = 0;
    this.cameraBefore = { position: [...this.camera.position], target: [...this.camera.target], up: [...this.camera.up], fov: this.camera.fov };
    this.cameraPrev = this._cameraStepped || this.cameraBefore; // for motion vectors: controls and pages move the camera before the step, and that motion counts too
    live.forEach((o) => { o.matrixBefore = o.worldMatrix(); });
    const t0 = this.time;
    for (let done = 0; done < total; done += MAX_SUBSTEPS) {
      const n = Math.min(MAX_SUBSTEPS, total - done);
      for (let k = 0; k < n; k++) {
        this.time = t0 + (done + k + 1) * h;
        this._tick(h);
        for (const o of live) o.writeSubstep(k, this.time * (this.reducedMotion ? 0.15 : 1), h);
      }
      const e = this.device.createCommandEncoder({ label: 'step' });
      live.forEach((o, i) => o.encodeStep(e, n, this._timing && done === 0 ? this._stamp(0, i === 0, i === live.length - 1) : null));
      this.device.queue.submit([e.finish()]);
    }
    this._cameraStepped = { position: [...this.camera.position], target: [...this.camera.target], up: [...this.camera.up], fov: this.camera.fov };
    this._stepped = true;
  }

  _stamp(slot, first, last) {
    if (!this.queries || (!first && !last)) return null;
    return { querySet: this.queries, ...(first ? { beginningOfPassWriteIndex: slot * 2 } : {}), ...(last ? { endOfPassWriteIndex: slot * 2 + 1 } : {}) };
  }

  /** True while some object is still being built. The backdrop shows a slow light meanwhile, unless the object is hidden: then a page prepares what comes later. */
  get loading() {
    return this.objects.some((o) => !o.isReady);
  }

  /** Resolves when every object, morph and shader asked for so far is ready. */
  async settled() {
    while (this._pending.size) await Promise.all([...this._pending]);
  }

  /** Resolves when nothing is being built any more except what may come later. */
  async _first() {
    await new Promise((ok) => setTimeout(ok, 0)); // let the page add the rest of its scene
    for (let busy; (busy = this.objects.filter((o) => !o.later && !o.isReady && !o.disposed && !o._gaveUp)).length;) {
      await Promise.all(busy.map((o) => o.ready.catch(() => { o._gaveUp = true; })));
      if (this.disposed) return;
      if (busy.some((o) => !o.isReady)) await new Promise((ok) => setTimeout(ok, 50)); // the device was lost on the way: they are being built again
    }
  }

  _track(promise) {
    this._pending.add(promise);
    const done = () => this._pending.delete(promise);
    promise.then(done, (e) => {
      done();
      if (!this.disposed && !this.lost) console.error(e);
    });
    return promise;
  }

  /** Something expensive made once per device. */
  _shared(key, make) {
    if (!this._cache.has(key)) this._cache.set(key, Promise.resolve().then(make));
    return this._cache.get(key);
  }

  unitFactor() {
    return QUALITY[this.quality].units;
  }

  // ---- sizes

  _resize() {
    const c = this.canvas;
    if (c && this.options.resize !== false && c.clientWidth && c.isConnected) {
      const k = Math.min(globalThis.devicePixelRatio || 1, QUALITY[this.quality].pixels), w = Math.max(1, Math.round(c.clientWidth * k)), h = Math.max(1, Math.round(c.clientHeight * k));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
        this._emit('resize', w, h);
      }
    }
    const w = c ? c.width : this._size?.w || 1280, h = c ? c.height : this._size?.h || 720;
    const k = this._scale * (this._capturing ? 1 : QUALITY[this.quality].scale);
    this._targets(Math.max(8, Math.round(w * k)), Math.max(8, Math.round(h * k)));
  }

  /** A canvas in a closed drawer has no pixels to draw on. */
  _hasSize() {
    return !this.canvas || (this.canvas.width > 0 && this.canvas.height > 0);
  }

  _targets(w, h) {
    if (this._size && this._size.w === w && this._size.h === h && this._size.samples === this.samples) return;
    const g = this.gpu, S = this.samples, t = (format, size, o) => g.texture(format, size, o), Q = QUALITY[this.quality];
    if (this.tex) g.free(Object.values(this.tex).flat());
    const aw = Math.max(1, Math.round(w * Q.ao)), ah = Math.max(1, Math.round(h * Q.ao)), levels = Math.min(MAX_LEVELS, Math.max(1, Math.floor(Math.log2(Math.min(w, h))) - 2)), mips = Math.max(1, Math.min(6, Math.floor(Math.log2(Math.min(w, h)))));
    const size = (i) => [Math.max(1, w >> i), Math.max(1, h >> i)];
    this.tex = {
      color: t(HDR, [w, h], { samples: S }), depth: t(DEPTH, [w, h], { samples: S, usage: 'bind render read write' }), normal: t(NORMAL, [w, h], { samples: S }), motion: t(MOTION, [w, h], { samples: S }),
      z: t('r32float', [w, h], { usage: 'bind render read' }), normal1: t(NORMAL, [w, h]), motion1: t(MOTION, [w, h]), ao0: t('r8unorm', [aw, ah]), ao: t('r8unorm', [aw, ah]),
      far: t('r32float', [Math.ceil(w / 2), Math.ceil(h / 2)], { usage: 'bind store', mips: Math.max(1, Math.min(7, Math.floor(Math.log2(Math.max(w, h))) - 1)), label: 'farthest depth' }),
      hdr: t(HDR, [w, h]), history: [t(HDR, [w, h]), t(HDR, [w, h])], bloom: Array.from({ length: levels }, (_, i) => t(HDR, size(i + 1))),
    };
    this._size = { w, h, samples: S, levels, mips, ao: w / aw };
    this.late = null;
    this.groups = null;
    this.valid = false;
  }

  /** Targets only refraction and volumes need. */
  _lateTargets() {
    if (this.late) return this.late;
    const { w, h, mips } = this._size, g = this.gpu;
    this.late = { depth: g.texture(DEPTH, [w, h], { samples: this.samples, usage: 'bind render' }), scene: g.texture(HDR, [w, h], { mips }), z: g.texture('r32float', [w, h]), n: g.texture(NORMAL, [w, h]), m: g.texture(MOTION, [w, h]) };
    Object.assign(this.tex, { lateDepth: this.late.depth, scene: this.late.scene, sceneZ: this.late.z, lateN: this.late.n, lateM: this.late.m });
    this.groups = null;
    return this.late;
  }

  _makeGroups() {
    const g = this.gpu, T = this.tex, P = this.passes, E = this.environment;
    const frame = (uniform, o = {}) => g.bind(this.layouts.frame, [uniform, (o.shadow || this.emptyDepth).createView(), g.compareShadow, g.linear, E.view, (o.ao || this.white).createView(), (o.scene || this.empty2).createView(), (o.sceneZ || this.emptyZ).createView(), (o.normal || this.empty2).createView(), (o.z || this.emptyZ).createView(), E.sh, E.noise.createView(), g.repeat]);
    this.groups = {
      shadow: frame(this.uShadow), pre: frame(this.uFrame, { shadow: this.shadowMap }), main: frame(this.uFrame, { shadow: this.shadowMap, ao: T.ao, normal: T.normal1, z: T.z, scene: T.hdr }), // its scene is the last picture: mirrors on the floor read it
      late: this.late ? frame(this.uFrame, { shadow: this.shadowMap, ao: T.ao, normal: T.normal1, z: T.z, scene: T.scene, sceneZ: T.sceneZ }) : null, pick: frame(this.uPick),
      keepDepth: g.bind(P.keepDepth, [T.depth]), gather: g.bind(P.gather, [this.uFrame, T.depth, T.normal, T.motion]), ao: g.bind(P.ao, [this.uFrame, T.z, T.normal1, this.uAO]), aoBlur: g.bind(P.aoBlur, [null, T.z, T.ao0, this.uAO]), resolve: g.bind(P.resolve, [null, T.color]),
      far: Array.from({ length: T.far.mipLevelCount }, (_, m) => g.bind(m ? P.farther : P.farthest, [m ? T.far.createView({ baseMipLevel: m - 1, mipLevelCount: 1 }) : T.depth, T.far.createView({ baseMipLevel: m, mipLevelCount: 1 })])),
      temporal: [0, 1].map((i) => g.bind(P.temporal, [this.uFrame, T.hdr, T.history[1 - i], T.motion1, T.z, g.linear, this.uTAA])),
    };
  }

  // ---- drawing

  /** Fill the frame block for a view of the world. */
  _writeFrame({ alpha, jitter, lens, noise }) {
    const { w, h } = this._size, d = this.frameData, now = this.camera, was = this.cameraBefore || now, L = this._light, post = this.post;
    const cam = alpha < 1 ? new Camera({ ...now, position: v3.mix(was.position, now.position, alpha), target: v3.mix(was.target, now.target, alpha), fov: was.fov + (now.fov - was.fov) * alpha }) : now;
    const view = cam.view(w / h, lens, [jitter[0] * 2 / w, jitter[1] * 2 / h]), before = this._stepped === false ? view : new Camera({ ...now, ...(this.cameraPrev || was) }).view(w / h), F = (key, v, i) => put(d, key, v, i);
    F('viewProj', view.viewProj);
    F('viewProjNow', view.viewProjNow);
    F('viewProjPrev', before.viewProjNow);
    F('cam', [...view.eye, this.time]);
    F('right', [...view.right, view.tx]);
    F('up', [...view.up, view.ty]);
    F('fwd', [...view.forward, view.near]);
    F('size', [w, h, 1 / w, 1 / h]);
    F('jitter', [jitter[0] * 2 / w, jitter[1] * 2 / h, noise, 0]);
    F('keyDir', [...L.sun.dir, L.sun.size]);
    F('keyColor', [...L.sun.color, 1]);
    F('env', [L.intensity, this.environment.mips, L.fill, clamp(post.ao, 0, 2)]);
    [L.sky, L.horizon, L.ground, L.top, L.bottom].forEach((c, i) => F('sky', [...c, i === 4 ? L.kind : 0], i));
    const place = L.place;
    if (place) {
      F('place', [...place.floor, place.reach], 0);
      F('place', [...place.haze, place.hazeAmount], 1);
      F('place', place.orb ? [...place.orb.dir, place.orb.size] : [0, 0, 1, 0], 2);
      F('place', place.orb ? [...place.orb.color, place.orb.soft] : [0, 0, 0, 0], 3);
      F('place', [place.clouds, place.dust, place.pool, this._waiting], 4);
    }
    const fog = post.fog;
    F('fog', fog ? [...(fog.color ? color(fog.color) : v3.mul(v3.add(L.horizon, L.sky), 0.45)), fog.density ?? 0.08] : [0, 0, 0, 0], 0);
    F('fog', fog ? [fog.height ?? 0, fog.falloff ?? 0.35, fog.start ?? 0, fog.glow ?? 1] : [0, 1, 0, 0], 1);
    F('lightInfo', [this.lights.length, ...lens, view.focus]);
    this.lights.forEach((l, i) => {
      F('lights', [...l.position, l.radius], i * 2);
      F('lights', [...v3.mul(color(l.color), l.intensity), 0], i * 2 + 1);
    });
    const shadow = this._fitShadow(L);
    F('shadowVP', shadow.matrix);
    F('lens', [post.exposure, QUALITY[this.quality].mirror, shadow.depth * 0.8, 0]);
    F('shadow', [shadow.texel, shadow.depth, 1 / this.shadowSize, L.sun.shadow * (shadow.on ? 1 : 0)]);
    this.device.queue.writeBuffer(this.uFrame, 0, d);
    F('viewProj', shadow.matrix);
    F('jitter', [0, 0, noise, 1]);
    this.device.queue.writeBuffer(this.uShadow, 0, d);
    F('viewProj', view.viewProj);
    F('jitter', [jitter[0] * 2 / w, jitter[1] * 2 / h, noise, 0]);
    this.view = view;
    this.shadowView = shadow;
    return view;
  }

  /** A square map round everything that casts, locked to its own texels so that edges never crawl. */
  _fitShadow(L) {
    let c = null, r = 0;
    for (const o of this.objects) {
      if (!o.isReady || !o.visible || o.castShadow === false || (o.castShadow === null && o.materialType === 'solid' && o.formNow.mesh.open && o.formNow.bounds.size[1] < 1e-3)) continue;
      const b = o.bounds();
      if (!c) [c, r] = [b.center, b.radius];
      else {
        const d = v3.sub(b.center, c), l = v3.len(d);
        if (l + b.radius > r) {
          const n = l + r < b.radius ? b.radius : (l + r + b.radius) / 2;
          c = l + r < b.radius ? b.center : v3.add(c, d, (n - r) / Math.max(l, 1e-6));
          r = n;
        }
      }
    }
    const given = this.options.shadow;
    if (given?.radius) [c, r] = [given.center || this.camera.target, given.radius];
    const on = !!c;
    c = c || [0, 0, 0];
    r = Math.min(Math.max(r, 0.01), v3.len(v3.sub(this.camera.position, this.camera.target)) * 6);
    r = 1.12 ** Math.ceil(Math.log(r * 1.04) / Math.log(1.12));
    const D = L.sun.dir, R = v3.norm(v3.cross(Math.abs(D[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0], D)), U = v3.cross(D, R), texel = (2 * r) / this.shadowSize, snap = (x) => Math.round(x / texel) * texel, depth = r * 2.4;
    const x = snap(v3.dot(c, R)), y = snap(v3.dot(c, U)), z = snap(v3.dot(c, D));
    return { on, texel, depth, matrix: new Float32Array([R[0] / r, U[0] / r, -D[0] / depth, 0, R[1] / r, U[1] / r, -D[1] / depth, 0, R[2] / r, U[2] / r, -D[2] / depth, 0, -x / r, -y / r, z / depth + 0.5, 1]), center: v3.add(v3.add(v3.mul(R, x), U, y), D, z) };
  }

  /** One picture of the world into the HDR target. */
  _scene(e, { alpha = 1, jitter = [0, 0], lens = [0, 0], noise = 0 } = {}) {
    const live = this.objects.filter((o) => o.isReady && o.visible), late = live.some((o) => o.hasLate());
    if (late) this._lateTargets();
    for (const o of live) o.catchUp(e);
    if (!this.groups) this._makeGroups();
    const view = this._writeFrame({ alpha, jitter, lens, noise }), T = this.tex, G = this.groups, P = this.passes, { w, h } = this._size, Q = QUALITY[this.quality], q = this.device.queue;
    q.writeBuffer(this.uAO, 0, new Float32Array([this.post.aoRadius * Math.max(0.2, view.focus * 0.25), Q.slices, Q.steps, this._size.ao]));
    const look = { pixels: h / view.ty / 2 / Q.lod, near: view.near, far: T.far, size: [w, h], late: (1 - alpha) * this.lastStep };
    live.forEach((o) => {
      o.writeObject(alpha);
      o.resetArgs();
    });
    {
      const p = e.beginComputePass({ label: 'cull' });
      for (const o of live) {
        o.encodeCull(p, 'shadow', this.shadowView.matrix, look);
        if (!Q.hidden) o.encodeCull(p, 'all', view.viewProjNow, look);
        else if (o.hasOpaqueUnits()) o.encodeCull(p, 'again', view.viewProjNow, look);
      }
      p.end();
    }
    for (const o of live) o.companion?.encode(e, G.pre);
    const depthOf = (texture, load, readOnly = false) => (readOnly ? { view: texture.createView(), depthReadOnly: true } : { view: texture.createView(), depthLoadOp: load, depthStoreOp: 'store', depthClearValue: 0 });
    {
      const p = e.beginRenderPass({ label: 'shadow', colorAttachments: [], depthStencilAttachment: { view: this.shadowMap.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1 }, ...(this._timing ? { timestampWrites: this._stamp(1, true, false) } : {}) });
      p.setBindGroup(0, G.shadow);
      for (const o of live) o.draw(p, 'shadow');
      p.end();
    }
    const pre = (isLate, round = null) => {
      const p = e.beginRenderPass({ label: 'depth', colorAttachments: [T.normal, T.motion].map((t) => ({ view: t.createView(), loadOp: isLate || round === 'fresh' ? 'load' : 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] })), depthStencilAttachment: depthOf(T.depth, isLate || round === 'fresh' ? 'load' : 'clear') });
      p.setBindGroup(0, G.pre);
      for (const o of live) o.draw(p, 'pre', isLate, round);
      p.end();
    };
    pre(false, Q.hidden ? 'again' : null);
    if (Q.hidden && live.some((o) => o.parts.some((x) => x.lods))) {
      const p = e.beginComputePass({ label: 'hidden' });
      G.far.forEach((group, m) => {
        p.setPipeline(m ? P.farther : P.farthest);
        p.setBindGroup(0, group);
        p.dispatchWorkgroups(Math.ceil(Math.max(1, T.far.width >> m) / 8) + 1, Math.ceil(Math.max(1, T.far.height >> m) / 8) + 1);
      });
      for (const o of live) {
        o.encodeCull(p, 'test', view.viewProjNow, look);
        if (o.hasOpaqueUnits()) o.encodeCull(p, 'fresh', view.viewProjNow, look);
      }
      p.end();
      if (live.some((o) => o.hasOpaqueUnits())) pre(false, 'fresh');
    }
    if (late) {
      drawScreen(e, P.gather, G.gather, [this.late.z.createView(), this.late.n.createView(), this.late.m.createView()]);
      const keep = e.beginRenderPass({ label: 'keep depth', colorAttachments: [], depthStencilAttachment: depthOf(this.late.depth, 'clear') });
      keep.setPipeline(P.keepDepth);
      keep.setBindGroup(0, G.keepDepth);
      keep.draw(3);
      keep.end();
      pre(true);
    }
    drawScreen(e, P.gather, G.gather, [T.z.createView(), T.normal1.createView(), T.motion1.createView()]);
    if (this.post.ao > 0) {
      drawScreen(e, P.ao, G.ao, T.ao0.createView());
      drawScreen(e, P.aoBlur, G.aoBlur, T.ao.createView());
    }
    const main = (isLate, depth) => {
      const p = e.beginRenderPass({ label: isLate ? 'late' : 'main', colorAttachments: [{ view: T.color.createView(), loadOp: isLate ? 'load' : 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }], depthStencilAttachment: depthOf(depth, 'load', true) });
      p.setBindGroup(0, isLate ? G.late : G.main);
      for (const o of live) o.draw(p, 'main', isLate);
      if (!isLate) {
        p.setPipeline(P.backdrop);
        p.draw(3);
        const dust = Math.round((this._light.place?.dust || 0) * 320);
        if (dust) {
          p.setPipeline(P.dust);
          p.draw(6, dust);
        }
      }
      p.end();
    };
    main(false, late ? this.late.depth : T.depth);
    if (late) {
      const s = T.scene, level = (m) => s.createView({ baseMipLevel: m, mipLevelCount: 1 });
      drawScreen(e, P.resolve, G.resolve, level(0));
      this._sceneGroups = this._sceneFor === s ? this._sceneGroups : Array.from({ length: this._size.mips - 1 }, (_, m) => this.gpu.bind(P.halve, [level(m), this.gpu.linear]));
      this._sceneFor = s;
      this._sceneGroups.forEach((b, m) => drawScreen(e, P.halve, b, level(m + 1)));
      main(true, T.depth);
    }
    drawScreen(e, P.resolve, G.resolve, T.hdr.createView());
    return view;
  }

  /** Bloom, tone and output of an HDR picture. */
  _finish(e, source, view, pipeline, { sharpen = 0, noise = 0 } = {}) {
    const g = this.gpu, P = this.passes, T = this.tex, q = this.device.queue, post = this.post, n = T.bloom.length;
    if (post.bloom > 0) {
      q.writeBuffer(this.uBloom, 0, new Float32Array([1.9 / Math.max(post.exposure, 0.05), 0, 0, 0]));
      const down = (i) => g.bind(i ? P.bloomDown : P.bloomFirst, [null, i ? T.bloom[i - 1] : source, g.linear, ...(i ? [] : [this.uBloom])]);
      for (let i = 0; i < n; i++) drawScreen(e, i ? P.bloomDown : P.bloomFirst, down(i), T.bloom[i].createView());
      for (let i = n - 1; i > 0; i--) {
        const p = e.beginRenderPass({ colorAttachments: [{ view: T.bloom[i - 1].createView(), loadOp: 'load', storeOp: 'store' }] });
        p.setPipeline(P.bloomUp);
        p.setBindGroup(0, g.bind(P.bloomUp, [null, T.bloom[i], g.linear]));
        p.setBlendConstant([0.85, 0.85, 0.85, 1]);
        p.draw(3);
        p.end();
      }
    }
    q.writeBuffer(this.uGrade, 0, new Float32Array([post.exposure, post.bloom > 0 ? post.bloom / n * 1.4 : 0, post.vignette, post.grain, post.saturation, post.contrast, sharpen, this._light.kind === 3 ? 1 : 0]));
    drawScreen(e, pipeline, g.bind(pipeline, [this.uFrame, source, post.bloom > 0 ? T.bloom[0] : this.empty2, g.linear, this.uGrade]), view, this._timing ? { stamp: this._stamp(1, false, true) } : {});
    void noise;
  }

  /** A live picture: jittered, filtered over time. */
  _live(view, pipeline) {
    if (!this._size) this._resize();
    const e = this.device.createCommandEncoder({ label: 'frame' }), i = this.frame % 2, k = this.frame % 16, T = this.tex, g = this.gpu, P = this.passes;
    if (!this._stepped) this._holdStill(e);
    this._scene(e, { jitter: [halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5], noise: this.frame % 64 });
    this.device.queue.writeBuffer(this.uTAA, 0, new Float32Array([this.valid ? 1 : 0, 0, 0, 0]));
    drawScreen(e, P.temporal, this.groups.temporal[i], T.history[i].createView());
    let out = T.history[i];
    if (this.camera.aperture > 0 && QUALITY[this.quality].dof) {
      this.device.queue.writeBuffer(this.uDOF, 0, new Float32Array([this.view.focus, this.camera.aperture, this._size.h * 0.03, 0]));
      T.soft ||= g.texture(HDR, [this._size.w, this._size.h]);
      drawScreen(e, P.dof, g.bind(P.dof, [this.uFrame, out, T.z, g.linear, this.uDOF]), T.soft.createView());
      drawScreen(e, P.calm, g.bind(P.calm, [this.uFrame, T.soft, T.z, null, this.uDOF]), T.hdr.createView());
      out = T.hdr;
    }
    this._finish(e, out, view, pipeline, { sharpen: 0.35 });
    if (this._timing) e.resolveQuerySet(this.queries, 0, 4, this.queryBuffer, 0);
    const time = this._timing && !this._timeBusy, z = this.pointer.active && !this._zBusy;
    if (time) e.copyBufferToBuffer(this.queryBuffer, 0, this.queryRead, 0, 32);
    if (z) {
      const { w, h } = this._size, x = clamp(Math.floor(this.pointer.uv[0] * w), 0, w - 1), y = clamp(Math.floor(this.pointer.uv[1] * h), 0, h - 1);
      e.copyTextureToBuffer({ texture: T.z, origin: [x, y] }, { buffer: this.zRead, bytesPerRow: 256 }, [1, 1]);
    }
    this.device.queue.submit([e.finish()]);
    if (time) this._readTime();
    if (z) this._readPointer([...this.pointer.uv]);
    this.valid = true;
    this.frame++;
    this._stepped = false;
  }

  /** Nothing moved since the last picture: tell the temporal filter so. */
  _holdStill(e) {
    this.cameraBefore = this.cameraPrev = this._drawnCamera || this.cameraBefore;
    this._cameraStepped = { position: [...this.camera.position], target: [...this.camera.target], up: [...this.camera.up], fov: this.camera.fov };
    for (const o of this.objects) if (o.isReady && o.units) {
      e.copyBufferToBuffer(o.units, 0, o.unitsPrev, 0, o.capacity * UNIT_BYTES);
      o.matrixBefore = o.worldMatrix();
    }
    this._stepped = true;
  }

  /** Units get their first state in a step. Somebody who draws without ever stepping (a paused page, a single still) must see them too. */
  _firstState() {
    if (!this.objects.some((o) => o.isReady && o._reset && !o.paused)) return;
    const t = this.time;
    this.step(1 / 120);
    this.time = t;
  }

  /** False once a newer stage was made on the same canvas. React in development does that: it starts everything twice and throws the first away. */
  get _owns() {
    return !!this.canvas && OWNER.get(this.canvas) === this;
  }

  /** Draw the current moment to the canvas. Resolves when the GPU is done. */
  async render() {
    if (this.disposed || this.lost || (this.canvas && !this._owns)) return;
    this._resize();
    if (!this._hasSize()) return;
    this._firstState();
    this._live(this.context.getCurrentTexture().createView(), this.passes.final);
    this._drawnCamera = { position: [...this.camera.position], target: [...this.camera.target], up: [...this.camera.up], fov: this.camera.fov };
    await this.device.queue.onSubmittedWorkDone();
  }

  /** Draw into a texture of your own (same device). `format` must match how the pipeline was made: the canvas format. */
  renderTo(view, { width, height }) {
    if (this.disposed || this.lost) return;
    const k = this._scale * QUALITY[this.quality].scale;
    this._targets(Math.max(8, Math.round(width * k)), Math.max(8, Math.round(height * k)));
    this._firstState();
    this._live(view, this.passes.final);
    this._drawnCamera = { position: [...this.camera.position], target: [...this.camera.target], up: [...this.camera.up], fov: this.camera.fov };
  }

  /**
   * A still at full quality: many pictures of the same moment, each from a slightly different place on the lens, in the pixel and in time.
   * @param {{samples?:number, shutter?:number, pixels?:boolean}} [options] shutter: share of the last step that motion blur covers
   */
  async capture({ samples = 32, shutter = 0.5, pixels = false } = {}) {
    if (this.disposed || this.lost) return null;
    await this.settled();
    if (!pixels && !this._hasSize()) return null;
    this._firstState();
    const scale = this._scale;
    this._scale = 1;
    this._capturing = true; // stills are always as large as the canvas
    this._resize();
    const g = this.gpu, { w, h } = this._size, P = this.passes, sums = [0, 1].map(() => g.texture('rgba32float', [w, h]));
    const weights = [0, 1].map((add) => g.buffer(new Float32Array([1 / samples, add, 0, 0]), 'uniform')); // the first picture replaces, the others add
    for (let k = 0; k < samples; k++) {
      const e = this.device.createCommandEncoder({ label: 'capture' }), a = halton(k + 1, 5) * Math.PI * 2, r = Math.sqrt(halton(k + 1, 7)) * this.camera.aperture;
      // the shutter closes at the present moment; times are spread evenly but visited out of order
      const t = ((k * 0.6180339887) % 1);
      this._scene(e, { alpha: samples > 1 ? 1 - shutter * t : 1, jitter: [halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5], lens: [Math.cos(a) * r, Math.sin(a) * r], noise: k });
      drawScreen(e, P.accumulate, g.bind(P.accumulate, [this.tex.hdr, sums[1 - (k % 2)], weights[k ? 1 : 0]]), sums[k % 2].createView());
      this.device.queue.submit([e.finish()]);
      if (k % 8 === 7) await this.device.queue.onSubmittedWorkDone();
    }
    const e = this.device.createCommandEncoder({ label: 'capture' }), sum = sums[(samples - 1) % 2];
    // back to a texture that can be filtered
    const copy = await this._shared('copy', () => g.screen(FULLSCREEN + '@group(0) @binding(0) var t: texture_2d<f32>; @fragment fn fs(i: Screen) -> @location(0) vec4f { return textureLoad(t, vec2i(i.pos.xy), 0); }', 'copy', HDR));
    drawScreen(e, copy, g.bind(copy, [sum]), this.tex.hdr.createView());
    let out = null, read = null;
    const row = Math.ceil(w * 4 / 256) * 256;
    if (pixels || !this._owns) {
      out = g.texture('rgba8unorm', [w, h], { usage: 'render read' });
      read = this.device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      this._finish(e, this.tex.hdr, out.createView(), P.finalPixels);
      e.copyTextureToBuffer({ texture: out }, { buffer: read, bytesPerRow: row }, [w, h]);
    } else this._finish(e, this.tex.hdr, this.context.getCurrentTexture().createView(), P.final);
    this.device.queue.submit([e.finish()]);
    await this.device.queue.onSubmittedWorkDone();
    let result = null;
    if (read) {
      await read.mapAsync(GPUMapMode.READ);
      const from = new Uint8Array(read.getMappedRange()), data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) data.set(from.subarray(y * row, y * row + w * 4), y * w * 4);
      read.unmap();
      read.destroy();
      g.free(out);
      result = { width: w, height: h, data };
    }
    g.free(sums, weights);
    this._scale = scale;
    this._capturing = false;
    this.valid = false;
    return result;
  }

  /** A PNG of the current moment as a Blob. */
  async png({ samples = 32 } = {}) {
    const { width, height, data } = await this.capture({ samples, pixels: true });
    // premultiplied to straight alpha, as PNG stores it
    if (this._light.kind === 3) for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) if (data[i + 3]) data[i + c] = Math.min(255, (data[i + c] * 255) / data[i + 3]);
    const c = new OffscreenCanvas(width, height);
    c.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
    return c.convertToBlob({ type: 'image/png' });
  }

  /** Record the canvas in real time. Returns { stop() -> Promise<Blob> }. WebM first: hardware H.264 is said to be there on machines where it never delivers; recordLive() in src/export tests it. */
  record({ fps = 60, bitrate = 16e6, type } = {}) {
    const stream = this.canvas.captureStream(fps), kinds = [type, 'video/webm;codecs=vp9', 'video/webm', 'video/mp4'].filter(Boolean), mime = kinds.find((k) => MediaRecorder.isTypeSupported(k));
    const r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate }), parts = [];
    let begun;
    const first = new Promise((ok) => { begun = ok; });
    r.ondataavailable = (e) => {
      if (!e.data.size) return;
      parts.push(e.data);
      begun();
    };
    r.start(250);
    return {
      // the encoder of a page's first recording wakes up late: without this wait a short clip would be empty
      stop: () => Promise.race([first, new Promise((ok) => setTimeout(ok, 4000))]).then(() => new Promise((ok) => {
        r.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          ok(new Blob(parts, { type: mime }));
        };
        r.stop();
      })),
    };
  }

  // ---- the hand

  _listen() {
    const c = this.canvas, off = this._off = [], at = (e) => {
      const r = c.getBoundingClientRect();
      return [clamp((e.clientX - r.left) / Math.max(1, r.width)), clamp((e.clientY - r.top) / Math.max(1, r.height))];
    };
    const on = (type, fn) => {
      c.addEventListener(type, fn);
      off.push(() => c.removeEventListener(type, fn));
    };
    let downAt = null;
    const tell = (type, e) => this._emit('pointer', { type, x: this.pointer.uv[0], y: this.pointer.uv[1], position: this.pointer.position, event: e });
    on('pointermove', (e) => {
      this.pointer.uv = at(e);
      this.pointer.active = !(this.controls?.pointers.size > 1);
      this._place();
      tell('move', e);
    });
    on('pointerdown', (e) => {
      this.pointer.uv = downAt = at(e);
      this.pointer.active = this.pointer.pressed = true;
      this._place();
      const p = this.controls?.pointers.get(e.pointerId);
      // a finger on matter that feels touch stirs it; anywhere else it turns the view
      if (p && e.pointerType === 'touch') {
        p.stirs = this._feels();
        if (this.controls.pointers.size > 1) this.pointer.active = this.pointer.pressed = false; // two fingers move the camera
      }
      tell('down', e);
    });
    const up = (e) => {
      this.pointer.pressed = false;
      if (e.pointerType === 'touch') this.pointer.active = false;
      tell('up', e);
      const u = at(e);
      if (downAt && Math.hypot(u[0] - downAt[0], u[1] - downAt[1]) < 0.012 && this._listeners.get('pointer')?.size) this.pick(e.clientX - c.getBoundingClientRect().left, e.clientY - c.getBoundingClientRect().top).then((hit) => this._emit('pointer', { type: 'click', x: u[0], y: u[1], ...(hit || { object: null, position: null }), event: e }), () => {});
      downAt = null;
    };
    on('pointerup', up);
    on('pointercancel', up);
    on('pointerleave', (e) => {
      this.pointer.active = this.pointer.pressed = false;
      tell('leave', e);
    });
  }

  /** Is the pointer over an object with a touch field? */
  _feels() {
    const { w, h } = this._size, ray = this.camera.ray(...this.pointer.uv, w / h);
    return this.objects.some((o) => {
      if (!o.isReady || !o.fieldList.some((f) => f.type === 'touch')) return false;
      const b = o.bounds(), v = v3.sub(b.center, ray.origin), t = v3.dot(v, ray.direction);
      return t > 0 && v3.len(v3.sub(v, v3.mul(ray.direction, t))) < b.radius * 0.85;
    });
  }

  /** Between depth readings the pointer slides on the plane it was last seen on. */
  _place() {
    if (!this._size) return;
    const { w, h } = this._size, ray = this.camera.ray(...this.pointer.uv, w / h), f = v3.norm(v3.sub(this.camera.target, this.camera.position)), z = this._pointerZ ?? v3.len(v3.sub(this.camera.target, this.camera.position));
    this.pointer.position = v3.add(ray.origin, ray.direction, z / Math.max(v3.dot(ray.direction, f), 0.05));
  }

  async _readPointer(uv) {
    this._zBusy = true;
    try {
      await this.zRead.mapAsync(GPUMapMode.READ);
      const z = new Float32Array(this.zRead.getMappedRange(0, 4))[0];
      this.zRead.unmap();
      if (z < 1e5) this._pointerZ = this._pointerZ === undefined ? z : this._pointerZ + (z - this._pointerZ) * 0.35;
      this.pointer.over = z < 1e5;
      if (this.pointer.active) this._place();
    } catch { /* the device went away */ }
    this._zBusy = false;
    void uv;
  }

  /** What is under a point of the canvas (CSS pixels)? { object, unit, position, normal } or null. */
  async pick(x, y) {
    if (!this.groups || this.lost) return null;
    const c = this.canvas, u = x / (c?.clientWidth || c?.width || 1), v = y / (c?.clientHeight || c?.height || 1), { w, h } = this._size, d = this.frameData.slice(), view = this.camera.view(w / h), g = this.gpu;
    // enlarge the one pixel until it fills a picture of its own
    const M = view.viewProjNow.slice(), cx = u * 2 - 1, cy = 1 - v * 2;
    for (let i = 0; i < 4; i++) {
      M[i * 4] = (M[i * 4] - cx * M[i * 4 + 3]) * w;
      M[i * 4 + 1] = (M[i * 4 + 1] - cy * M[i * 4 + 3]) * h;
    }
    put(d, 'viewProj', M);
    put(d, 'cam', [...view.eye, this.time]);
    put(d, 'fwd', [...view.forward, view.near]);
    this.device.queue.writeBuffer(this.uPick, 0, d);
    const target = g.texture('rgba32uint', [1, 1], { usage: 'render read' }), depth = g.texture(DEPTH, [1, 1]), read = this.device.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const e = this.device.createCommandEncoder({ label: 'pick' }), p = e.beginRenderPass({ colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 0 } });
    p.setBindGroup(0, this.groups.pick);
    for (const o of this.objects) o.draw(p, 'pick');
    p.end();
    e.copyTextureToBuffer({ texture: target }, { buffer: read, bytesPerRow: 256 }, [1, 1]);
    this.device.queue.submit([e.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const raw = read.getMappedRange(0, 16).slice(0);
    read.unmap();
    read.destroy();
    g.free(target, depth);
    const [id, unit, n, bits] = new Uint32Array(raw), object = this.objects.find((o) => o.number === id);
    if (!object) return null;
    const z = new Float32Array(raw)[3], s = new Int16Array(new Uint32Array([n]).buffer), nx = s[0] / 32767, ny = s[1] / 32767, ray = this.camera.ray(u, v, w / h);
    return { object, unit: unit ? unit - 1 : null, position: v3.add(ray.origin, ray.direction, z / v3.dot(ray.direction, view.forward)), normal: [nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * (bits & 1 ? -1 : 1)] };
  }

  // ---- the clock

  /** Run in real time. Pauses by itself while the page or the canvas cannot be seen. */
  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this._last = null;
    const loop = (now) => {
      if (!this.running || this.disposed) return;
      this._raf = requestAnimationFrame(loop);
      if (this.lost || this._hidden || document.hidden || (this.canvas && !this._owns)) {
        this._last = null;
        return;
      }
      const gap = this._last === null ? 1000 / 60 : now - this._last;
      this._last = now;
      const dt = clamp(gap / 1000, 1 / 500, 1 / 20);
      this.controls?.update(dt);
      this._timing = !!this.queries;
      this.step(dt);
      this._resize();
      if (!this._hasSize()) return; // folded away: the clock runs on, nothing is drawn
      this._live(this.context.getCurrentTexture().createView(), this.passes.final);
      this._drawnCamera = { position: [...this.camera.position], target: [...this.camera.target], up: [...this.camera.up], fov: this.camera.fov };
      this._timing = false;
      this._adapt(gap);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  async _readTime() {
    this._timeBusy = true;
    try {
      await this.queryRead.mapAsync(GPUMapMode.READ);
      const t = new BigInt64Array(this.queryRead.getMappedRange()), ms = (a, b) => Number(t[b] - t[a]) / 1e6, sim = ms(0, 1), draw = ms(2, 3);
      if (draw > 0 && draw < 1000) this.stats.gpu = draw + Math.max(0, Math.min(sim, 1000));
      this.stats.sim = sim;
      this.queryRead.unmap();
    } catch { /* the device went away */ }
    this._timeBusy = false;
  }

  /** quality 'auto': trade pixels first, then units, to keep the frame rate; win them back slowly. */
  _adapt(gap) {
    const f = this._fps;
    f.sum += gap;
    if (++f.n < 30) return;
    const frame = f.sum / f.n, work = this.stats.gpu ?? frame;
    f.sum = f.n = 0;
    this.stats.frame = frame;
    this.stats.units = this.objects.reduce((s, o) => s + (o.isReady ? Math.floor(o.capacity * o.share()) : 0), 0);
    if (this.asked !== 'auto' || this._pending.size) return;
    const slow = this.stats.gpu !== null ? work > 14.5 : frame > 20, fast = this.stats.gpu !== null ? work < 8.5 : frame < 17.2;
    let { _scale: scale, _density: density = 1 } = this;
    if (slow) {
      f.calm = 0;
      if (scale > 0.6) scale = Math.max(0.6, scale * 0.88);
      else density = Math.max(0.3, density * 0.85);
    } else if (fast && ++f.calm > 5 && (scale < 1 || density < 1)) {
      f.calm = 0;
      if (density < 1) density = Math.min(1, density * 1.1);
      else scale = Math.min(1, scale * 1.08);
    }
    if (scale !== this._scale) this._scale = scale;
    if (density !== this._density) {
      this._density = density;
      this.objects.forEach((o) => { o.density = density; });
    }
    this.stats.scale = scale;
    this.stats.density = density;
  }

  // ---- saving

  _linkedField(spec) {
    const f = spec && typeof spec === 'object' && spec.id ? this._linked.get(spec.id) : null;
    if (!f) return null;
    return !!spec.invert !== !!f.values.invert ? f.inverse() : f;
  }

  _linkField(field) {
    if (!this._linked.has(field.id)) this._linked.set(field.id, field);
  }

  /** The whole scene as plain data. */
  toJSON() {
    const { fog, ...post } = this.post;
    return { version: 1, env: clone(this._env), camera: this.camera.toJSON(), post: { ...post, fog: clone(fog) }, lights: this.lights.map((l) => ({ ...l })), objects: this.objects.map((o) => o.toJSON()), ...(this.motion ? { motion: this.motion.toJSON() } : {}) };
  }

  /** Replace the scene with a saved one. Resolves when all of it can be drawn. */
  async load(json) {
    let s = typeof json === 'string' ? JSON.parse(json) : json;
    if (s?.format === 'living-materials/scene') s = s.scene; // a scene file, from exportScene or the studio
    [...this.objects].forEach((o) => o.dispose());
    this._linked.clear();
    this.motion = null;
    this.lights = [];
    if (s.env) this.env = s.env;
    if (s.camera) this.camera.set(s.camera);
    this.post = { ...POST, ...(s.post || {}) };
    (s.lights || []).forEach((l) => this.addLight(l));
    const list = (s.objects || []).map((o) => this.add(o));
    await Promise.all(list.map((o) => o.ready));
    if (s.motion?.tracks?.length) this.motion = new Motion(this, s.motion, list);
    return list;
  }

  /** Real geometry with baked colours as a binary glTF file. Without an object: the whole stage. Options: see src/export/glb.js. */
  async exportGLB(object = null, options = {}) {
    await this.settled();
    this._firstState();
    const { exportGLB } = await import('./export/glb.js');
    return exportGLB(this, object ? [object].flat() : this.objects.filter((o) => o.visible), options);
  }

  // ---- end and return

  async _lost(why, device) {
    if (this.disposed || device !== this.device || why.reason === 'destroyed' && !this._testLoss) return;
    this._testLoss = false;
    this.lost = true;
    this._emit('lost', why.message);
    this.gpu.alive.clear();
    this._cache.clear();
    this.groups = this.tex = this.late = this._size = this.shadowMap = null;
    this._zBusy = this._timeBusy = false;
    try {
      await new Promise((r) => setTimeout(r, 300));
      await this._init(null);
      const jobs = this.objects.map((o) => o._rebuild());
      this.lost = false;
      await Promise.all(jobs);
      this._emit('restored');
    } catch (e) {
      console.warn('living-materials: the graphics device was lost and could not be restored.', e.message);
    }
  }

  /** Free every buffer, texture, listener and timer. The canvas can be used again afterwards. */
  dispose() {
    if (this.disposed) return;
    this.stop();
    [...this.objects].forEach((o) => o.dispose());
    this.disposed = true;
    this.controls?.dispose();
    this._off?.forEach((f) => f());
    this._watch?.disconnect();
    this._seen?.disconnect();
    this._tweens.forEach((t) => t.end(true));
    this._tweens = [];
    this._listeners.clear();
    this.device.removeEventListener?.('uncapturederror', this._onError);
    if (this._owns) {
      this.context?.unconfigure();
      OWNER.delete(this.canvas);
    }
    this.queries?.destroy();
    this.gpu.dispose(this.own);
  }
}

/**
 * Make a stage on a canvas.
 * @param {HTMLCanvasElement|null} canvas null draws only into textures and captures
 * @param {object} [options] see index.d.ts
 */
export async function createStage(canvas, options = {}) {
  const stage = new Stage(canvas, options);
  try {
    await stage._init(options.device);
  } catch (e) {
    if (e instanceof NoWebGPU && canvas) showFallback(canvas, e.message, options);
    throw e;
  }
  if (canvas) {
    if (options.controls !== false) {
      stage.controls = new Controls(stage, canvas);
      if (typeof options.controls === 'object') Object.assign(stage.controls, options.controls);
    }
    stage._listen();
    if (options.resize !== false && typeof ResizeObserver !== 'undefined') {
      stage._watch = new ResizeObserver(() => { stage._stale = true; });
      stage._watch.observe(canvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      stage._seen = new IntersectionObserver((list) => { stage._hidden = !list.at(-1).isIntersecting; });
      stage._seen.observe(canvas);
    }
    if (options.autoplay !== false) stage.start();
  }
  (options.objects || []).forEach((o) => stage.add(o));
  return stage;
}

/** Without WebGPU: say so where the picture would have been, over a poster if there is one. */
function showFallback(canvas, message, { poster, fallback = true }) {
  if (!fallback || !canvas.parentNode) return;
  const box = document.createElement('div');
  box.className = 'living-materials-fallback';
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', message);
  box.style.cssText = `position:relative;display:grid;place-items:end start;box-sizing:border-box;width:${canvas.clientWidth ? canvas.clientWidth + 'px' : '100%'};min-height:${canvas.clientHeight || 240}px;max-width:100%;background:${poster ? `center/cover no-repeat url("${encodeURI(poster)}")` : 'linear-gradient(160deg,#3b4a5a,#1d242c)'};color:#fff;font:15px/1.45 system-ui,sans-serif`;
  const note = document.createElement('p');
  note.textContent = message;
  note.style.cssText = 'margin:0;padding:12px 16px;background:rgba(0,0,0,.6);max-width:46ch';
  box.append(note);
  canvas.style.display = 'none';
  canvas.after(box);
}

export { toField };
