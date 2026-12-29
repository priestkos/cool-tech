// What a liquid object keeps besides its units: the textures that hold its shape, the compute passes that rebuild them
// every frame, the thread a finger pulls, and the ground it mirrors. The engine calls volumes, step, box, encode and dispose.
import { color, m4, v3 } from '../core/math.js';
import { ANCHOR_WORDS } from '../forms/anchors.js';
import { partCode } from '../core/program.js';
import { BLUR, COMPUTE, DEPTH, DROPS, INFO_FIELDS, NEAR } from './liquid.wgsl.js';

const at = Object.fromEntries(INFO_FIELDS.map((k, i) => [k, i * 4])), STEPS = { low: 0, medium: 8, high: 12, ultra: 18 };
const mean = (a, b, k) => a + (b - a) * k;

/** How thick a form is, as the radius of the ball that is as thick: three times its volume over its surface. */
function thickness(form) {
  const { positions: p, indices: q, open } = form.mesh;
  let volume = 0, area = 0;
  for (let i = 0; i < q.length; i += 3) {
    const [a, b, c] = [q[i] * 3, q[i + 1] * 3, q[i + 2] * 3], n = v3.cross([p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]);
    volume += (n[0] * p[a] + n[1] * p[a + 1] + n[2] * p[a + 2]) / 6;
    area += v3.len(n) / 2;
  }
  const R = form.bounds.radius, t = (3 * Math.abs(volume)) / Math.max(area, 1e-9);
  return open ? R * 0.08 : Math.min(R, Math.max(R * 0.04, t));
}

/** Layouts and pipelines, once per stage. */
async function programs(stage, material, plan) {
  const { gpu, layouts } = stage, d = gpu.device, C = GPUShaderStage.COMPUTE, all = C | GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const tex = (binding, sampleType = 'float', visibility = C) => ({ binding, visibility, texture: { sampleType, viewDimension: '3d' } }), store = (binding, format) => ({ binding, visibility: C, storageTexture: { access: 'write-only', format, viewDimension: '3d' } });
  const own = d.createBindGroupLayout({ label: 'liquid', entries: [{ binding: 0, visibility: all, buffer: {} }, tex(1, 'float', all), tex(2, 'uint', all), { binding: 3, visibility: all, buffer: { type: 'read-only-storage' } }] });
  const info = d.createBindGroupLayout({ label: 'liquid info', entries: [{ binding: 0, visibility: C, buffer: {} }, { binding: 3, visibility: C, buffer: { type: 'read-only-storage' } }] }); // the shape is being written, so it cannot be bound here
  const first = d.createBindGroupLayout({ label: 'liquid info only', entries: [{ binding: 0, visibility: C, buffer: {} }] }), drops = d.createBindGroupLayout({ label: 'liquid drops', entries: [{ binding: 6, visibility: C, buffer: { type: 'storage' } }] });
  const near = d.createBindGroupLayout({ label: 'liquid nearest', entries: [store(0, 'rgba32uint')] });
  const shape = d.createBindGroupLayout({ label: 'liquid shape', entries: [tex(1), tex(2), store(3, 'rgba16float'), { binding: 4, visibility: C, buffer: { type: 'read-only-storage' } }, tex(5, 'uint'), { binding: 7, visibility: C, buffer: { type: 'storage' } }] });
  const scale = d.createBindGroupLayout({ label: 'liquid scale', entries: [tex(1), tex(2), { binding: 4, visibility: C, buffer: { type: 'read-only-storage' } }, { binding: 7, visibility: C, buffer: { type: 'storage' } }] });
  const part = material.parts.find((p) => p.kind === 'volume'), code = partCode(material, part, plan, { samples: 1 }) + COMPUTE;
  const pipe = (entry, last, from = info) => gpu.compute(code, `liquid/${entry}`, d.createPipelineLayout({ bindGroupLayouts: [layouts.frame, layouts.object, from, last] }), entry);
  const [prepare, blur, depth, findDrops, findSpikes, compose, weigh, level] = await Promise.all([pipe('lq_prepare', drops, first), gpu.compute(BLUR, 'liquid/blur'), gpu.compute(DEPTH, 'liquid/depth'), pipe('lq_findDrops', near), pipe('lq_findSpikes', near), pipe('lq_compose', shape), pipe('lq_weigh', scale), pipe('lq_level', scale)]);
  return { own, info, first, drops, near, shape, scale, prepare, blur, depth, findDrops, findSpikes, compose, weigh, level };
}

export class LiquidBody {
  static async make(object) {
    const { stage, material, plan } = object, body = new LiquidBody(object);
    body.programs = await stage._shared('liquid/programs', () => programs(stage, material, plan));
    body.resources.layout = body.programs.own;
    return body;
  }

  constructor(object) {
    const g = object.stage.gpu;
    this.object = object;
    this.gpu = g;
    this.resources = { layout: null, group: null };
    this.data = new Float32Array(INFO_FIELDS.length * 4);
    this.info = g.buffer(this.data.byteLength, 'uniform', 'liquid');
    this.depth = g.buffer(16, 'storage read', 'liquid depth');
    this.scale = g.buffer(264 * 4, 'storage', 'liquid scale');
    this.near = g.texture('rgba32uint', [NEAR, NEAR, NEAR], { usage: 'bind store', dimension: '3d', label: 'nearest drops' });
    this.spikes = g.texture('rgba32uint', [NEAR, NEAR, NEAR], { usage: 'bind store', dimension: '3d', label: 'nearest spikes' });
    this.drops = g.buffer((DROPS.satellites + DROPS.spray + DROPS.drips) * 48, 'storage', 'drops');
    this.stale = true;
    this.time = 0;
    this.loose = 0; // seconds for which thrown matter still has to be looked at
    this.hand = { root: null, tip: null, vel: [0, 0, 0], on: 0 };
  }

  /** The object has new distance volumes: make ours to match. */
  volumes() {
    const { object: o, gpu: g } = this, now = o.volumeNow, P = this.programs;
    for (const f of [o.formNow, o.formNext]) if (f) f.thickness ||= thickness(f);
    g.free(this.forms, this.shape);
    const make = (label) => g.texture('rgba16float', now.dims, { usage: 'bind store', dimension: '3d', label });
    this.forms = [make('form'), ...(o.volumeNext ? [make('next form')] : [])];
    this.shape = make('liquid shape');
    this.resources.group = g.bind(P.own, [this.info, this.shape, this.near, this.drops]);
    this.infoGroup = g.bind(P.info, [this.info, null, null, this.drops]);
    this.firstGroup = g.bind(P.first, [this.info]);
    this.dropGroup = g.device.createBindGroup({ layout: P.drops, entries: [{ binding: 6, resource: { buffer: this.drops } }] });
    this.nearGroup = g.bind(P.near, [this.near]);
    this.spikeGroup = g.bind(P.near, [this.spikes]);
    this.shapeGroup = g.device.createBindGroup({ layout: P.shape, entries: [[1, this.forms[0].createView()], [2, (this.forms[1] || this.forms[0]).createView()], [3, this.shape.createView()], [4, { buffer: this.depth }], [5, this.spikes.createView()], [7, { buffer: this.scale }]].map(([binding, resource]) => ({ binding, resource })) });
    this.scaleGroup = g.device.createBindGroup({ layout: P.scale, entries: [[1, this.forms[0].createView()], [2, (this.forms[1] || this.forms[0]).createView()], [4, { buffer: this.depth }], [7, { buffer: this.scale }]].map(([binding, resource]) => ({ binding, resource })) });
    this.stale = true;
  }

  /** Radius of the form now, object units. */
  radius() {
    const { formNow: a, formNext: b, morphing } = this.object;
    return b ? mean(a.bounds.radius, b.bounds.radius, morphing.progress) : a.bounds.radius;
  }

  /** Rays are marched in the volume's box, or in a larger one while drops fly. */
  box() {
    const v = this.object.volumeNow, busy = this.busy();
    if (!busy) return v;
    const R = this.radius(), swarm = this.object.fieldList.find((f) => f.type === 'gather' && f.values.progress > 0)?.values, c = this.object.formNow.bounds;
    const far = swarm ? Math.max(0, swarm.radius * 1.15 + v3.len(v3.sub(swarm.at, c.center)) - Math.min(...c.size) / 2) : 0, grow = Math.max(R * (this.loose > 0 ? 0.45 : 0.28), far);
    return { lo: v.lo.map((x) => x - grow), size: v.size.map((x) => x + grow * 2) };
  }

  busy() {
    const P = this.object.params;
    return P.satellites > 0 || P.drips > 0 || this.loose > 0;
  }

  /** Once per substep: is matter adrift, and what does the hand pull? */
  step(time, h) {
    const o = this.object;
    this.time = time;
    const letsGo = o.fieldList.some((f) => (f.type === 'disperse' || f.type === 'gather') && f.values.progress > 0) || (o._loosened && !o._gather);
    this.loose = letsGo ? 6 : Math.max(0, this.loose - h);
    this.pull(o.fieldList.find((f) => f.type === 'touch'), h);
  }

  /** A finger that slides off the surface draws a thread; it thins, snaps, and springs home. */
  pull(touch, h) {
    const H = this.hand, T = touch?._touch, o = this.object, R = this.radius(), stick = o.params.sticky;
    if (!T || !T.at || stick <= 0) {
      H.on = 0;
      H.root = null;
      return;
    }
    const M = m4.invert(o.worldMatrix()), p = m4.point(M, T.at), A = o.formNow.anchors, n = Math.min(900, o.capacity);
    let best = 1e9, k = 0;
    for (let i = 0; i < n; i++) {
      const a = i * ANCHOR_WORDS, d = (A[a] - p[0]) ** 2 + (A[a + 1] - p[1]) ** 2 + (A[a + 2] - p[2]) ** 2;
      if (d < best) {
        best = d;
        k = a;
      }
    }
    best = Math.sqrt(best);
    const home = [A[k] - A[k + 4] * 0.05 * R, A[k + 1] - A[k + 5] * 0.05 * R, A[k + 2] - A[k + 6] * 0.05 * R], away = best > R * 0.15, held = T.on > 0.25;
    if (held && !away) { // on the surface: this is where a thread would start
      H.root = H.root && !H.snapped ? v3.mix(H.root, home, 1 - Math.exp(-h * 14)) : home;
      H.snapped = false;
    }
    if (!H.root) return;
    if (!H.tip) H.tip = [...H.root];
    const length = v3.len(v3.sub(H.tip, H.root)), most = R * 0.75 * stick;
    if (length > most) H.snapped = true;
    const goal = held && away && !H.snapped ? p : H.root, w = goal === p ? 24 : 13, z = goal === p ? 1 : 0.35;
    H.vel = v3.add(H.vel, v3.sub(v3.mul(v3.sub(goal, H.tip), w * w), v3.mul(H.vel, 2 * z * w)), h);
    H.tip = v3.add(H.tip, H.vel, h);
    H.on = length > R * 0.03 ? 1 : 0;
    H.width = R * 0.085 * Math.min(1, Math.max(0.12, 1 - 0.85 * length / most)) * Math.min(1, length / (R * 0.12));
  }

  /** The nearest level ground under the object, for reflections and light through it. */
  ground() {
    let best = null;
    const y0 = this.object.position[1];
    for (const o of this.object.stage.objects) {
      if (o === this.object || !o.visible || !o.isReady || o.form?.type !== 'plane' || (o.form.spec.facing && o.form.spec.facing !== 'up') || o.position[1] > y0) continue;
      if (!best || o.position[1] > best.position[1]) best = o;
    }
    return best;
  }

  writeInfo() {
    const { object: o, data: d } = this, stage = o.stage, P = o.params, R = this.radius(), M = o.worldMatrix(), k = o.worldScale(), set = (key, v) => d.set(v, at[key]);
    const morph = o.formNext ? o.morphing.progress : 0, a = o.formNow.bounds.center, c = o.formNext ? v3.mix(a, o.formNext.bounds.center, morph) : a, centre = m4.point(M, c), floor = this.ground();
    const drops = !this.busy() ? 0 : P.drips > 0 ? DROPS.satellites + DROPS.spray + DROPS.drips : this.loose > 0 ? DROPS.satellites + DROPS.spray : Math.ceil(P.satellites);
    set('info', [this.time, R, drops, STEPS[stage.quality]]);
    if (floor) {
      const F = floor.params, L = stage._light, own = F.color ? color(F.color) : [0.5, 0.5, 0.5], flat = L.kind ? L.top.map((x, i) => (x + L.bottom[i]) / 2) : L.horizon, copy = F.backdrop ?? 0;
      set('floor', [floor.position[1], 1, F.fade > 0 ? F.fade : 60, F.roughness ?? 0.5]);
      set('floorColor', [...own.map((x, i) => mean(x, flat[i], copy)), copy]);
      set('floorAt', [...floor.position, 0]);
    } else set('floor', [0, 0, 1, 1]);
    const H = this.hand, on = H.on && H.tip ? 1 : 0;
    set('tip', on ? [...H.tip, H.width] : [0, 0, 0, 0]);
    set('root', on ? [...H.root, 1] : [0, 0, 0, 0]);
    const count = Math.min(o.capacity, Math.round(P.spikeCount)), gap = o.formNow.spacing * Math.sqrt(o.capacity / count), high = P.spikes * Math.min(gap * 2.0, R * 0.24, this.object.formNow.thickness * 0.55);
    set('spike', [high, count, gap, 1 / Math.hypot(1, high * 2.1 / gap)]);
    set('more', [mean(o.formNow.thickness, (o.formNext || o.formNow).thickness, morph), 0, 0, 0]);
    set('centre', [...centre, R * k]);
    this.gpu.queue.writeBuffer(this.info, 0, d);
  }

  /** Rebuild the shape for this picture. */
  encode(encoder, frameGroup) {
    if (!this.shape || !this.object.volumeNow) return;
    const { object: o, programs: P } = this, params = o.params;
    this.writeInfo();
    const wide = this.width();
    if (this.stale || wide !== this._wide) this.soften(encoder, wide);
    const between = this.forms[1] && o.morphing.progress > 0;
    if (between) encoder.clearBuffer(this.scale);
    const pass = encoder.beginComputePass({ label: 'liquid' });
    pass.setBindGroup(0, frameGroup);
    pass.setBindGroup(1, o.group, [0]);
    if (this.busy()) {
      pass.setPipeline(P.prepare);
      pass.setBindGroup(2, this.firstGroup);
      pass.setBindGroup(3, this.dropGroup);
      pass.dispatchWorkgroups(Math.ceil((DROPS.satellites + DROPS.spray + DROPS.drips) / 64));
    }
    pass.setBindGroup(2, this.infoGroup);
    const run = (pipeline, group, dims) => {
      pass.setPipeline(pipeline);
      pass.setBindGroup(3, group);
      pass.dispatchWorkgroups(...dims.map((n) => Math.ceil(n / 4)));
    };
    if (this.busy()) run(P.findDrops, this.nearGroup, [NEAR, NEAR, NEAR]);
    if (params.spikes > 0) run(P.findSpikes, this.spikeGroup, [NEAR, NEAR, NEAR]);
    if (between) {
      run(P.weigh, this.scaleGroup, o.volumeNow.dims.map((n) => n / 2));
      run(P.level, this.scaleGroup, [1, 1, 1]);
    }
    run(P.compose, this.shapeGroup, o.volumeNow.dims);
    pass.end();
  }

  /** Width of the softening in voxels: at least enough to hide the triangles of the form. */
  width() {
    const o = this.object, m = o.formNow.mesh, spacing = o.formNow.spacing, area = spacing * spacing * o.capacity, edge = Math.sqrt((area / (m.indices.length / 3)) * 2.3);
    return Math.max(1, (o.formNow.thickness * 0.055) / o.volumeNow.voxel, (edge * 0.62) / o.volumeNow.voxel, (o.params.melt * 0.10 * this.object.formNow.bounds.radius) / o.volumeNow.voxel);
  }

  /** Surface tension: the distance volumes are blurred once, which rounds edges and hides facets. */
  soften(encoder, wide) {
    const { gpu: g, object: o, programs: P } = this, dims = o.volumeNow.dims, temp = g.texture('rgba16float', dims, { usage: 'bind store', dimension: '3d', label: 'soften' }), used = [temp], sheet = [o.formNow, o.formNext].map((f) => (f?.mesh.open ? Math.max(0, f.bounds.radius * 0.045 - o.volumeNow.voxel * 0.6) : 0));
    g.queue.writeBuffer(this.depth, 0, new Uint32Array(4));
    const pass = encoder.beginComputePass({ label: 'soften' }), groups = dims.map((n) => Math.ceil(n / 4));
    [o.volumeNow, o.volumeNext].forEach((v, i) => {
      if (!v || !this.forms[i]) return;
      const f = i ? o.formNext : o.formNow, voxel = o.volumeNow.voxel, most = voxel * 0.2 + Math.min(o.params.melt * 0.03 * f.bounds.radius, f.thickness * 0.08);
      [[v.texture, temp], [temp, this.shape], [this.shape, this.forms[i]]].forEach(([from, to], axis) => {
        const u = g.buffer(new Float32Array([axis, wide, axis === 2 ? sheet[i] : 0, axis === 2 ? most : 0]), 'uniform');
        used.push(u);
        pass.setPipeline(P.blur);
        pass.setBindGroup(0, g.bind(P.blur, [from, to, u, v.texture]));
        pass.dispatchWorkgroups(...groups);
      });
      const which = g.buffer(new Float32Array([i, 0, 0, 0]), 'uniform');
      used.push(which);
      pass.setPipeline(P.depth);
      pass.setBindGroup(0, g.bind(P.depth, [this.forms[i], this.depth, which]));
      pass.dispatchWorkgroups(...groups);
    });
    pass.end();
    g.queue.onSubmittedWorkDone().then(() => setTimeout(() => g.free(used), 50), () => {});
    this.stale = false;
    this._wide = wide;
  }

  /** The liquid as triangles with colours, for export. */
  async polygonise(options) {
    const { liquidMesh } = await import('../export/surface.js');
    return liquidMesh(this.object, options);
  }

  dispose() {
    this.gpu.free(this.info, this.scale, this.drops, this.depth, this.near, this.spikes, this.shape, this.forms || []);
  }
}
