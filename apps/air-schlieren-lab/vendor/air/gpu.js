// A local least-squares fit to the brightness change in each patch.
const shader = `
@group(0) @binding(0) var base: texture_2d<f32>;
@group(0) @binding(1) var image: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> result: array<vec4f>;

fn value(p: vec2i) -> f32 {
  return textureLoad(base, p, 0).r;
}

@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(base) / 4u;
  if (any(id.xy >= size)) { return; }
  let index = id.y * size.x + id.x;
  let center = vec2i(id.xy * 4u + 2u);
  if (any(center < vec2i(12)) || any(center >= vec2i(textureDimensions(base)) - 12)) {
    result[index] = vec4f(0);
    return;
  }
  // Recover small camera shifts before fitting the remaining subpixel motion.
  var best = 1e10;
  var shift = vec2i(0);
  // Match at two-pixel intervals, then refine around the best candidate.
  for (var step = 2; step >= 1; step--) {
    let origin = shift;
    let radius = step*step;
    for (var v = -radius; v <= radius; v+=step) {
      for (var u = -radius; u <= radius; u+=step) {
        let offset = origin + vec2i(u,v);
        if (any(abs(offset) > vec2i(4))) { continue; }
        var score = 0.;
        for (var y = -5; y <= 5; y += 2) {
          for (var x = -5; x <= 5; x += 2) {
            let p = center + vec2i(x,y);
            let diff = value(p) - textureLoad(image,p+offset,0).r;
            score += diff*diff;
          }
        }
        if (score < best) { best = score; shift = offset; }
      }
    }
  }
  var xx = 0.; var yy = 0.; var xy = 0.;
  var xt = 0.; var yt = 0.; var tt = 0.;
  for (var y = -6; y <= 6; y++) {
    for (var x = -6; x <= 6; x++) {
      let p = center + vec2i(x,y);
      let gx = (value(p+vec2i(1,0)) - value(p-vec2i(1,0))) * 0.5;
      let gy = (value(p+vec2i(0,1)) - value(p-vec2i(0,1))) * 0.5;
      let dt = value(p) - textureLoad(image,p+shift,0).r;
      xx += gx*gx; yy += gy*gy; xy += gx*gy;
      xt += gx*dt; yt += gy*dt; tt += dt*dt;
    }
  }
  let det = xx*yy - xy*xy;
  if (det < 0.04) { result[index] = vec4f(0); return; }
  let dx = (xt*yy - yt*xy)/det;
  let dy = (yt*xx - xt*xy)/det;
  let residual = max(0., tt - dx*xt - dy*yt)/169.;
  result[index] = vec4f(vec2f(dx,dy) + vec2f(shift),residual,1.);
}`

async function createTracker(width, height) {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter) throw Error('Air needs WebGPU, which this browser doesn’t offer. Try the latest Chrome, Edge or Safari over https or on localhost.')
  const device = await adapter.requestDevice()
  const module = device.createShaderModule({code: shader})
  const pipeline = await device.createComputePipelineAsync({
    layout:'auto', compute:{module, entryPoint:'main'}
  })
  const makeTexture = () => device.createTexture({
    size:[width,height], format:'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
  })
  const base = makeTexture(), image = makeTexture()
  const size = width * height
  const result = device.createBuffer({size, usage:GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC})
  const readback = device.createBuffer({size, usage:GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST})
  const group = device.createBindGroup({
    layout:pipeline.getBindGroupLayout(0),
    entries:[{binding:0,resource:base.createView()}, {binding:1,resource:image.createView()},
             {binding:2,resource:{buffer:result}}]
  })
  function upload(texture, pixels) {
    device.queue.writeTexture({texture}, pixels, {bytesPerRow:width*4}, [width,height])
  }
  return {
    setReference(pixels) { upload(base, pixels) },
    async measure(pixels) {
      if (pixels instanceof HTMLVideoElement) {
        device.queue.copyExternalImageToTexture({source:pixels},{texture:image},[width,height])
      } else upload(image, pixels)
      const encoder = device.createCommandEncoder()
      const pass = encoder.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(0,group)
      pass.dispatchWorkgroups(Math.ceil(width/32),Math.ceil(height/32))
      pass.end()
      encoder.copyBufferToBuffer(result,0,readback,0,size)
      device.queue.submit([encoder.finish()])
      await readback.mapAsync(GPUMapMode.READ)
      const data = new Float32Array(readback.getMappedRange().slice(0))
      readback.unmap()
      return data
    },
    lost:device.lost
  }
}
export { createTracker }
