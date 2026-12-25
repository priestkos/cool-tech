import {
  ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, DoubleSide,
  OrthographicCamera, PlaneGeometry, RGBAFormat, RenderTarget, RepeatWrapping, Scene, ShaderMaterial, Color,
  Vector2, Vector4
} from 'three'
import { surveySolids } from './receivers.js'
import { photonGrid, photonGL } from './photon.js'
import { createSea } from './sea.js'
import { createCaustics, causticDefaults } from './caustics.js'
import { lagoonSky, lagoonWater, sunBelow, swellMatrix } from './optics.js'
import { createMeter } from './meter.js'
import { lagoonInputs, stoneSlots } from './inputs.js'
import { compositeFragmentGLSL, compositeVertexGLSL, groundFragmentGLSL, groundVertexGLSL } from './shader-glsl.js'

const toHalf = DataUtils.toHalfFloat
const one = toHalf(1)

/**
 * A shallow sunlit lagoon: one periodic wave field, photon-mesh caustics,
 * an opaque HDR pass for bed, stones and shore, and a water pass that
 * handles the view from above, from below (Snell's window, total internal
 * reflection), the moving split line at a small dome port and the light
 * scattered along every sight line. Metres and seconds, Y up.
 * Ground meshes must use groundMaterial(); render() draws a full frame.
 */
export async function createLagoon({
  renderer, seed = 0, level = 0, sun = [-.3, .85, .42], port = .24, bed, stones = [], land = null,
  sea: seaOptions = {}, caustics: causticOptions = {}, samples = 4, backend = 'auto', signal
} = {}) {
  if (!renderer?.isWebGPURenderer && !renderer?.isWebGLRenderer) throw new TypeError('Expected a Three.js renderer')
  if (!Number.isFinite(level) || !(port > 0 && port < 1)) throw new RangeError('Invalid level or port')
  if (!bed || typeof bed.height !== 'function' || !(bed.maxX > bed.minX) || !(bed.maxZ > bed.minZ)) throw new TypeError('Expected a bed {minX,maxX,minZ,maxZ,height(x,z)}')
  signal?.throwIfAborted()
  if (!['auto', 'cpu', 'webgpu'].includes(backend)) throw new RangeError('Unsupported lagoon backend')
  const gpu = !!renderer.isWebGPURenderer
  if (gpu) {
    await renderer.init()
    if (!renderer.backend?.isWebGPUBackend) throw new TypeError('For WebGL 2 use THREE.WebGLRenderer, not the WebGPU fallback backend')
  } else if (!renderer.capabilities?.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float')) {
    throw new Error('The lagoon needs WebGL 2 with float colour buffers')
  }
  const native = gpu ? await import('./native.js') : null
  const sea = createSea({ seed, ...seaOptions })
  const bands = [sea.swell, sea.ripple], limits = renderer.backend?.device?.limits
  const compute = gpu && backend !== 'cpu' && bands.every(({ size: n }) =>
    n <= 256 && n <= limits.maxComputeInvocationsPerWorkgroup && n <= limits.maxComputeWorkgroupSizeX &&
    8 * n + 4 <= limits.maxComputeWorkgroupStorageSize && 16 * n * n <= limits.maxStorageBufferBindingSize)
  if (backend === 'webgpu' && !compute) throw new RangeError('Lagoon wave grids exceed WebGPU backend limits')
  const speed = seaOptions.speed ?? 1
  if (!Number.isFinite(speed) || speed < 0) throw new RangeError('Invalid wave clock rate')
  const light = sunBelow(sun)
  const focus = createCaustics(sea, light, causticOptions)
  const sky = lagoonSky, water = lagoonWater
  const depths = focus.layers.map(l => l.depth)
  const cap = causticOptions.cap ?? causticDefaults.cap

  const u = {}
  for (const k of lagoonInputs) u[k] = { value: new Vector4() }
  u.lgStones = { value: Array.from({ length: stoneSlots }, () => new Vector4()) }
  u.lgSun.value.set(...light.air, sky.irradiance)
  u.lgSunW.value.set(...light.water, light.beam)
  u.lgSunColor.value.set(...sky.sun, 0)
  u.lgSkyE.value.set(...sky.ambient, sky.bounce)
  u.lgZenith.value.set(...sky.zenith, sky.haze)
  u.lgHorizon.value.set(...sky.horizon, land ? land.base : -2)
  u.lgAbsorb.value.set(...water.absorption, water.scattering)
  u.lgDown.value.set(...water.diffuse, water.anisotropy)
  u.lgTiles.value.set(sea.ripple.length, sea.swell.length, .5 / sea.ripple.size, .5 / sea.swell.size)
  u.lgLayers.value.set(...depths, cap)
  u.lgSwellM.value.set(...swellMatrix(light))
  if (land) { u.lgLandA.value.set(...land.amplitudes); u.lgLandP.value.set(...land.phases) }
  const shadowSpheres = []
  function setStones(list) {
    if (!Array.isArray(list) || list.length > stoneSlots) throw new RangeError('At most ' + stoneSlots + ' stone spheres')
    shadowSpheres.length = 0
    for (let i = 0; i < stoneSlots; i++) {
      const s = list[i]
      if (s && ![s.x, s.y, s.z, s.radius].every(Number.isFinite)) throw new RangeError('Invalid stone sphere')
      u.lgStones.value[i].set(s?.x ?? 0, s?.y ?? 0, s?.z ?? 0, s ? Math.max(0, s.radius) : 0)
      if (s) shadowSpheres.push([s.x, s.y, s.z, s.radius])
    }
  }
  setStones(stones)

  // Wave grids as half floats; linear filtering on every backend.
  function waveTexture(size) {
    const t = compute ? new native.StorageTexture(size, size) :
      new DataTexture(new Uint16Array(size * size * 4), size, size, RGBAFormat, HalfFloatType)
    t.type = HalfFloatType
    t.flipY = false
    t.needsUpdate = true
    t.wrapS = t.wrapT = RepeatWrapping
    t.magFilter = t.minFilter = LinearFilter
    t.generateMipmaps = false
    t.name = 'Lagoon waves ' + size
    return t
  }
  const swellMap = waveTexture(sea.swell.size), rippleMap = waveTexture(sea.ripple.size)
  function upload(map, grid) {
    const d = map.image.data, { height, slopeX, slopeZ } = grid
    for (let i = 0, k = 0; i < height.length; i++, k += 4) {
      d[k] = toHalf(height[i]); d[k + 1] = toHalf(slopeX[i]); d[k + 2] = toHalf(slopeZ[i]); d[k + 3] = one
    }
    map.needsUpdate = true
  }
  // Bed survey for traced reflections and refractions, sampled at texel centres.
  const bedSize = bed.size ?? 512, bedDeep = bed.deep ?? -4
  const bedData = new Uint16Array(bedSize * bedSize * 4)
  for (let j = 0, k = 0; j < bedSize; j++) for (let i = 0; i < bedSize; i++, k += 4) {
    const x = bed.minX + (i + .5) / bedSize * (bed.maxX - bed.minX), z = bed.minZ + (j + .5) / bedSize * (bed.maxZ - bed.minZ)
    bedData[k] = toHalf(bed.height(x, z)); bedData[k + 3] = one
  }
  const bedMap = new DataTexture(bedData, bedSize, bedSize, RGBAFormat, HalfFloatType)
  bedMap.wrapS = bedMap.wrapT = ClampToEdgeWrapping
  bedMap.magFilter = bedMap.minFilter = LinearFilter
  bedMap.generateMipmaps = false
  bedMap.needsUpdate = true
  u.lgBedBox.value.set(bed.minX, bed.minZ, 1 / (bed.maxX - bed.minX), 1 / (bed.maxZ - bed.minZ))
  u.lgBedInfo.value.set(bedDeep, 1.5 * (bed.maxX - bed.minX) / bedSize, 0, 0)

  function setReceivers(meshes) {
    alive()
    if (!Array.isArray(meshes) || meshes.length !== shadowSpheres.length) throw RangeError('Expected one mesh per shadow sphere')
    surveySolids(meshes, bedData, bedSize, u.lgSolidBox.value)
    bedMap.needsUpdate = true
  }

  // Caustic map: three depth layers in RGB, periodic, mipmapped.
  const causticTarget = new RenderTarget(focus.texels, focus.texels, {
    type: HalfFloatType, samples: causticOptions.samples ?? 0, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter
  })
  causticTarget.texture.wrapS = causticTarget.texture.wrapT = RepeatWrapping
  causticTarget.texture.name = 'Lagoon caustics'
  const causticScene = new Scene(), causticCamera = new OrthographicCamera(0, focus.length, focus.length, 0, -1, 1)
  const photonGeometry = photonGrid(focus)
  const photons = focus.layers.map(({ depth }, k) => {
    const layer = new Vector4(depth, Number(k===0), Number(k===1), Number(k===2))
    const material = gpu ? native.photonMaterial(u,layer,rippleMap) : photonGL(u,layer,rippleMap)
    material.name = 'Lagoon photon mesh ' + k
    const mesh = new Mesh(photonGeometry, material)
    mesh.frustumCulled = false
    causticScene.add(mesh)
    return material
  })

  const opaque = new RenderTarget(1, 1, {
    type: HalfFloatType, samples, depthBuffer: true, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter
  })
  opaque.texture.name = 'Lagoon opaque radiance'
  const maps = { caustic: causticTarget.texture, swell: swellMap, ripple: rippleMap, opaque: opaque.texture, bed: bedMap }
  const glMaps = { lgCaustic: { value: maps.caustic }, lgSwell: { value: maps.swell }, lgRipple: { value: maps.ripple }, lgOpaque: { value: maps.opaque }, lgBedMap: { value: maps.bed }, lgCover: { value: maps.bed } }
  const materials = []
  const composite = gpu ? native.compositeMaterial(u, maps) : new ShaderMaterial({
    name: 'Lagoon water', uniforms: { ...u, ...glMaps }, vertexShader: compositeVertexGLSL, fragmentShader: compositeFragmentGLSL,
    depthTest: false, depthWrite: false
  })
  const screen = new Scene(), screenCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new Mesh(new PlaneGeometry(2, 2), composite)
  quad.frustumCulled = false
  screen.add(quad)

  // Optional premultiplied linear colour of the canopy seen from above.
  // Only off-screen reflected/refracted receivers need this fallback.
  // The host owns the texture and may disable it without a shader rebuild.
  function setCanopy(cover) {
    alive()
    if (cover) {
      const { map, minX, minZ, maxX, maxZ, height } = cover
      if (!map?.isTexture || ![minX,minZ,maxX,maxZ,height].every(Number.isFinite) ||
          !(Number.isFinite(cover.shafts ?? 0) && (cover.shafts ?? 0)>=0) ||
          !(maxX>minX && maxZ>minZ && height>0)) throw new TypeError('Expected a canopy texture, bounds and height')
      u.lgCoverBox.value.set(minX,minZ,1/(maxX-minX),1/(maxZ-minZ))
    }
    u.lgBedInfo.value.z = cover?.height ?? 0
    u.lgBedInfo.value.w = cover?.shafts ?? 0
    glMaps.lgCover.value = cover?.map ?? bedMap
    if (gpu) maps.coverNode.value = glMaps.lgCover.value
  }

  function groundMaterial(kind = 'sand', { vertexColors = false, bedSlope = false, detailMap = null, occlusionMap = null } = {}) {
    const leaf = kind === 'foliage'
    if (kind !== 'sand' && kind !== 'stone' && !leaf) throw new RangeError('Ground kind is sand, stone or foliage')
    if(occlusionMap&&(kind!=='sand'||!occlusionMap.isTexture))throw new TypeError('Expected a sand occlusion texture')
    if(detailMap&&(!leaf||!detailMap.isTexture))throw new TypeError('Expected a foliage detail texture')
    const k = new Vector4(leaf ? 2 : kind === 'stone' ? 1 : 0, 0, 0, 0)
    const material = gpu ? native.groundMaterial(u, k, maps, leaf || vertexColors, bedSlope, detailMap, occlusionMap) : new ShaderMaterial({
      vertexColors: leaf || vertexColors, defines: leaf ? { LG_FOLIAGE: 1, LG_BED_SLOPE: bedSlope ? 1 : 0 } : {},
      name: 'Lagoon ground', uniforms: { ...u, lgKind: { value: k }, lgCaustic: glMaps.lgCaustic, lgSwell: glMaps.lgSwell },
      vertexShader: groundVertexGLSL, fragmentShader: groundFragmentGLSL, blending: NoBlending
    })
    if (!gpu&&occlusionMap) {
      material.defines.LG_OCCLUSION=1
      material.uniforms.lgOcclusion={value:occlusionMap}
    }
    if (!gpu&&detailMap) {
      material.defines.LG_DETAIL=1
      material.uniforms.lgDetail={value:detailMap}
    }
    if (leaf) { material.side = DoubleSide; material.name = 'Lagoon foliage' }
    materials.push(material)
    return material
  }

  let disposed = false, frame = 0, time = NaN, pending = true, measured = NaN
  let transform, waveTime
  try {
    if (compute) {
      const { createLagoonTransform } = await import('./transform.js')
      signal?.throwIfAborted()
      const targets = [swellMap, rippleMap].map(map => {
        renderer.initTexture(map)
        return renderer.backend.get(map).texture
      })
      transform = await createLagoonTransform(renderer.backend.device, bands.map(b => b.encode()), targets, { signal })
    }
    signal?.throwIfAborted()
  } catch (error) { dispose(); throw error }
  const size = new Vector2(), clear = new Color()
  function alive() { if (disposed) throw new Error('Lagoon has been disposed') }
  function update(seconds) {
    alive()
    if (!Number.isFinite(seconds)) throw new RangeError('Expected finite seconds')
    const t = seconds * speed
    sea.update(t, compute)
    if (waveTime !== t) {
      if (compute) transform.update(t - Math.floor(t / sea.period) * sea.period)
      else { upload(swellMap, sea.swell); upload(rippleMap, sea.ripple) }
      waveTime = t
      pending = true
    }
    time = seconds
    u.lgLevel.value.set(level, port, compute ? 0 : sea.bound + .003, seconds % 1000)
  }
  function view(camera, width, height) {
    camera.updateMatrixWorld()
    const e = camera.matrixWorld.elements
    const tanY = Math.tan(camera.fov * Math.PI / 360) / camera.zoom, tanX = tanY * camera.aspect
    const r = Math.hypot(e[0], e[1], e[2]), up = Math.hypot(e[4], e[5], e[6]), f = Math.hypot(e[8], e[9], e[10])
    u.lgEye.value.set(e[12], e[13], e[14], camera.near)
    u.lgFwd.value.set(-e[8] / f, -e[9] / f, -e[10] / f, camera.far)
    u.lgRight.value.set(e[0] / r * tanX, e[1] / r * tanX, e[2] / r * tanX, tanX)
    u.lgUp.value.set(e[4] / up * tanY, e[5] / up * tanY, e[6] / up * tanY, tanY)
    u.lgScreen.value.set(width, height, 1 / width, 1 / height)
  }
  function render(scene, camera, seconds, output = null) {
    if (!scene?.isScene) throw new TypeError('Expected a Three.js scene')
    if (!camera?.isPerspectiveCamera) throw new TypeError('Expected a perspective camera')
    update(seconds)
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear, alpha = renderer.getClearAlpha()
    const face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0
    renderer.getClearColor(clear)
    renderer.autoClear = true
    renderer.setClearColor(0x000000, 0)
    try {
      if (pending) {
        renderer.setRenderTarget(causticTarget)
        renderer.render(causticScene, causticCamera)
        pending = false
      }
      if (output) size.set(output.width, output.height)
      else renderer.getDrawingBufferSize(size)
      const w = Math.max(1, Math.round(size.x)), h = Math.max(1, Math.round(size.y))
      if (opaque.width !== w || opaque.height !== h) opaque.setSize(w, h)
      view(camera, w, h)
      renderer.setRenderTarget(opaque)
      renderer.render(scene, camera)
      if(output===previous)renderer.setRenderTarget(output,face,mip)
      else renderer.setRenderTarget(output)
      renderer.render(screen, screenCamera)
      frame++
    } finally {
      renderer.setRenderTarget(previous,face,mip)
      renderer.autoClear = autoClear
      renderer.setClearColor(clear, alpha)
    }
  }
  // Mean water level plus the local wave height, metres.
  const probe = {}
  function heightAt(x, z) {
    alive()
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError('Expected finite coordinates')
    if (!Number.isFinite(time)) update(0)
    return level + sea.sample(x, z, probe).height
  }
  const measure = createMeter({ sea, caustics: focus, sun: light, level, spheres: shadowSpheres, sky })
  // Direct sun irradiance on a receiver, W/m², from the drawn mechanism.
  // A CPU copy of the exact refracted triangles is built only for a
  // requested physical measurement, never for a normal render frame.
  function irradiance(x, y, z, normal) {
    alive()
    if (!Number.isFinite(time)) update(0)
    if (measured !== sea.time) { focus.update(); measured = sea.time }
    return measure(x, y, z, normal)
  }
  function dispose() {
    if (disposed) return
    disposed = true
    transform?.dispose()
    photonGeometry.dispose()
    for (const material of photons) material.dispose()
    for (const m of materials) m.dispose()
    composite.dispose(); quad.geometry.dispose()
    causticTarget.dispose(); opaque.dispose()
    swellMap.dispose(); rippleMap.dispose(); bedMap.dispose()
  }
  return {
    groundMaterial, render, update, heightAt, irradiance, setStones, setReceivers, setCanopy, dispose,
    sea, caustics: focus, sun: light, level, port, uniforms: u,
    get time() { return time },
    get stats() {
      return {
        renderer: gpu ? 'webgpu' : 'webgl2', frame, time, disposed, port,
        sea: { modes: sea.swell.modes + sea.ripple.modes, period: speed === 0 ? null : sea.period/speed,
          backend: compute ? 'webgpu' : 'cpu', bytes: transform?.bytes ?? 0, version: transform?.version,
          bound: sea.swell.ready && sea.ripple.ready ? sea.bound : null },
        caustics: { texels: focus.texels, vertices: focus.count * focus.layers.length, layers: measured === sea.time ? focus.stats : null, gpu: true },
        opaque: { width: opaque.width, height: opaque.height, samples }
      }
    }
  }
}
