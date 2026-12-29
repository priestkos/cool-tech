// The device and everything made on it. All buffers and textures go through here, so that dispose() can free every one.

export class NoWebGPU extends Error {
  constructor(message) {
    super(message);
    this.name = 'NoWebGPU';
  }
}

const HELP = 'Living Materials needs WebGPU. It works in current Chrome, Edge, Safari 26 and Firefox on Windows; check that hardware acceleration is on.';

/** Ask for a device. Throws NoWebGPU with a sentence a visitor can act on. */
export async function openDevice(shared) {
  if (shared) return { device: shared, own: false, info: shared.adapterInfo || {} };
  if (typeof navigator === 'undefined' || !navigator.gpu) throw new NoWebGPU(HELP);
  const adapter = await navigator.gpu.requestAdapter(/Win/.test(navigator.platform || '') ? {} : { powerPreference: 'high-performance' }).catch(() => null);
  if (!adapter) throw new NoWebGPU(HELP);
  const L = adapter.limits, want = {
    maxStorageBuffersPerShaderStage: Math.min(L.maxStorageBuffersPerShaderStage, 10), maxStorageBufferBindingSize: Math.min(L.maxStorageBufferBindingSize, 512 << 20),
    maxBufferSize: Math.min(L.maxBufferSize, 512 << 20), maxColorAttachmentBytesPerSample: Math.min(L.maxColorAttachmentBytesPerSample ?? 32, 64),
  };
  const device = await adapter.requestDevice({ requiredFeatures: ['timestamp-query'].filter((f) => adapter.features.has(f)), requiredLimits: want });
  return { device, own: true, info: adapter.info || {} };
}

const flag = (bits, word) => {
  if (!bits[word]) throw new Error(`living-materials: unknown usage "${word}". Any of ${Object.keys(bits).join(', ')}.`);
  return bits[word];
};

export class GPU {
  constructor(device, info) {
    this.device = device;
    this.queue = device.queue;
    this.info = info;
    this.canTime = device.features.has('timestamp-query');
    this.alive = new Set();
    this.modules = new Map();
    this.linear = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
    this.nearest = device.createSampler({});
    this.repeat = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' });
    this.compare = device.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' });
    this.compareShadow = device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' });
  }

  /** usage: any of 'uniform storage vertex index indirect read' */
  buffer(data, usage, label = '') {
    const U = GPUBufferUsage, bits = { uniform: U.UNIFORM, storage: U.STORAGE, vertex: U.VERTEX, index: U.INDEX, indirect: U.INDIRECT, read: U.COPY_SRC };
    const size = typeof data === 'number' ? data : data.byteLength;
    const b = this.device.createBuffer({ label, size: Math.max(16, Math.ceil(size / 4) * 4), usage: usage.split(' ').reduce((s, u) => s | flag(bits, u), U.COPY_DST) });
    if (typeof data !== 'number') this.queue.writeBuffer(b, 0, data.buffer ?? data, data.byteOffset ?? 0, data.byteLength);
    this.alive.add(b);
    return b;
  }

  /** usage: any of 'bind render store write read' */
  texture(format, size, { usage = 'bind render', mips = 1, samples = 1, dimension = '2d', label = '' } = {}) {
    const U = GPUTextureUsage, bits = { bind: U.TEXTURE_BINDING, render: U.RENDER_ATTACHMENT, store: U.STORAGE_BINDING, write: U.COPY_DST, read: U.COPY_SRC };
    const t = this.device.createTexture({ label, format, size, mipLevelCount: mips, sampleCount: samples, dimension, usage: usage.split(' ').reduce((s, u) => s | flag(bits, u), 0) });
    this.alive.add(t);
    return t;
  }

  free(...things) {
    for (const t of things.flat()) if (t && this.alive.delete(t)) t.destroy();
  }

  /** Compile once per source. Errors carry the offending line. */
  async module(code, label) {
    if (this.modules.has(code)) return this.modules.get(code);
    const job = (async () => {
      this.device.pushErrorScope('validation');
      const m = this.device.createShaderModule({ code, label }), scope = this.device.popErrorScope(), info = await m.getCompilationInfo(), lines = code.split('\n');
      await scope;
      const bad = info.messages.filter((e) => e.type === 'error');
      if (bad.length) throw new Error(`living-materials: the shader "${label}" does not compile.\n` + bad.slice(0, 6).map((e) => `  line ${e.lineNum}: ${e.message}\n    ${(lines[e.lineNum - 1] || '').trim().slice(Math.max(0, e.linePos - 100), e.linePos + 100)}`).join('\n'));
      return m;
    })();
    this.modules.set(code, job);
    return job;
  }

  async compute(code, label, layout = 'auto', entryPoint = 'main') {
    return this.device.createComputePipelineAsync({ label, layout, compute: { module: await this.module(code, label), entryPoint } });
  }

  /** A full-screen pass: vertex stage from FULLSCREEN, one fragment entry. */
  async screen(code, label, formats, { entry = 'fs', blend = null, layout = 'auto' } = {}) {
    const module = await this.module(code, label);
    return this.device.createRenderPipelineAsync({ label, layout, vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: entry, targets: [formats].flat().map((format) => ({ format, ...(blend ? { blend } : {}) })) }, primitive: { topology: 'triangle-list' } });
  }

  /** Bind resources in order. null skips a slot; a number pair [buffer, offset, size] binds a part. */
  bind(pipeline, list, group = 0) {
    const entries = list.map((r, binding) => (r === null ? null : { binding, resource: r instanceof GPUBuffer ? { buffer: r } : r instanceof GPUTexture ? r.createView() : r })).filter(Boolean);
    return this.device.createBindGroup({ layout: pipeline.getBindGroupLayout ? pipeline.getBindGroupLayout(group) : pipeline, entries });
  }

  dispose(own) {
    for (const t of this.alive) t.destroy();
    this.alive.clear();
    this.modules.clear();
    if (own) this.device.destroy();
  }
}

/** Draw a full-screen triangle into one or more views. */
export function drawScreen(encoder, pipeline, bindGroup, views, { load = 'clear', stamp } = {}) {
  const pass = encoder.beginRenderPass({ colorAttachments: [views].flat().map((view) => ({ view, loadOp: load, storeOp: 'store', clearValue: [0, 0, 0, 0] })), ...(stamp ? { timestampWrites: stamp } : {}) });
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, bindGroup);
  pass.draw(3);
  pass.end();
}
