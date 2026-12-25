// GPU synthesis of the two lagoon bands, matching sea.js: an exact,
// unnormalized inverse 2D FFT (positive exponent) of the time-advanced
// coefficients, with no Hermitian symmetrization; height is the real part.
// A workgroup owns one full row, then one full column; dispatch boundaries
// (never cross-workgroup barriers) separate the axes and the slope pass.
function shader(n, half) {
  return /* wgsl */`
const N=${n}u;
const HALF:f32=${half};
@group(0) @binding(0) var<storage,read> coefficients:array<vec4f>;
@group(0) @binding(1) var<storage,read> roots:array<vec2f>;
@group(0) @binding(2) var<storage,read_write> grid:array<vec2f>;
@group(0) @binding(3) var<uniform> clock:vec4f;
@group(0) @binding(4) var<storage,read_write> peak:atomic<u32>;
@group(0) @binding(5) var image:texture_storage_2d<rgba16float,write>;
var<workgroup> data:array<vec2f,${n}>;
var<workgroup> crest:atomic<u32>; // zero-initialized by WebGPU
// Radix-2 decimation in time; roots[j]=exp(+2*pi*i*j/N).
fn fft(i:u32,v:vec2f)->vec2f{
  data[reverseBits(i)>>${32 - Math.log2(n)}u]=v;
  workgroupBarrier();
  for(var span=1u;span<N;span*=2u){
    if(i<N/2u){
      let j=i%span;
      let a=(i/span)*(2u*span)+j;
      let r=roots[j*N/(2u*span)];
      let b=data[a+span];
      let c=vec2f(r.x*b.x-r.y*b.y,r.x*b.y+r.y*b.x);
      let l=data[a];
      data[a]=l+c;
      data[a+span]=l-c;
    }
    workgroupBarrier();
  }
  return data[i];
}
// Row pass: advance each mode, (A+iB)*exp(-iWt), then transform along x.
@compute @workgroup_size(${n})
fn rows(@builtin(local_invocation_index) x:u32,@builtin(workgroup_id) g:vec3u){
  let p=x+N*g.x;
  let m=coefficients[p];
  let phi=m.z*clock.x;
  let c=cos(phi);
  let s=sin(phi);
  grid[p]=fft(x,vec2f(m.x*c+m.y*s,m.y*c-m.x*s));
}
// Column pass, in place. Bitcasts of non-negative floats order like u32,
// so atomicMax over them yields the max |height| of the band.
@compute @workgroup_size(${n})
fn columns(@builtin(local_invocation_index) z:u32,@builtin(workgroup_id) g:vec3u){
  let p=g.x+N*z;
  let v=fft(z,grid[p]);
  grid[p]=v;
  atomicMax(&crest,bitcast<u32>(abs(v.x)));
  workgroupBarrier();
  if(z==0u){atomicMax(&peak,atomicLoad(&crest));}
}
// Periodic centred differences of the real height, metres per metre.
@compute @workgroup_size(8,8)
fn slopes(@builtin(global_invocation_id) id:vec3u){
  let x=id.x;
  let z=id.y;
  let m=N-1u;
  let dx=grid[((x+1u)&m)+N*z].x-grid[((x+m)&m)+N*z].x;
  let dz=grid[x+N*((z+1u)&m)].x-grid[x+N*((z+m)&m)].x;
  var bound=0.;
  if((x|z)==0u){bound=bitcast<f32>(atomicLoad(&peak));}
  textureStore(image,vec2u(x,z),vec4f(grid[x+N*z].x,dx*HALF,dz*HALF,bound));
}
`
}

/** Writes (height, dh/dx, dh/dz, band bound at the origin) into two host-owned RGBA16F
 * textures per update. No readback; all GPU resources made up front. */
export async function createLagoonTransform(device, bands, targets, { signal } = {}) {
  if (!device || !Array.isArray(bands) || bands.length !== 2 || !Array.isArray(targets) || targets.length !== 2 || targets[0] === targets[1])
    throw new TypeError('Expected a device, two bands and two distinct targets')
  const L = device.limits, T = GPUTextureUsage, both = T.TEXTURE_BINDING | T.STORAGE_BINDING
  bands.forEach(({ size: n, spacing, coefficients }, i) => {
    const t = targets[i]
    if (!Number.isInteger(n) || n < 32 || n > 256 || (n & (n - 1))) throw new RangeError('Band size must be a power of two in 32..256')
    if (!(spacing > 0 && Number.isFinite(spacing))) throw new RangeError('Band spacing must be positive and finite')
    if (!(coefficients instanceof Float32Array) || coefficients.length !== 4 * n * n) throw new TypeError('Expected dense vec4f band coefficients')
    if (!t || t.format !== 'rgba16float' || t.dimension !== '2d' || t.width !== n || t.height !== n || t.depthOrArrayLayers !== 1 || (t.usage & both) !== both)
      throw new TypeError('Expected an n×n rgba16float texture with texture and storage binding')
    if (n > L.maxComputeInvocationsPerWorkgroup || n > L.maxComputeWorkgroupSizeX || 8 * n + 4 > L.maxComputeWorkgroupStorageSize || 16 * n * n > L.maxStorageBufferBindingSize)
      throw new RangeError('Lagoon workgroup does not fit device limits')
  })
  signal?.throwIfAborted()
  const owned = []
  let bytes = 0, disposed = false, version = 0, last
  const buffer = (label, size, usage) => {
    const b = device.createBuffer({ label: 'WateryJS lagoon ' + label, size, usage })
    owned.push(b); bytes += size
    return b
  }
  function dispose() {
    if (disposed) return
    disposed = true
    for (const b of owned) b.destroy() // targets stay host-owned
  }
  try {
    // Compile everything before allocating, so an abort here leaks nothing.
    const pipelines = await Promise.all(bands.map(({ size, spacing }, i) => {
      const module = device.createShaderModule({ label: `WateryJS lagoon band ${i}`, code: shader(size, .5 / spacing) })
      return Promise.all(['rows', 'columns', 'slopes'].map(entryPoint =>
        device.createComputePipelineAsync({ label: 'WateryJS lagoon ' + entryPoint, layout: 'auto', compute: { module, entryPoint } })))
    }))
    signal?.throwIfAborted()
    const U = GPUBufferUsage
    const clock = buffer('clock', 16, U.UNIFORM | U.COPY_DST)
    const slot = (binding, buffer) => ({ binding, resource: { buffer } })
    const bind = (pipeline, entries) => device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries })
    const plans = bands.map(({ size: n, coefficients }, i) => {
      const modes = buffer('coefficients', 16 * n * n, U.STORAGE | U.COPY_DST)
      const roots = buffer('roots', 4 * n, U.STORAGE | U.COPY_DST)
      const grid = buffer('grid', 8 * n * n, U.STORAGE)
      const peak = buffer('peak', 4, U.STORAGE | U.COPY_DST)
      device.queue.writeBuffer(modes, 0, coefficients) // snapshot at creation
      const twiddle = new Float32Array(n)
      for (let j = 0; j < n / 2; j++) { twiddle[2 * j] = Math.cos(2 * Math.PI * j / n); twiddle[2 * j + 1] = Math.sin(2 * Math.PI * j / n) }
      device.queue.writeBuffer(roots, 0, twiddle)
      const image = targets[i].createView({ dimension: '2d', baseMipLevel: 0, mipLevelCount: 1 })
      const [rows, columns, slopes] = pipelines[i]
      return {
        peak, steps: [
          [rows, bind(rows, [slot(0, modes), slot(1, roots), slot(2, grid), slot(3, clock)]), n, 1],
          [columns, bind(columns, [slot(1, roots), slot(2, grid), slot(4, peak)]), n, 1],
          [slopes, bind(slopes, [slot(2, grid), slot(4, peak), { binding: 5, resource: image }]), n / 8, n / 8]
        ]
      }
    })
    signal?.throwIfAborted()
    const time = new Float32Array(4)
    function update(t, timestampWrites) {
      if (disposed) throw new Error('Lagoon transform disposed')
      if (!Number.isFinite(t)) throw new RangeError('Expected finite, already wrapped seconds')
      if (t === last) return false
      time[0] = t
      device.queue.writeBuffer(clock, 0, time)
      const encoder = device.createCommandEncoder({ label: 'WateryJS lagoon bands' })
      for (const p of plans) encoder.clearBuffer(p.peak) // bound restarts at 0
      const pass = encoder.beginComputePass({ label: 'WateryJS lagoon transform', timestampWrites })
      for (const { steps } of plans) for (const [pipeline, group, x, y] of steps) {
        pass.setPipeline(pipeline); pass.setBindGroup(0, group); pass.dispatchWorkgroups(x, y)
      }
      pass.end()
      device.queue.submit([encoder.finish()])
      last = t; version++
      return true
    }
    return { update, dispose, bytes, get version() { return version } }
  } catch (error) { dispose(); throw error }
}
