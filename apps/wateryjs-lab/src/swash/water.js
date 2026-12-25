import {
  DataTexture, DataUtils, DepthTexture, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry,
  RenderTarget, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector4
} from 'three'
import { createWaterGrain, createCaps } from '../microstructure.js'
import { body, glslFragment, glslVertex, images, inputs, stoneLimit } from './shader.js'

// Swash water pass. The host owns the solver and the scene; this pass
// renders the opaque scene once, then composes the film over it in one
// full-screen draw. Native WebGPU uses the same body through wgsl.js.

const half = (n) => new Uint16Array(n)

export async function createSwashWater({ renderer, swash, offshore, stones = [], sun = [-.38, .62, -.69], sunlight = [1, .955, .9],
  intensity = 2.7, horizon = [.63, .68, .73], zenith = [.29, .42, .6], haze = .0042, hemiSky = [.62, .68, .76],
  hemiGround = [.42, .39, .35], ambient = 1.05, turbidity = 1, foam = 1.05, ripples = 1, caustics = 1, causticScale = 0 } = {}) {
  if (!Number.isFinite(causticScale) || causticScale < 0) throw new RangeError('Expected a nonnegative causticScale')
  if (!renderer?.isWebGPURenderer && !renderer?.isWebGLRenderer) throw new TypeError('Expected a Three.js renderer')
  const compute = swash?.backend === 'webgpu'
  if (compute && swash.renderer !== renderer) throw new TypeError('Swash and renderer must share a device')
  if (!swash || (!compute && typeof swash.pack !== 'function') || !offshore?.update) throw new TypeError('Expected a swash solver and an offshore field')
  const gpu = !!renderer.isWebGPURenderer
  if (gpu) {
    await renderer.init()
    if (!renderer.backend?.isWebGPUBackend) throw new TypeError('Use WebGLRenderer for WebGL 2')
  }
  const hdr = gpu || renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  const target = new RenderTarget(1, 1, {
    type: hdr ? HalfFloatType : UnsignedByteType, depthTexture: new DepthTexture(1, 1),
    minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false
  })
  target.texture.name = 'Swash opaque colour'
  const { nx, nz } = swash
  const scratch = compute ? null : { flow: new Float32Array(4 * nx * nz), mem: new Float32Array(4 * nx * nz), coord: new Float32Array(4 * nx * nz) }
  const field = (w, h, name) => {
    const t = new DataTexture(half(4 * w * h), w, h, RGBAFormat, HalfFloatType)
    t.minFilter = t.magFilter = LinearFilter
    t.generateMipmaps = false
    t.name = name
    t.needsUpdate = true
    return t
  }
  const [flowMap, memMap, coordMap] = compute ? swash.maps :
    [field(nx, nz, 'Swash flow'), field(nx, nz, 'Swash memory'), field(nx, nz, 'Swash material')]
  function transfer(map, data) {
    const out = map.image.data
    if (typeof Float16Array === 'function') new Float16Array(out.buffer).set(data)
    else for (let i=0; i<data.length; i++) out[i] = DataUtils.toHalfFloat(data[i])
    map.needsUpdate = true
  }
  const farMap = field(offshore.columns, offshore.rows, 'Swash offshore')
  // Tiling value noise for foam flakes and the lacy film edge.
  const noiseData = new Uint8Array(256 * 256 * 4)
  let s = 0x9e3779b9 ^ (swash.nx * 7919)
  for (let i = 0; i < noiseData.length; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5
    noiseData[i] = (s >>> 0) & 255
  }
  const noise = new DataTexture(noiseData, 256, 256, RGBAFormat, UnsignedByteType)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.generateMipmaps = false
  noise.needsUpdate = true

  const grain = createWaterGrain(37921), caps = createCaps()
  const u = {}
  for (const k of Object.keys(inputs)) u[k] = { value: new Vector4() }
  const tex = { swColor: target.texture, swDepth: target.depthTexture, swFlow: flowMap, swMem: memMap, swCoord: coordMap, swFarWave: farMap, swNoise: noise, swGrain: grain, swCaps: caps }
  for (const [k, v] of Object.entries(tex)) u[k] = { value: v }
  const cfg = { sun, sunlight, intensity, horizon, zenith, haze, hemiSky, hemiGround, ambient, turbidity, foam, ripples, caustics, causticScale }
  function set(changes = {}) {
    for (const [k, v] of Object.entries(changes)) {
      if (!Object.hasOwn(cfg, k)) throw new TypeError('Unknown swash water setting: ' + k)
      if (Array.isArray(cfg[k]) ? !(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) : !Number.isFinite(v))
        throw new RangeError('Invalid ' + k)
      if (k === 'causticScale' && v < 0) throw new RangeError('Expected a nonnegative causticScale')
      cfg[k] = Array.isArray(v) ? [...v] : v
    }
    u.swSun.value.set(...cfg.sun, 0).normalize().w = cfg.intensity
    u.swSunColor.value.set(...cfg.sunlight, u.swSunColor.value.w)
    u.swSkyA.value.set(...cfg.horizon, cfg.haze)
    u.swSkyB.value.set(...cfg.zenith, cfg.causticScale)
    u.swHemiSky.value.set(...cfg.hemiSky, cfg.ambient)
    u.swHemiGround.value.set(...cfg.hemiGround, 0)
    u.swWater.value.set(cfg.turbidity, cfg.foam, cfg.ripples, cfg.caustics)
  }
  set()
  u.swDomain.value.set(swash.minX, swash.minZ, 1 / (swash.maxX - swash.minX), 1 / (swash.maxZ - swash.minZ))
  u.swGrid.value.set(swash.cell, 1 / nx, 1 / nz, swash.level)
  u.swFar.value.set(offshore.minX, 1 / (offshore.maxX - offshore.minX), 1 / offshore.distance, offshore.edge)
  // Largest stones first; spheres approximate them for sun and reflection.
  const chosen = [...stones].sort((a, b) => b.r - a.r).slice(0, stoneLimit)
  chosen.forEach((st, i) => u['swStone' + i].value.set(st.x, st.y + st.ry * .25, st.z, Math.cbrt(st.rx * st.ry * st.rz) * 1.05))

  let material
  if (gpu) {
    const { createGpuPass } = await import('./wgsl.js')
    material = await createGpuPass(u, { inputs, images, body, entry: 'swShade' })
  } else {
    material = new ShaderMaterial({ name: 'WateryJS swash', uniforms: u, vertexShader: glslVertex, fragmentShader: glslFragment,
      depthTest: false, depthWrite: false })
  }
  const quad = new Mesh(new PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  if (gpu) quad.onBeforeRender = material.userData.sync
  const screen = new Scene()
  screen.add(quad)
  const camera2d = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const size = new Vector2()
  let uploaded = -1, uploadedClock = NaN, frame = 0, time = 0, disposed = false, uploads = 0

  function upload(t) {
    // primeAt can move the origin without changing the tick, so the solver
    // clock is part of the cache key (NaN never equals, forcing the first upload).
    const clock = swash.displayClock ?? swash.clock ?? t
    if (uploaded === swash.tick && uploadedClock === clock) return
    uploaded = swash.tick
    uploadedClock = clock
    u.swGrid.value.y = swash.displayBlend ?? swash.blend
    if (!compute) {
      swash.pack(scratch.flow, scratch.mem, scratch.coord)
      transfer(flowMap, scratch.flow)
      transfer(memMap, scratch.mem)
      transfer(coordMap, scratch.coord)
    }
    // The offshore image follows the solver clock, which feeds the same train.
    // The drawn cells lag by their two low passes. Meet them at the edge.
    transfer(farMap, offshore.update(clock - 2 * (swash.glide ?? 0)))
    uploads++
  }

  // Airborne water from createSplash(). The host keeps ownership.
  let splash = null
  async function setSplash(next) {
    splash?.object?.removeFromParent()
    splash = null
    if (!next) return
    const object = next.object ?? await next.prepare(target.depthTexture)
    if (disposed) return
    screen.add(object)
    splash = next
  }

  function render(scene, camera, seconds, output = null) {
    if (disposed || swash.disposed) throw new Error('Swash water has been disposed')
    if (!Number.isFinite(seconds)) throw new RangeError('Expected finite seconds')
    if (!camera?.isPerspectiveCamera) throw new TypeError('Expected a perspective camera')
    time = seconds
    upload(seconds)
    if (output) size.set(output.width, output.height)
    else renderer.getDrawingBufferSize(size)
    const w = Math.max(1, size.x), h = Math.max(1, size.y)
    target.setSize(w, h)
    camera.updateMatrixWorld()
    const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements
    u.swEye.value.set(m[12], m[13], m[14], seconds)
    u.swRight.value.set(m[0], m[1], m[2], 0)
    u.swUp.value.set(m[4], m[5], m[6], 0)
    u.swBack.value.set(m[8], m[9], m[10], 0)
    u.swLens.value.set(.5 * p[0], .5 * p[5], .5 - .5 * p[8], .5 - .5 * p[9])
    u.swClip.value.set(camera.near, camera.far, 1 / w, 1 / h)
    u.swSunColor.value.w = 2 / (p[5] * h)
    splash?.frame(camera, seconds, target.depthTexture, null, h)
    const previous = renderer.getRenderTarget(), clear = renderer.autoClear
    const face = renderer.getActiveCubeFace?.() ?? 0, mip = renderer.getActiveMipmapLevel?.() ?? 0
    try {
      renderer.autoClear = true
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      if (output === previous) renderer.setRenderTarget(output, face, mip)
      else renderer.setRenderTarget(output)
      renderer.render(screen, camera2d)
    } finally {
      renderer.setRenderTarget(previous, face, mip)
      renderer.autoClear = clear
    }
    frame++
  }

  function dispose() {
    if (disposed) return
    disposed = true
    splash?.object?.removeFromParent()
    target.dispose()
    if (!compute) for (const t of [flowMap, memMap, coordMap]) t.dispose()
    for (const t of [farMap, noise, grain, caps]) t.dispose()
    quad.geometry.dispose()
    material.dispose()
  }

  return {
    set, setSplash, render, dispose, material,
    measure: out => swash.measure(out),
    get stats() {
      return { renderer: gpu ? 'webgpu' : 'webgl2', hdr, cells: nx * nz, cell: swash.cell, rate: swash.rate,
        simulation: swash.backend, simulationBytes: swash.bytes,
        width: target.width, height: target.height, frame, time, uploads, stones: chosen.length, disposed }
    }
  }
}
