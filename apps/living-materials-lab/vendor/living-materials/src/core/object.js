// One living object: a form, a material and fields, with everything that belongs to it on the GPU.
import { check, defaults, layout, lerpValue, write } from './params.js';
import { clone, ease, getPath, m4, quat, rng, smoothstep, v3 } from './math.js';
import { build, pair, toForm } from '../forms/index.js';
import { ANCHOR_WORDS } from '../forms/anchors.js';
import { Field, toField } from '../fields/index.js';
import { loadMaterial } from '../materials/index.js';
import { CULL, MAX_EVENTS, SIM_FIELDS, simCode, simPlan, WARP } from './wgsl/sim.js';
import { OBJECT_FIELDS, OBJECT_PLAN, UNIT_BYTES } from './wgsl/units.js';
import { buildPart, resourceLayout, VERTEX_FLOATS } from './program.js';

export const SUBSTEP = 1 / 120;
export const MAX_SUBSTEPS = 16;
const WARP_RES = 32, WARP_UNITS = 3072, LISTS = 10, SHADOW_LIST = 3;
/** Rounds of culling and the lists they fill; three levels of detail each. MAIN is what the picture shows. */
const MAIN = 0, AGAIN = 4, FRESH = 7;
const align = (n) => Math.ceil(n / 256) * 256;

/** Same random numbers as lm_rand in WGSL. */
const pcg = (v) => {
  const s = (Math.imul(v, 747796405) + 2891336453) >>> 0, w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0;
  return ((w >>> 22) ^ w) >>> 0;
};
const rand = (id, channel) => pcg((id ^ pcg(channel * 7919 + 17)) >>> 0) / 4294967296;

let numbers = 0;

/** Farthest vertex of a unit from its root, in unit space. Long materials work it out from their parameters. */
const reachOf = (part, params) => (typeof part.reach === 'function' ? part.reach(params) : part.reach ?? 2);

export class LivingObject {
  /** @param {import('../stage.js').Stage} stage */
  constructor(stage, spec) {
    this.stage = stage;
    this.number = ++numbers % 2000 || ++numbers;
    this.name = spec.name || null;
    this.form = toForm(spec.form || 'sphere');
    const m = typeof spec.material === 'string' || !spec.material ? { type: spec.material || 'solid' } : { ...spec.material };
    this.materialType = m.type;
    this.preset = m.preset || null;
    this.customSurface = m.surface || spec.surface || '';
    const { type, preset, surface, ...given } = m;
    this._given = { ...given, ...(spec.params || {}) };
    this.params = { ...this._given };
    this.count = spec.count ? Math.round(spec.count) : null;
    this.seed = spec.seed ?? 1;
    this.visible = spec.visible ?? true;
    /** Not needed in the first picture: it is built after everything that was added without this, so that the scene opens sooner. */
    this.later = spec.later === true;
    /** Stands still and costs nothing. For matter that waits out of sight, together with visible = false. */
    this.paused = false;
    /** For materials made of a volume: { detail: voxels compared with the usual number, room: [x, y, z] a posed body needs beyond its rest pose, margin } */
    this.volume = spec.volume ? { ...spec.volume } : {};
    this.castShadow = spec.castShadow ?? null;
    this.position = [...(spec.position || [0, 0, 0])];
    this.rotation = [...(spec.rotation || [0, 0, 0])];
    this.scale = spec.scale ?? 1;
    this.tint = spec.tint || '#ffffff';
    this.pose = spec.pose ?? null;
    this.poseSpeed = spec.poseSpeed ?? 1;
    /** Fields by name: object.fields.grow.progress = 1 */
    this.fields = {};
    this.fieldList = [];
    for (const f of spec.fields || []) this._addField(f);
    this.morphing = { progress: 0, stagger: 0.45, arc: 0.35, swirl: 0.12, glow: 0.3 };
    this.loose = 0;
    this._roomToTwist = 0;
    this._events = [];
    this._burstSerial = 0;
    this._buffers = [];
    this.isReady = false;
    this.disposed = false;
    /** Resolves when the object can be drawn. */
    this.ready = stage._track(this._build());
    this.ready.catch(() => {});
  }

  // ---- public

  /** A field by name, or undefined. */
  field(name) {
    return this.fields[name];
  }

  /** Add a field to a living object. The simulation is rebuilt in the background; state is kept. */
  addField(field) {
    const f = this._addField(field);
    this.stage._track((async () => {
      await this.ready.catch(() => {}); // it has said so itself
      if (!this.isReady || this.disposed || !this.fieldList.includes(f)) return;
      await this._enliven();
      if (f.type === 'morph' && f.to && !this._scrub && !this.formNext) {
        this._scrub = { field: f, to: toForm(f.to) };
        await this._prepareMorph(this._scrub.to);
      }
      if (!this.disposed) await this._makeSim();
    })());
    return f;
  }

  removeField(name) {
    const f = this.fields[name];
    if (!f) return;
    delete this.fields[name];
    this.fieldList = this.fieldList.filter((x) => x !== f);
    if (this._scrub?.field === f) { // nothing turns it any more: back to its own form
      this._scrub = null;
      this.morphing = { ...this.morphing, progress: 0 };
    }
    this._fieldsChanged();
  }

  _fieldsChanged() {
    if (this.isReady) this.stage._track(this._makeSim());
    else this._newFields = true; // the simulation is being made with the old list; _build looks here before it ends
  }

  /** Replace all fields at once. Fields that are in both lists keep their state. */
  setFields(list) {
    this.fields = {};
    this.fieldList = [];
    for (const f of list) this._addField(f);
    this._fieldsChanged();
    return this;
  }

  /** Change anything at once, by name or path: set({ size: 1.2, 'colors.0': '#f36', 'fields.grow.progress': 1, position: [0, 1, 0] }). */
  set(values) {
    for (const [path, value] of Object.entries(values)) this._set(path, value);
    return this;
  }

  /** Read the value behind a path. */
  get(path) {
    if (path.startsWith('fields.')) return getPath(this.fields, path.slice(7));
    if (['position', 'rotation', 'scale', 'visible', 'tint', 'loose'].includes(path.split('.')[0])) return getPath(this, path);
    if (path.startsWith('morphing.')) return getPath(this, path);
    return getPath(this.params, path.replace(/^params\./, ''));
  }

  /**
   * Move values over time. Returns a promise with cancel(). A newer animation of the same value takes over from where it is.
   * @param {Record<string, any>} targets @param {{duration?:number, ease?:string|Function, delay?:number}} [options] seconds
   */
  animate(targets, options = {}) {
    return this.stage._animate(this, targets, options);
  }

  /** Turn into another form, unit by unit along short paths. Resolves when it has arrived. A newer morph takes over from where the crowd is. */
  morph(form, { duration = 2, ease: curve = 'inOutSine', ...how } = {}) {
    const next = toForm(form);
    let tween = null, cancelled = false;
    this._morphing?.cancel(); // or the one whose form takes longest to build would win
    const job = (async () => {
      // all of it is tracked, so that `await stage.settled()` right after morph() finds the morph under way
      await this.stage._track((async () => {
        await this.ready;
        if (cancelled || this.disposed) return;
        await this._prepareMorph(next, () => cancelled);
        if (cancelled || this.disposed) return;
        Object.assign(this.morphing, how, { progress: 0 });
        tween = this.animate({ 'morphing.progress': 1 }, { duration, ease: curve });
      })());
      if (!tween) return;
      await tween;
      if (!tween.cancelled) await this._finishMorph();
    })();
    job.cancel = () => {
      cancelled = true;
      tween?.cancel();
    };
    this._morphing = job;
    return job;
  }

  /** Throw matter outwards from a place (object units). Units drift until gather(), or for \`hold\` seconds. */
  burst({ at = [0, 0, 0], strength = 1, radius = 2.4, lift = 0.25, loosen = 1, hold = null } = {}) {
    const event = { at, strength: strength * 4.2, radius, lift, loosen };
    if (this.isReady && this.capacity <= 100) { // a plain solid first needs units that can fly
      this.stage._track((async () => {
        await this._enliven();
        if (this.disposed) return;
        await this._makeSim();
        this._events.push(event);
      })());
    } else this._events.push(event);
    this._gather = 0;
    this._loosened = true;
    if (hold !== null) this._gatherAt = this.stage.time + hold;
    return this;
  }

  /** Call loose matter home. */
  gather({ speed = 1 } = {}) {
    this._gather = 2.4 * speed;
    this._gatherAt = null;
    return this;
  }

  /** Bone matrices for skinned forms: a motion name, a pose object, fn(seconds) -> pose, or a Float32Array of 4x4 matrices. */
  setPose(pose) {
    this.pose = pose;
    return this;
  }

  toJSON() {
    const schema = this.material?.params || {}, base = this.material ? { ...defaults(schema), ...(this.preset ? this.material.presets?.[this.preset]?.params || {} : {}) } : {};
    const material = { type: this.materialType, ...(this.preset ? { preset: this.preset } : {}) };
    for (const [k, v] of Object.entries(this.params)) if (!this.material || JSON.stringify(v) !== JSON.stringify(base[k])) material[k] = clone(v);
    if (this.customSurface) material.surface = this.customSurface;
    const out = { ...(this.name ? { name: this.name } : {}), form: this.form.toJSON(), material, fields: this.fieldList.map((f) => f.toJSON()), position: [...this.position], rotation: [...this.rotation], scale: this.scale };
    if (this.count) out.count = this.count;
    if (Object.keys(this.volume).length) out.volume = clone(this.volume);
    if (typeof this.pose === 'string') out.pose = this.pose;
    if (this.castShadow !== null) out.castShadow = this.castShadow;
    if (!this.visible) out.visible = false;
    if (this.tint !== '#ffffff') out.tint = this.tint;
    return out;
  }

  /** Average world scale. */
  worldScale() {
    return typeof this.scale === 'number' ? this.scale : (this.scale[0] + this.scale[1] + this.scale[2]) / 3;
  }

  /** Rotation in the world, with what spin fields add. */
  worldRotation() {
    const r = this.rotation.length === 4 ? quat.norm(this.rotation) : quat.euler(this.rotation);
    return this._turn ? quat.mul(r, this._turn) : r;
  }

  worldMatrix() {
    return m4.compose(this.position, this.worldRotation(), this.scale);
  }

  /**
   * Where things are at rest, in the world: the surface as triangles, and the place of every unit. Once the object is ready.
   * For fields and scripts of your own that need to know what is near what.
   */
  geometry() {
    const { mesh, anchors } = this.formNow, M = this.worldMatrix(), q = this.worldRotation(), n = this.capacity, units = { positions: new Float32Array(n * 3), normals: new Float32Array(n * 3) };
    const turned = (list, move) => { const out = new Float32Array(list.length); for (let i = 0; i < out.length; i += 3) out.set(move([list[i], list[i + 1], list[i + 2]]), i); return out; };
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { units.positions[i * 3 + k] = anchors[i * ANCHOR_WORDS + k]; units.normals[i * 3 + k] = anchors[i * ANCHOR_WORDS + 4 + k]; }
    const place = (p) => m4.point(M, p), aim = (v) => quat.rotate(q, v);
    return { positions: turned(mesh.positions, place), normals: turned(mesh.normals, aim), indices: mesh.indices, units: { positions: turned(units.positions, place), normals: turned(units.normals, aim) } };
  }

  /** For fields: turn the whole object in this step (a quaternion in object space). */
  turnBy(q) {
    this._turn = this._turn ? quat.mul(this._turn, q) : q;
  }

  /** For fields: twist the form about an axis through its origin, by so many turns from one end to the other. Returns where the axis has its middle and 1 / half its length. */
  twistBy(axis, turns, sway, time) {
    const a = this.formNow.bounds, b = this.formNext?.bounds, k = b ? smoothstep(0, 1, this.morphing.progress) : 0, span = (q) => Math.abs(axis[0] * q.size[0]) + Math.abs(axis[1] * q.size[1]) + Math.abs(axis[2] * q.size[2]);
    const center = b ? v3.mix(a.center, b.center, k) : a.center, length = b ? span(a) + (span(b) - span(a)) * k : span(a), middle = v3.dot(center, axis), inverse = 2 / Math.max(length, 1e-4);
    if (turns && this.wantsVolume && Math.abs(turns) > this._roomToTwist) { // a word turned about its height needs a deeper box; made with some to spare, because it is made anew
      this._roomToTwist = Math.abs(turns) * 1.4;
      this._twistAxis = axis;
      this._makeVolumes();
      this._makeGroup();
    }
    if (turns) this._twist = [...axis, turns * Math.PI, middle, inverse, Math.min(1, Math.max(0, sway)), time];
    return [middle, inverse];
  }

  /** World bounding sphere, generous enough for what fields do. */
  bounds() {
    if (!this.formNow) return null;
    const a = this.formNow.bounds, b = this.formNext?.bounds, M = this.worldMatrix(), k = this.morphing.progress;
    const c = b ? v3.mix(a.center, b.center, k) : a.center, r = b ? a.radius + (b.radius - a.radius) * k : a.radius;
    return { center: m4.point(M, c), radius: r * this.worldScale() * (this.formNow.skeleton ? 1.15 : 1) + this.unitReach() + (this.material?.room?.(this) || 0) * this.worldScale() };
  }

  /** How far a unit sticks out of the form, world units. */
  unitReach() {
    const units = this.material?.parts.find((p) => p.kind === 'units');
    return units ? this.unitSize() * reachOf(units, this.params) * this.worldScale() : 0;
  }

  unitSize() {
    return (this.formNow?.spacing || 0.02) * (this.params.size ?? 1) * Math.sqrt(1 / Math.max(this.share(), 0.05));
  }

  /** Share of the units that is drawn when quality 'auto' saves time. A skin can be thinner; a few units, or units at places somebody chose, are all needed. */
  share() {
    return this.capacity < 400 || this.form.type === 'points' ? 1 : this.density;
  }

  /** Distances from a place (object units) to the nearest and the farthest anchor; fronts start and finish there. */
  reach(o) {
    let near = Infinity, far = 0;
    for (const f of [this.formNow, this.formNext]) {
      if (!f) continue;
      for (let i = 0, a = f.anchors; i < a.length; i += ANCHOR_WORDS * 3) {
        const d = Math.hypot(a[i] - o[0], a[i + 1] - o[1], a[i + 2] - o[2]);
        near = Math.min(near, d);
        far = Math.max(far, d);
      }
    }
    return far > near ? [near, far] : [0, Math.max(far, 1e-3)];
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stage._remove(this);
    this._free();
  }

  // ---- building

  _addField(x) {
    let f = x instanceof Field ? x : this.stage._linkedField(x) || toField(x), name = f.name, n = 2;
    while (this.fields[name]) name = `${f.name}${n++}`;
    this.fields[name] = f;
    this.fieldList.push(f);
    if (f.id) this.stage._linkField(f);
    return f;
  }

  _set(path, value) {
    const [head, ...rest] = path.split('.');
    if (path === 'fields') return void Object.entries(value).forEach(([k, v]) => this.fields[k].set(v));
    if (head === 'fields') {
      const f = this.fields[rest[0]];
      if (!f) throw new Error(`living-materials: this object has no field "${rest[0]}". It has: ${Object.keys(this.fields).join(', ') || 'none'}.`);
      if (rest.length === 1) return void f.set(value);
      if (rest.length === 2) return void f.set({ [rest[1]]: value });
      const v = clone(f.values[rest[1]]);
      v[rest[2]] = value;
      return void f.set({ [rest[1]]: v });
    }
    if (['position', 'rotation', 'scale', 'visible', 'castShadow', 'tint', 'loose', 'pose', 'poseSpeed', 'name'].includes(head) || head === 'morphing') {
      if (rest.length) {
        if (Array.isArray(this[head])) this[head] = [...this[head]];
        this[head][rest[0]] = value;
      } else this[head] = Array.isArray(value) ? [...value] : value;
      return;
    }
    if (path === 'preset') return void this._applyPreset(value);
    if (path === 'form') return void this.morph(value);
    const key = head === 'params' ? rest.shift() : head;
    if (!this.material) { // still loading: remember, check later
      if (rest.length) throw new Error('living-materials: wait for object.ready before setting single entries like "colors.0".');
      this.params[key] = this._given[key] = value;
      return;
    }
    if (rest.length) {
      const v = clone(this.params[key]);
      if (!v) check(this.material.params, key, value, this.materialType);
      v[rest[0]] = value;
      value = v;
    }
    this.params[key] = check(this.material.params, key, value, this.materialType);
    this._paramsDirty = true;
    if (this.material.params[key]?.rebuild) this._meshDirty = true;
  }

  _applyPreset(name) {
    const p = this.material.presets?.[name];
    if (!p) throw new Error(`living-materials: "${this.materialType}" has no preset "${name}". It has: ${Object.keys(this.material.presets || {}).join(', ')}.`);
    this.preset = name;
    Object.assign(this.params, defaults(this.material.params), clone(p.params));
    this._paramsDirty = this._meshDirty = true;
  }

  /** Does a surface lie under the units? Then its vertices have to know which. */
  _carries() {
    return this.capacity > 100 && this.material.parts.some((p) => p.kind === 'surface');
  }

  async _build() {
    const { stage } = this, gpu = stage.gpu, M = this.material = await loadMaterial(this.materialType);
    if (this.later) await stage._first(); // shaders that compile at the same time slow each other down
    if (this.disposed) return void this._free(); // gone before it began: nothing to compile or build
    const start = { ...defaults(M.params) };
    if (this.preset) {
      if (!M.presets?.[this.preset]) throw new Error(`living-materials: "${this.materialType}" has no preset "${this.preset}". It has: ${Object.keys(M.presets || {}).join(', ')}.`);
      Object.assign(start, clone(M.presets[this.preset].params));
    }
    this.params = start;
    for (const [k, v] of Object.entries(this._given)) this.params[k] = check(M.params, k, v, M.type);
    const wants = M.parts.some((p) => p.kind === 'units' && !p.spare), needsState = wants || this.fieldList.length > 0 || this._events.length > 0 || M.parts.some((p) => p.kind === 'volume');
    this.wantsVolume = M.parts.some((p) => p.kind === 'volume' || p.needsVolume);
    const asked = M.fixed || this.count || M.count || 20000;
    this.capacity = M.fixed ? M.fixed : wants ? Math.max(200, Math.round(asked * stage.unitFactor())) : needsState ? WARP_UNITS : 16;
    this.density = 1;
    this.stateWidth = M.state || 0;
    this.plan = layout(M.params, 'Params');
    const early = this._programs(); // compiling takes longest, so it starts at once and runs beside the building of the form
    early.catch(() => {});
    const form = await build(this.form, this.capacity, this._carries(), () => !this.disposed);
    if (this.disposed) {
      await early.catch(() => {});
      return void this._free();
    }
    this._makeUnits(form);
    this.uObject = gpu.buffer(OBJECT_PLAN.bytes, 'uniform', 'object');
    this.objectData = new Float32Array(OBJECT_PLAN.words);
    this.uParams = gpu.buffer(this.plan.bytes, 'uniform', 'params');
    this.paramData = new Float32Array(this.plan.words);
    this.args = gpu.buffer(20 * LISTS, 'storage indirect read', 'draw arguments');
    this.uCull = [0, 1, 2, 3].map(() => gpu.buffer(144, 'uniform', 'cull'));
    this.warp = [0, 1].map(() => (this.wantsVolume ? gpu.texture('rgba16float', [WARP_RES, WARP_RES, WARP_RES], { usage: 'bind store', dimension: '3d', label: 'warp' }) : null));
    this.uWarp = gpu.buffer(112, 'uniform', 'warp');
    await early;
    if (this.disposed) return void this._free();
    this._setBones();
    if (this.wantsVolume) {
      this.sourceNow = stage.baker.source(form.mesh);
    }
    for (const f of this.fieldList) if (f.type === 'morph' && f.to) this._scrub = { field: f, to: toForm(f.to) };
    if (this._scrub) await this._prepareMorph(this._scrub.to);
    await Promise.all([this._makeParts(), this._makeSurfaceMesh()]);
    if (this._newFields) await this._makeSim();
    if (this.disposed) return void this._free();
    this._makeVolumes();
    this._makeGroup();
    this._paramsDirty = true;
    this._reset = true;
    this.matrixBefore = this.worldMatrix();
    this.isReady = true;
    return this;
  }

  /** Everything whose size is the number of units. */
  _makeUnits(form) {
    const { gpu } = this.stage;
    this.capacity = form.count;
    this.formNow = form;
    this.formNext = null;
    this.anchorsNow = gpu.buffer(form.anchors, 'storage', 'anchors');
    this.anchorsNext = this.anchorsNow;
    this.units = gpu.buffer(this.capacity * UNIT_BYTES, 'storage read', 'units');
    this.unitsPrev = gpu.buffer(this.capacity * UNIT_BYTES, 'storage', 'units before');
    this.extra = gpu.buffer(Math.max(16, this.capacity * this.stateWidth * 16), 'storage read', 'extra state');
    this.slot = align(this.capacity * 4) / 4;
    this.visibleList = gpu.buffer(this.slot * 4 * LISTS, 'storage', 'visible');
    this.seen = gpu.buffer(this.capacity * 4, 'storage', 'seen');
    this.cullWork = gpu.buffer(this.slot * 4 + Math.ceil(this.capacity / 64) * 16, 'storage', 'cull');
  }

  /** A plain solid starts with next to no units, because nothing moves it. The first field changes that: its surface has to hang on enough of them. */
  async _enliven() {
    if (this.capacity > 100 || this.material.fixed || !this.surfaceNow) return;
    const g = this.stage.gpu, form = await build(this.form, WARP_UNITS, true);
    if (this.disposed || this.capacity > 100) return;
    const next = this.nextForm, old = [this.surfaceNow, this.surfaceNext].filter(Boolean).flatMap((m) => [m.vertex, m.extra, m.index]);
    g.free(this.anchorsNow, this.anchorsNext, this.units, this.unitsPrev, this.extra, this.visibleList, this.seen, this.cullWork, old);
    this._makeUnits(form);
    this.surfaceNow = this._uploadMesh(form);
    this.surfaceNext = null;
    this._makeGroup();
    this._reset = true;
    if (next) await this._prepareMorph(next);
  }

  /** Everything that has to be compiled and does not depend on the form, side by side. */
  async _programs() {
    const { stage, material: M } = this, { gpu } = stage;
    const cull = async () => {
      this.pCull = await stage._shared('cull', async () => {
        const lay = gpu.device.createBindGroupLayout({ entries: [...['uniform', 'read-only-storage', 'storage', 'storage', 'storage', 'storage'].map((type, binding) => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type } })), { binding: 6, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'unfilterable-float' } }] }), layoutOf = gpu.device.createPipelineLayout({ bindGroupLayouts: [lay] });
        return { layout: lay, steps: await Promise.all(['choose', 'total', 'fill'].map((entry) => gpu.compute(CULL, 'cull', layoutOf, entry))) };
      });
      this.pWarp = await stage._shared('warp', () => gpu.compute(WARP, 'warp'));
    };
    const own = async () => {
      if (M.resources) {
        this.resources = await stage._shared(`resources/${M.type}`, async () => {
          const list = await M.resources({ device: gpu.device, gpu, rng, noise: stage.environment.noise });
          M.resourceList = list.map(({ name, kind, type }) => ({ name, kind, type }));
          const lay = resourceLayout(gpu.device, list);
          return { layout: lay, group: gpu.bind(lay, list.map((r) => r.resource)) };
        });
      }
      if (M.companion) { // a material may keep textures and compute work of its own per object (liquid does)
        this.companion = await M.companion(this);
        this.resources = this.companion.resources;
      }
      await Promise.all(M.parts.map((part, i) => this._program(part, i)));
    };
    await Promise.all([cull(), own(), this._makeSim(), this.wantsVolume ? stage.baker.init() : null]);
  }

  _program(part, i) {
    const { stage, material: M } = this;
    return stage._shared(`part/${M.type}/${i}/${stage.samples}/${this.customSurface}`, () => buildPart(stage.gpu, stage.layouts, M, part, { samples: stage.samples, custom: this.customSurface, resourceGroup: this.resources?.layout }));
  }

  async _makeSim() {
    const ticket = this._simTicket = (this._simTicket || 0) + 1;
    const gpu = this.stage.gpu, plan = simPlan(this.fieldList), M = this.material, params = M.update ? { wgsl: this.plan.wgsl } : null;
    const code = simCode(plan, M.update || '', this.stateWidth, params, M.update ? `const LM_STATE = ${Math.max(1, this.stateWidth)}u;\n` : '');
    const layoutKey = `sim-layout/${!!params}`, lay = await this.stage._shared(layoutKey, async () => gpu.device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: 4, buffer: { hasDynamicOffset: true } }, { binding: 8, visibility: 4, buffer: { type: 'read-only-storage' } }, { binding: 1, visibility: 4, buffer: { type: 'storage' } }, ...[2, 3].map((binding) => ({ binding, visibility: 4, buffer: { type: 'read-only-storage' } })), { binding: 4, visibility: 4, buffer: { type: 'read-only-storage', hasDynamicOffset: true } }, { binding: 5, visibility: 4, buffer: { type: 'read-only-storage' } }, { binding: 6, visibility: 4, buffer: { type: 'storage' } }, ...(params ? [{ binding: 7, visibility: 4, buffer: {} }] : [])],
    }));
    const pipe = await this.stage._shared(code, () => gpu.compute(code, 'units', gpu.device.createPipelineLayout({ bindGroupLayouts: [lay] })));
    if (this.disposed || ticket !== this._simTicket) return; // the fields changed again meanwhile: the newer call has the right plan
    gpu.free(this.uSim, this.dataBuffer);
    this.simPipe = pipe;
    this.simPlan = plan;
    this.simStride = align(plan.words * 4) / 4;
    this.simData = new Float32Array(this.simStride * MAX_SUBSTEPS);
    this.uSim = gpu.buffer(this.simData.byteLength, 'uniform', 'simulation');
    const lists = this.fieldList.filter((f) => f._data);
    let total = 0;
    for (const f of lists) {
      f.values._offset = total;
      f.values._count = f._data.length;
      total += Math.max(1, f._data.length);
    }
    this.dataBuffer = gpu.buffer(Math.max(16, total * 4), 'storage', 'data');
    lists.forEach((f) => { f._seen = -1; });
    this._dataTotal = total;
    this.simLayout = lay;
    this.simGroup = null;
  }

  async _makeParts() {
    const M = this.material, { quality } = this.stage;
    this.parts = await Promise.all(M.parts.map(async (part, i) => ({ part, program: await this._program(part, i), lods: part.kind === 'units' ? await this._meshes(part, i, quality) : null })));
  }

  /** Unit meshes are shared between objects that ask for the same shape. */
  async _meshes(part, i, quality) {
    const M = this.material, wants = Object.fromEntries(Object.entries(M.params).filter(([, s]) => s.rebuild).map(([k]) => [k, this.params[k]]));
    return this.stage._shared(`mesh/${M.type}/${i}/${quality}/${JSON.stringify(wants)}`, async () => part.meshes(this.params, { quality, rng }).map((m) => {
      if (m.vertices.length % VERTEX_FLOATS) throw new Error(`living-materials: meshes of "${M.type}" need ${VERTEX_FLOATS} floats per vertex.`);
      return { vertex: this.stage.gpu.buffer(m.vertices, 'vertex', 'unit mesh'), index: this.stage.gpu.buffer(m.indices instanceof Uint32Array ? m.indices : new Uint32Array(m.indices), 'index', 'unit mesh'), count: m.indices.length, source: m };
    }));
  }

  async _makeSurfaceMesh() {
    if (!this.material.parts.some((p) => p.kind === 'surface')) return;
    this.surfaceNow = this._uploadMesh(this.formNow);
    if (this.formNext) this.surfaceNext = this._uploadMesh(this.formNext);
  }

  _uploadMesh({ mesh: m, bind }) {
    const n = m.positions.length / 3, W = 10, a = new Float32Array(n * VERTEX_FLOATS), b = new Float32Array(n * W), bits = new Uint32Array(b.buffer);
    for (let i = 0; i < n; i++) {
      a.set(m.positions.subarray(i * 3, i * 3 + 3), i * 12);
      a.set(m.normals.subarray(i * 3, i * 3 + 3), i * 12 + 3);
      a.set(m.uvs.subarray(i * 2, i * 2 + 2), i * 12 + 6);
      if (m.colors) a.set(m.colors.subarray(i * 4, i * 4 + 4), i * 12 + 8);
      b.set(m.tangents.subarray(i * 3, i * 3 + 3), i * W);
      if (m.joints) for (let c = 0; c < 4; c++) {
        bits[i * W + 3] |= m.joints[i * 4 + c] << (8 * c);
        bits[i * W + 4] = (bits[i * W + 4] | (Math.round(m.weights[i * 4 + c] * 255) << (8 * c))) >>> 0;
      }
      if (bind) for (let c = 0; c < 4; c++) {
        bits[i * W + 5 + c] = bind.units[i * 4 + c];
        bits[i * W + 9] = (bits[i * W + 9] | (bind.weights[i * 4 + c] << (8 * c))) >>> 0;
      }
    }
    const g = this.stage.gpu;
    return { vertex: g.buffer(a, 'vertex', 'surface'), extra: g.buffer(b, 'vertex', 'surface'), index: g.buffer(m.indices, 'index', 'surface'), count: m.indices.length };
  }

  /** The motion for one form. When a body turns into another kind of body, the old one keeps the last motion that its own bones know. */
  _poseFor(form) {
    const { pose } = this, known = form._motions, last = (this._lastPose ||= new WeakMap());
    if (typeof pose !== 'string' || !known) return pose ?? undefined;
    if (known.includes(pose)) last.set(form, pose);
    return last.get(form) ?? (this.nextForm ? undefined : pose); // alone and unknown: the form says so
  }

  _setBones() {
    const g = this.stage.gpu, bones = (f) => (f?.skeleton ? f.skeleton.joints.length : 0);
    this.bonesA = this.form._bones ? this.form._bones(0, this._poseFor(this.form)).length / 16 : bones(this.formNow);
    this.bonesB = this.nextForm?._bones ? this.nextForm._bones(0, this._poseFor(this.nextForm)).length / 16 : 0;
    const total = Math.max(1, this.bonesA + this.bonesB);
    g.free(this.boneRing, this.boneNow);
    this.boneStride = align(total * 64) / 4;
    this.boneData = new Float32Array(this.boneStride * MAX_SUBSTEPS);
    this.boneRing = g.buffer(this.boneData.byteLength, 'storage', 'bones');
    this.boneNow = g.buffer(total * 128, 'storage', 'bones now');
    this.bonePose = new Float32Array(total * 32); // now, then last frame
    for (let i = 0; i < total * 2; i++) this.bonePose.set(m4.identity(), i * 16);
    this._bonesFresh = true;
  }

  /** Bounds of the forms, with the room a twist needs. */
  _reachOfForms() {
    const boxes = [this.formNow, this.formNext].filter(Boolean).map((f) => f.bounds), angle = Math.min(Math.PI / 2, this._roomToTwist * Math.PI), a = this._twistAxis, side = angle ? Math.max(...boxes.map((b) => Math.max(...[0, 1, 2].map((c) => Math.max(-b.min[c], b.max[c]) * Math.sqrt(1 - a[c] * a[c]))))) : 0;
    const reach = [0, 1, 2].map((c) => (angle ? side * Math.sin(angle) * Math.sqrt(1 - a[c] * a[c]) : 0)), most = [0, 1, 2].map((c) => (angle && a[c] < 0.999 ? Math.max(...boxes.map((b) => b.radius + v3.len(b.center))) : Infinity));
    return { min: [0, 1, 2].map((c) => Math.max(-most[c], Math.min(...boxes.map((b) => b.min[c])) - reach[c])), max: [0, 1, 2].map((c) => Math.min(most[c], Math.max(...boxes.map((b) => b.max[c])) + reach[c])), radius: Math.max(...boxes.map((b) => b.radius)) };
  }

  /** Put every unit where it belongs at once, still and at home: for matter that is shown again after a pause. */
  rest() {
    this._reset = true;
    return this;
  }

  /** How far a pose may carry matter beyond the rest pose, per axis. */
  _room() {
    const r = this.volume.room ?? 0.35;
    return this.bonesA ? (Array.isArray(r) ? r : [r, r, r]) : [0, 0, 0];
  }

  _makeVolumes() {
    const { stage } = this, g = stage.gpu;
    stage.baker.free(this.volumeNow);
    stage.baker.free(this.volumeNext);
    this.volumeNow = this.volumeNext = null;
    if (!this.wantsVolume) return;
    const { min, max, radius } = this._reachOfForms();
    const part = this.material.parts.find((p) => p.kind === 'volume' || p.needsVolume), grow = this._room().map((x) => radius * (this.volume.margin ?? part.margin ?? 0.16) + x);
    const lo = min.map((v, c) => v - grow[c]), size = max.map((v, c) => v + grow[c] - lo[c]);
    let res = { low: 48, medium: 60, high: 78, ultra: 96 }[stage.quality];
    const box = size[0] * size[1] * size[2], budget = part.voxels && part.voxels[stage.quality] * (this.bonesA || this.bonesB ? 0.3 : 1) * (this.volume.detail ?? 1); // voxels to spend: flat forms such as words get fine ones
    if (budget) res = Math.min(400, Math.max(res, Math.max(...size) / Math.cbrt(box / budget)));
    this.volumeNow = stage.baker.target(lo, size, res);
    if (this.formNext) this.volumeNext = stage.baker.target(lo, size, res);
    this._bakeA = true;
    this._bakeB = !!this.formNext;
    this.companion?.volumes();
    void g;
  }

  _makeGroup() {
    const { stage } = this, g = stage.gpu, d3 = (t) => (t || stage.empty3).createView();
    this.group = g.bind(stage.layouts.object, [this.uObject, this.uParams, this.units, this.unitsPrev, this.anchorsNow, this.anchorsNext, { buffer: this.visibleList, size: this.slot * 4 }, this.boneNow, d3(this.volumeNow?.texture), d3(this.volumeNext?.texture || this.volumeNow?.texture), d3(this.warp[0]), d3(this.warp[1]), this.extra]);
    this.simGroup = null;
    this.cullGroups = null;
    this.warpGroup = this.warp[0] ? g.bind(this.pWarp, [this.uWarp, this.units, this.warp[0], this.warp[1]]) : null;
  }

  // ---- morphing

  async _prepareMorph(form, stale = () => false) {
    if (this.formNext && this.morphing.progress > 0) this._freeze();
    const next = await build(form, this.capacity, this._carries(), () => !stale()), g = this.stage.gpu;
    if (!next || this.disposed) return; // a newer morph overtook this one before a worker got to it, or the piece itself is gone
    if (next.count < this.capacity) { // a picture with few places: some places get more than one unit
      const a = new Float32Array(this.capacity * ANCHOR_WORDS);
      const words = new Uint32Array(next.anchors.buffer), own = next.count * ANCHOR_WORDS, all = new Uint32Array(a.buffer);
      for (let w = 0; w < all.length; w += own) all.set(words.subarray(0, Math.min(own, all.length - w)), w);
      next.anchors = a;
    }
    const k = next.spacing / this.formNow.spacing; // each form keeps its own unit size
    for (let i = 0; i < this.capacity; i++) next.anchors[i * ANCHOR_WORDS + 3] *= k;
    const paired = await pair(this.formNow.anchors, next.anchors, this.capacity);
    next.anchors = paired.anchors;
    if (next.bind) next.bind.units = next.bind.units.map((place) => paired.unit[place]);
    if (this.disposed || stale()) return;
    if (this.anchorsNext !== this.anchorsNow) g.free(this.anchorsNext);
    this.anchorsNext = g.buffer(next.anchors, 'storage', 'anchors');
    this.formNext = next;
    this.nextForm = form;
    this._setBones();
    if (this.wantsVolume) {
      this.sourceNext?.free();
      this.sourceNext = this.stage.baker.source(next.mesh);
    }
    if (this.isReady) {
      if (this.surfaceNext) g.free(this.surfaceNext.vertex, this.surfaceNext.extra, this.surfaceNext.index);
      if (this.surfaceNow) this.surfaceNext = this._uploadMesh(next);
      this._makeVolumes();
      this._makeGroup();
    }
  }

  /** The next form becomes the form. */
  async _finishMorph() {
    if (!this.formNext || this.disposed) return;
    const g = this.stage.gpu;
    const spacing = this.formNow.spacing, size = this.formNext.spacing / spacing;
    if (this.anchorsNext !== this.anchorsNow) g.free(this.anchorsNow);
    // sizes were stored relative to the old form; make them the new form's own again
    for (let i = 0; i < this.capacity; i++) this.formNext.anchors[i * ANCHOR_WORDS + 3] /= size;
    g.queue.writeBuffer(this.anchorsNext, 0, this.formNext.anchors);
    this.anchorsNow = this.anchorsNext;
    this.formNow = this.formNext;
    this.form = this.nextForm;
    this.formNext = this.nextForm = null;
    this.morphing.progress = 0;
    this._setBones();
    if (this.surfaceNow) {
      g.free(this.surfaceNow.vertex, this.surfaceNow.extra, this.surfaceNow.index);
      [this.surfaceNow, this.surfaceNext] = [this.surfaceNext, null];
    }
    if (this.wantsVolume) {
      this.sourceNow.free();
      [this.sourceNow, this.sourceNext] = [this.sourceNext, null];
    }
    this._makeVolumes();
    this._makeGroup();
  }

  /** A morph interrupted by another one: where every unit is now becomes its home. */
  _freeze() {
    const A = this.formNow, B = this.formNext, a = A.anchors, b = B.anchors, { progress, stagger } = this.morphing, W = ANCHOR_WORDS;
    const rest = (f, X, i, c) => (X[i * W + c] - f.bounds.center[c]) / Math.max(f.bounds.size[c] / 2, 1e-4);
    for (let i = 0; i < this.capacity; i++) {
      const wait = stagger * Math.min(1, Math.max(0, 0.5 + 0.3 * (0.55 * rest(A, a, i, 0) + 0.75 * rest(A, a, i, 1) + 0.35 * rest(A, a, i, 2)) + 0.42 * (rand(i, 9) - 0.5)));
      const x = Math.min(1, Math.max(0, progress * (1 + stagger) - wait)), k = x * x * x * (x * (6 * x - 15) + 10);
      for (let c = 0; c < 11; c++) if (c !== 7) a[i * W + c] += (b[i * W + c] - a[i * W + c]) * k; // colour and space are packed words
    }
    this.stage.gpu.queue.writeBuffer(this.anchorsNow, 0, a);
    this.morphing.progress = 0;
  }

  // ---- stepping: called by the stage

  /** Write everything the GPU needs for substep `k` of this step. */
  writeSubstep(k, time, h) {
    const d = this.simData, base = this.simStride * k, S = this.simPlan.base, at = (key) => base + S.entries.find((e) => e.key === key).offset, P = this.params, M = this.material;
    if (this._gatherAt != null && time >= this._gatherAt) this.gather();
    this._turn = this._twist = null;
    for (const field of this.fieldList) {
      field._now = time;
      field.def.runtime?.(field, this, time, h);
    }
    this.companion?.step(time, h);
    if (this._scrub) this.morphing = { ...this._scrub.field.values };
    const at0 = this._at || (this._at = Object.fromEntries(Object.keys(SIM_FIELDS).map((key) => [key, S.entries.find((e) => e.key === key).offset]))), L = this.worldScale(), m = this.morphing, B = this.formNext || this.formNow, A = this.formNow;
    void at;
    d.set(this.worldMatrix(), base + at0.matrix);
    d.set(this.worldRotation(), base + at0.quat);
    this._writeBounds(d, base + at0.boundsA, A);
    this._writeBounds(d, base + at0.boundsB, B);
    d.set([time, h, this.capacity, L], base + at0.time);
    d.set([this.formNext ? m.progress : 0, m.stagger, m.arc, m.swirl], base + at0.morph);
    d.set([m.glow, this.bonesA, this.bonesA ? 1 : 0, this.bonesB ? 1 : 0], base + at0.morph2);
    d.set([(P.spring ?? 14), (P.damping ?? 0.55), (P.flex ?? 1), this._reset ? 1 : 0], base + at0.motion);
    d.set([this.unitSize(), P.variation ?? 0.2, this._gather ?? 2.4, P.groups ?? 0], base + at0.motion2);
    d.set([M.motion?.bend ?? 15, M.motion?.bendDamping ?? 0.26, M.motion?.drag ?? 1, M.motion?.turn ?? 16], base + at0.material);
    const events = this._reset ? [] : this._events.splice(0, MAX_EVENTS), world = this.worldMatrix();
    d.fill(0, base + at0.events, base + at0.events + MAX_EVENTS * 8);
    events.forEach((e, i) => d.set([...m4.point(world, e.at), e.radius * L, e.strength, e.lift, e.loosen, ++this._burstSerial], base + at0.events + i * 8));
    this._reset = false;
    for (const { field, plan, base: o } of this.simPlan.plans) {
      write(plan, field.schema, field.values, d, base + o);
    }
    if (this.bonesA || this.bonesB) {
      const o = this.boneStride * k, t = time * this.poseSpeed;
      const matrices = (form, n) => {
        if (ArrayBuffer.isView(this.pose)) return this.pose.subarray(0, n * 16);
        return form._bones(t, this._poseFor(form));
      };
      if (this.bonesA) this.boneData.set(matrices(this.form, this.bonesA), o);
      if (this.bonesB) this.boneData.set(matrices(this.nextForm, this.bonesB), o + this.bonesA * 16);
    }
  }

  _writeBounds(d, o, f) {
    const b = f.bounds;
    d.set([...b.center, b.radius, Math.max(b.size[0] / 2, 1e-3), Math.max(b.size[1] / 2, 1e-3), Math.max(b.size[2] / 2, 1e-3), f.thickness || b.radius], o);
  }

  /** Upload the substeps and record the compute work of one step. */
  encodeStep(encoder, substeps, stamp) {
    const g = this.stage.gpu, q = g.queue, moves = this.fieldList.length > 0 || this._loosened;
    if (!this.simPipe) return;
    this._writeData();
    this._writeParams();
    q.writeBuffer(this.uSim, 0, this.simData, 0, this.simStride * substeps);
    if (this.bonesA || this.bonesB) {
      const n = (this.bonesA + this.bonesB) * 16, last = this.boneStride * (substeps - 1), now = this.boneData.subarray(last, last + n);
      q.writeBuffer(this.boneRing, 0, this.boneData, 0, this.boneStride * substeps);
      this.bonePose.copyWithin(n, 0, n);
      this.bonePose.set(now, 0);
      if (this._bonesFresh) this.bonePose.set(now, n);
      this._bonesFresh = false;
      q.writeBuffer(this.boneNow, 0, this.bonePose);
    }
    if (!this.simGroup) this.simGroup = g.bind(this.simLayout, [{ buffer: this.uSim, size: this.simPlan.words * 4 }, this.units, this.anchorsNow, this.anchorsNext, { buffer: this.boneRing, size: Math.max(64, (this.bonesA + this.bonesB) * 64) }, this.dataBuffer, this.extra, this.material.update ? this.uParams : null, this.unitsPrev]);
    encoder.copyBufferToBuffer(this.units, 0, this.unitsPrev, 0, this.capacity * UNIT_BYTES);
    const pass = encoder.beginComputePass({ label: 'step', ...(stamp ? { timestampWrites: stamp } : {}) });
    pass.setPipeline(this.simPipe);
    for (let k = 0; k < substeps; k++) {
      pass.setBindGroup(0, this.simGroup, [this.simStride * 4 * k, this.boneStride * 4 * k]);
      pass.dispatchWorkgroups(Math.ceil(this.capacity / 64));
    }
    this.isMoved = moves && this.material.parts.some((p) => p.kind !== 'units');
    if (this.isMoved && this.warpGroup) {
      const M = this.worldMatrix(), box = this._warpBox(), d = new Float32Array(28);
      d.set(m4.invert(M), 0);
      d.set([...box.lo, Math.min(WARP_UNITS, this.capacity)], 16);
      d.set([...box.size, Math.max(this.formNow.spacing * Math.sqrt(this.capacity / Math.min(WARP_UNITS, this.capacity)) * 1.5, Math.max(...box.size) / WARP_RES * 1.1)], 20);
      d[24] = this.companion || this.material.leaves ? 1 : 0; // units that fly off do not pull the surface after them
      q.writeBuffer(this.uWarp, 0, d);
      pass.setPipeline(this.pWarp);
      pass.setBindGroup(0, this.warpGroup);
      pass.dispatchWorkgroups(8, 8, 8);
    }
    this._bake(pass, true);
    pass.end();
  }

  /** Distance volumes that are new, or that follow moving bones. */
  _bake(pass, moved) {
    if (!this.volumeNow) return;
    const a = this._bakeA || (moved && this.bonesA), b = this.volumeNext && (this._bakeB || (moved && this.bonesB));
    if (a) this.stage.baker.bake(pass, this.sourceNow, this.volumeNow, this.bonesA ? this.boneNow : null, 0);
    if (b) this.stage.baker.bake(pass, this.sourceNext, this.volumeNext, this.bonesB ? this.boneNow : null, this.bonesA);
    if (this.companion && (a || b)) this.companion.stale = true;
    this._bakeA = this._bakeB = false;
  }

  /** Things that changed since the last step (a morph just prepared, an edit while the clock stands still) must be there before a picture is drawn. */
  catchUp(encoder) {
    if (!this.uSim) return;
    if (this._bonesFresh && (this.bonesA || this.bonesB)) {
      const t = this.stage.time * this.poseSpeed, of = (form, n) => (ArrayBuffer.isView(this.pose) ? this.pose.subarray(0, n * 16) : form._bones(t, this._poseFor(form)));
      if (this.bonesA) this.bonePose.set(of(this.form, this.bonesA), 0);
      if (this.bonesB) this.bonePose.set(of(this.nextForm, this.bonesB), this.bonesA * 16);
      this.bonePose.copyWithin((this.bonesA + this.bonesB) * 16, 0, (this.bonesA + this.bonesB) * 16);
      this.stage.gpu.queue.writeBuffer(this.boneNow, 0, this.bonePose);
      this._bonesFresh = false;
    }
    if (!this._bakeA && !this._bakeB) return;
    const pass = encoder.beginComputePass({ label: 'catch up' });
    this._bake(pass, false);
    pass.end();
  }

  _warpBox() {
    const { min, max, radius } = this._reachOfForms(), pad = this._room().map((x) => radius * 0.2 + x), lo = min.map((x, c) => x - pad[c]);
    return { lo, size: v3.sub(max.map((x, c) => x + pad[c]), lo) };
  }

  _writeData() {
    const g = this.stage.gpu;
    let total = 0;
    const lists = this.fieldList.filter((f) => f._data);
    for (const f of lists) total += Math.max(1, f._data.length);
    if (total !== this._dataTotal) {
      g.free(this.dataBuffer);
      this.dataBuffer = g.buffer(Math.max(16, total * 4), 'storage', 'data');
      this._dataTotal = total;
      this.simGroup = null;
      lists.forEach((f) => { f._seen = -1; });
    }
    let at = 0;
    for (const f of lists) {
      f.values._offset = at;
      f.values._count = f._data.length;
      if (f._seen !== f._version && f._data.length) g.queue.writeBuffer(this.dataBuffer, at * 4, f._data);
      f._seen = f._version;
      at += Math.max(1, f._data.length);
    }
  }

  // ---- drawing: called by the stage

  writeObject(alpha) {
    const d = this.objectData, q = this.stage.gpu.queue, now = this.worldMatrix(), set = (key, v, i = 0) => d.set(v, OBJECT_PLAN.entries.find((e) => e.key === key).offset + i * 4);
    let M = now;
    if (alpha < 1) M = this.matrixBefore.map((x, i) => x + (now[i] - x) * alpha);
    set('matrix', M);
    set('prevMatrix', this.matrixBefore);
    set('inverse', m4.invert(M));
    this._writeBounds(d, OBJECT_PLAN.entries.find((e) => e.key === 'boundsA').offset, this.formNow);
    this._writeBounds(d, OBJECT_PLAN.entries.find((e) => e.key === 'boundsB').offset, this.formNext || this.formNow);
    if (this.volumeNow) {
      set('volumeMin', [...this.volumeNow.lo, this.volumeNow.voxel]);
      set('volumeSize', [...this.volumeNow.size, 1]);
      const march = this.companion?.box() || this.volumeNow;
      set('marchMin', [...march.lo, 0]);
      set('marchSize', [...march.size, 0]);
    }
    const box = this._warpBox(), n = this.bonesA + this.bonesB;
    set('warpMin', [...box.lo, this.isMoved ? 1 : 0]);
    const twist = this._twist || [0, 1, 0, 0, 0, 1, 0, 0], last = this._twistDrawn || twist;
    set('twist', [...twist, last[3], last[7], 0, 0]);
    this._twistDrawn = twist;
    set('warpSize', [...box.size, 0]);
    set('info', [this.number, this.capacity, this.stage.time, alpha]);
    set('info2', [this.worldScale(), this.unitSize(), this.formNext ? smoothstep(0, 1, this.morphing.progress) : 0, this.stage.lastStep]);
    set('bones', [this.bonesA, this.bonesA ? 1 : 0, this.bonesB ? 1 : 0, n]);
    set('tint', [...lerpValue('color', this.tint, this.tint, 0), 1]);
    q.writeBuffer(this.uObject, 0, d);
    this._writeParams();
  }

  /** Material parameters, when they have changed. A material's own update() needs them before the first picture. */
  _writeParams() {
    if (!this._paramsDirty) return;
    this.paramData.fill(0);
    write(this.plan, this.material.params, this.params, this.paramData);
    this.stage.gpu.queue.writeBuffer(this.uParams, 0, this.paramData);
    this._paramsDirty = false;
    if (this._meshDirty) {
      this._meshDirty = false;
      this.stage._track(this._makeParts());
    }
  }

  /**
   * Decide what is drawn. `round`: 'all' everything in view, 'again' what the last picture showed, 'test' what is not hidden, 'fresh' what
   * passed the test but was not drawn yet, 'shadow' everything the key light sees. `far` is the pyramid of farthest depths for 'test'.
   */
  encodeCull(pass, round, viewProj, { pixels = 1, near = 0, far, size = [1, 1], late = 0 } = {}) {
    if (!this.parts?.some((p) => p.lods)) return;
    const slot = { shadow: 0, again: 1, all: 2, test: 2, fresh: 3 }[round], view = round === 'shadow';
    if (!this.cullGroups || this._far !== far) {
      this._far = far;
      this.cullGroups = this.uCull.map((u) => this.stage.gpu.bind(this.pCull.layout, [u, this.units, this.visibleList, this.args, this.cullWork, this.seen, far.createView()]));
    }
    const part = this.parts.find((p) => p.lods).part, d = new Float32Array(36), levels = this.parts.find((p) => p.lods).lods.length;
    d.set(viewProj, 0);
    d.set([Math.floor(this.capacity * this.share()), this.slot, { shadow: SHADOW_LIST, again: AGAIN, all: MAIN, test: MAIN, fresh: FRESH }[round], view ? 1 : Math.min(3, levels)], 20);
    const lod = (typeof part.lodPixels === 'function' ? part.lodPixels(this.params) : part.lodPixels) || [70, 16];
    d.set([lod[0], lod[1] ?? 0, 0, { again: 1, test: 2, fresh: 3 }[round] || 0], 24);
    const groups = Math.ceil(this.capacity / 64);
    d.set([groups, reachOf(part, this.params), pixels, late], 28);
    d.set([...size, near, far.mipLevelCount], 32);
    this.stage.gpu.queue.writeBuffer(this.uCull[slot], 0, d);
    pass.setBindGroup(0, this.cullGroups[slot]);
    this.pCull.steps.forEach((pipeline, i) => {
      pass.setPipeline(pipeline);
      pass.dispatchWorkgroups(i === 1 ? 1 : groups);
    });
  }

  resetArgs() {
    const units = this.parts?.find((p) => p.lods);
    if (!units) return;
    const a = new Uint32Array(5 * LISTS);
    for (let l = 0; l < LISTS; l++) a[l * 5] = units.lods[Math.min(units.lods.length - 1, l === SHADOW_LIST ? units.part.shadowLod ?? 1 : l > SHADOW_LIST ? (l - AGAIN) % 3 : l)].count;
    this.stage.gpu.queue.writeBuffer(this.args, 0, a);
  }

  /** Issue the draws of one pass: 'pre', 'main', 'shadow' or 'pick'. `late` selects parts that read the scene behind them; `round` 'again' or 'fresh' one half of the depth pass. */
  draw(pass, kind, late = null, round = null) {
    if (!this.visible || !this.isReady) return;
    for (const { part, program, lods } of this.parts) {
      const pipe = program[kind], isLate = !!part.blend || part.pass === 'refractive' || part.kind === 'volume';
      if (!pipe || (round === 'fresh' && part.kind !== 'units') || (late !== null && late !== isLate) || (part.when && !part.when(this.params, this))) continue;
      if (kind === 'shadow' && (this.castShadow === false || (this.castShadow === null && part.kind === 'surface' && this.formNow.mesh.open && this.formNow.bounds.size[1] < 1e-3))) continue;
      pass.setPipeline(pipe);
      if (this.resources) pass.setBindGroup(2, this.resources.group);
      if (part.kind === 'units') {
        const first = kind === 'shadow' ? SHADOW_LIST : round === 'again' ? AGAIN : round === 'fresh' ? FRESH : MAIN;
        for (let k = 0; k < (kind === 'shadow' ? 1 : Math.min(3, lods.length)); k++) {
          const l = first + k, m = lods[kind === 'shadow' ? Math.min(lods.length - 1, part.shadowLod ?? 1) : k];
          pass.setBindGroup(1, this.group, [l * this.slot * 4]);
          pass.setVertexBuffer(0, m.vertex);
          pass.setIndexBuffer(m.index, 'uint32');
          pass.drawIndexedIndirect(this.args, l * 20);
        }
      } else if (part.kind === 'surface') {
        pass.setBindGroup(1, this.group, [0]);
        [this.surfaceNow, this.morphing.progress > 0 ? this.surfaceNext : null].forEach((m, i) => {
          if (!m?.count) return; // points have units but no skin
          pass.setVertexBuffer(0, m.vertex);
          pass.setVertexBuffer(1, m.extra);
          pass.setIndexBuffer(m.index, 'uint32');
          pass.drawIndexed(m.count, 1, 0, 0, i);
        });
      } else {
        pass.setBindGroup(1, this.group, [0]);
        pass.draw(36);
      }
    }
  }

  /** Are there units that are drawn before everything that reads the scene? Only those can hide others in time. */
  hasOpaqueUnits() {
    return this.parts?.some(({ part, lods }) => lods && !part.blend && part.pass !== 'refractive');
  }

  /** Does any part read the opaque scene, or draw after it? */
  hasLate() {
    return this.parts?.some(({ part }) => part.blend || part.pass === 'refractive' || part.kind === 'volume');
  }

  _free() {
    const g = this.stage.gpu, s = [this.surfaceNow, this.surfaceNext].filter(Boolean).flatMap((m) => [m.vertex, m.extra, m.index]);
    this.isReady = false;
    this.companion?.dispose();
    this.stage.baker?.free(this.volumeNow);
    this.stage.baker?.free(this.volumeNext);
    this.sourceNow?.free();
    this.sourceNext?.free();
    g.free(this.anchorsNow, this.anchorsNext, this.units, this.unitsPrev, this.extra, this.uObject, this.uParams, this.visibleList, this.args, this.cullWork, this.seen, this.uCull, this.warp, this.uWarp, this.uSim, this.dataBuffer, this.boneRing, this.boneNow, s, this.ownBuffers || []);
  }

  /** After a lost device: everything again, from what the page still knows. */
  _rebuild() {
    this.isReady = false;
    this.surfaceNow = this.surfaceNext = this.volumeNow = this.volumeNext = this.sourceNow = this.sourceNext = this.uSim = this.dataBuffer = this.boneRing = this.boneNow = this.resources = null;
    this._given = clone(this.params);
    this._scrub = null;
    this.ready = this.stage._track(this._build());
    return this.ready;
  }

  // ---- values for tweens

  _type(path) {
    const [head, second, third] = path.split('.');
    if (head === 'fields') return this.fields[second]?.schema[third]?.type === 'palette' && path.split('.')[3] ? 'color' : this.fields[second]?.schema[third]?.type || 'number';
    if (head === 'position' || head === 'rotation') return second === undefined ? 'vec3' : 'number';
    if (head === 'scale') return Array.isArray(this.scale) && second === undefined ? 'vec3' : 'number';
    if (head === 'tint') return 'color';
    if (head === 'morphing' || head === 'loose') return 'number';
    const key = head === 'params' ? second : head, t = this.material?.params[key]?.type;
    if (!t) check(this.material?.params || {}, key, 0, this.materialType);
    return t === 'palette' && (head === 'params' ? third : second) !== undefined ? 'color' : t;
  }
}

export { ease };
