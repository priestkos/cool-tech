// Offshore water pass: a displaced, world-anchored grid with its own optical
// shader, a matching sky dome and a soft spray layer. Native WebGPU uses
// wgslFn node materials; WebGL 2 uses ShaderMaterial with GLSL generated from
// the same source. The host owns renderer, scene, camera and the loop.
import {
  BackSide, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, DynamicDrawUsage,
  FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, SphereGeometry,
  UnsignedByteType, Vector3, Vector4, NormalBlending
} from 'three'
import {
  oceanShaders, skyInputs, sprayVertexInputs,
  sprayFragmentInputs, breakingSlope, skyRadiance
} from './ocean-shader.js'
import { foamNoise } from './noise.js'
import { createOceanFields } from './fields.js'

const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

function halfBreadth(x, plan, plan2) {
  const u = clamp((x - plan.z) / (plan.x - plan.z), 0, 1)
  const b = plan.y * Math.sqrt(Math.max(0, 1 - Math.pow(u, plan.w)))
  const v = clamp((x + plan.x) / Math.max(1e-6, plan2.x), 0, 1)
  return b * (0.86 + 0.14 * Math.sqrt(v))
}

/** Edge taper matching shader seaFieldEdge for world XZ and rect (x, y, invW, invH). */
export function fieldEdge(x, z, rect) {
  const u = (x - rect.x) * rect.z
  const v = (z - rect.y) * rect.w
  return smoothstep(0, 0.07, Math.min(u, 1-u, v, 1-v))
}

/** Steady speed-dependent bow/stern wave height matching shader seaBowWave at world XZ. */
export function bowWaveHeight(x, z, invHull, plan, plan2, speed) {
  if (!(speed > 0)) return 0
  // Transform (x, 0, z, 1) by column-major inverse hull matrix without allocations.
  const e = invHull.elements
  const lx = e[0] * x + e[8] * z + e[12]
  const lz = e[2] * x + e[10] * z + e[14]
  const hb = halfBreadth(clamp(lx, -plan.x, plan.x), plan, plan2)
  const side = Math.max(Math.abs(lz) - hb, 0)
  const ahead = Math.max(lx - plan.x, 0)
  const behind = Math.max(-plan.x - lx, 0)
  const d = Math.sqrt(side * side + ahead * ahead * 1.6)
  const s = Math.max(plan.x - lx, 0)
  const k0 = 9.81 / Math.max(speed * speed, 0.25)
  const head = speed * speed / 19.62
  const bow = head * (1.05 * Math.exp(-s / 4.5) + 0.42 * Math.cos(k0 * s * 0.93 + 0.35) * Math.exp(-s / 15.0)) * Math.exp(-d / 2.3)
  const stern = -head * 0.55 * Math.exp(-(lx + plan.x) * (lx + plan.x) / 18.0) * Math.exp(-Math.sqrt(side * side + behind * behind * 0.4) / 3.2)
  return (bow + stern) * smoothstep(0, 0.5, speed)
}

export const oceanOptics = Object.freeze({
  // Linear radiance of an overcast, hazy marine sky.
  horizon: [0.405, 0.486, 0.554, 5.3],
  zenith: [0.169, 0.218, 0.272, 0.21],
  sun: [-0.62, 0.5, 0.6],
  sunlight: [1.0, 0.95, 0.88],
  intensity: .67,
  ambient: 1.0,
  // Sea water: absorption and particle backscatter per metre (R, G, B).
  absorption: [0.202, 0.116, 0.096],
  backscatter: [0.0071, 0.0085, 0.0095],
  sunSoftness: .034,
  // 0..1 takes the fine veins and glitter out of the surface, broad foam stays.
  calm: 0,
  fog: .0048
})

/** Axis coordinates: uniform core, then linearly growing spacing. */
export function gridAxis({ fine = 50, step = 0.3, growth = 0.05, extent = 4000 } = {}) {
  if(![fine,step,growth,extent].every(Number.isFinite)||fine<0||step<=0||growth<0||extent<=0)
    throw RangeError('Invalid ocean grid dimensions')
  const pos = [0]
  let x = 0
  while (x < extent) {
    const s = x < fine ? step : step + growth * (x - fine)
    x += s
    pos.push(Math.min(x, extent))
    if(pos.length>1024)throw RangeError('Ocean grid exceeds 2047 vertices per axis')
  }
  const axis = [...pos.slice(1).reverse().map(v => -v), ...pos]
  const spacing = axis.map((v, i) => Math.max(axis[Math.min(i + 1, axis.length - 1)] - v, v - axis[Math.max(i - 1, 0)]))
  return { axis, spacing }
}

export function oceanGrid(options = {}) {
  const { axis, spacing } = gridAxis(options)
  const n = axis.length
  const positions = new Float32Array(n * n * 3)
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 3) {
    positions[o] = axis[i]
    positions[o + 1] = Math.max(spacing[i], spacing[j])
    positions[o + 2] = axis[j]
  }
  const index = new Uint32Array((n - 1) * (n - 1) * 6)
  for (let j = 0, o = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++, o += 6) {
    const a = j * n + i, b = a + n, c = a + 1, d = b + 1
    // Counter-clockwise seen from +Y.
    index[o] = a; index[o + 1] = b; index[o + 2] = c
    index[o + 3] = c; index[o + 4] = b; index[o + 5] = d
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(new BufferAttribute(index, 1))
  geometry.name = 'Offshore grid'
  return geometry
}

const glslType = t => ({ vec4f: 'vec4', vec3f: 'vec3', vec2f: 'vec2', mat4x4f: 'mat4', tex: 'sampler2D', array:'highp sampler2DArray' })[t]
const declare = (inputs, skip) => inputs.filter(([n]) => !skip.includes(n)).map(([n, t]) => `uniform ${glslType(t)} u_${n};`).join('\n')
const call = (name, inputs, replace) => `${name}(${inputs.map(([n]) => replace[n] ?? 'u_' + n).join(', ')})`
const output = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'

function glMaterials(sh, u) {
  const vertexInputs = sh.vertex.inputs, fragmentInputs = sh.fragment.inputs
  const uniforms = {}
  for (const k of Object.keys(u)) uniforms['u_' + k] = u[k]
  const ocean = new ShaderMaterial({
    name: 'Offshore water (GLSL)',
    uniforms,
    vertexShader: `${declare(vertexInputs, ['p'])}
varying vec3 vWorld;
varying vec2 vGrid;
${sh.vertex.glsl}
void main() {
  vec4 o = ${call('seaVertex', vertexInputs, { p: 'position' })};
  vWorld = o.xyz;
  vGrid = position.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(o.xyz, 1.0);
}`,
    fragmentShader: `${declare(fragmentInputs, ['world', 'grid'])}
varying vec3 vWorld;
varying vec2 vGrid;
${sh.fragment.glsl}
void main() {
  gl_FragColor = ${call('seaShade', fragmentInputs, { world: 'vWorld', grid: 'vGrid' })};${output}}`
  })
  const sky = new ShaderMaterial({
    name: 'Offshore sky (GLSL)',
    uniforms, side: BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: `${declare(skyInputs, ['dir'])}
varying vec3 vDir;
${sh.sky.glsl}
void main() {
  gl_FragColor = ${call('seaSkyShade', skyInputs, { dir: 'vDir' })};${output}}`
  })
  const spray = new ShaderMaterial({
    name: 'Offshore spray (GLSL)',
    uniforms, transparent: true, depthWrite: false, blending: NormalBlending,
    vertexShader: `${declare(sprayVertexInputs, ['corner', 'ia', 'ib'])}
attribute vec4 iA;
attribute vec4 iB;
varying vec2 vUv;
varying vec4 vB;
varying vec3 vWorld;
${sh.sprayVertex.glsl}
void main() {
  vec4 w = ${call('sprayVertex', sprayVertexInputs, { corner: 'position', ia: 'iA', ib: 'iB' })};
  vUv = uv; vB = iB; vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(w.xyz, 1.0);
}`,
    fragmentShader: `${declare(sprayFragmentInputs, ['uv', 'ib', 'world'])}
varying vec2 vUv;
varying vec4 vB;
varying vec3 vWorld;
${sh.sprayFragment.glsl}
void main() {
  gl_FragColor = ${call('sprayShade', sprayFragmentInputs, { uv: 'vUv', ib: 'vB', world: 'vWorld' })};${output}}`
  })
  return { ocean, sky, spray }
}

/**
 * Create the offshore water. `field` is a createContactField instance,
 * `plan` a hullPlan; both may be shared with the physics.
 */
export async function createOcean({ renderer, sea, field, plan, optics = {}, grid = {}, seed = 1, sprayBudget = 720, deckTop = 4.6, keelDepth = 3.6, wind = [0, -1], signal }) {
  if (!renderer?.isWebGPURenderer && !renderer?.isWebGLRenderer) throw new TypeError('Expected a Three.js renderer')
  if ((!sea?.table&&!sea?.spectrum) || !field?.pack || !plan?.halfBreadth) throw new TypeError('Expected sea, field and plan')
  if(!Number.isInteger(sprayBudget)||sprayBudget<1||sprayBudget>8192||wind?.length!==2||
     !wind.every(Number.isFinite)||Math.hypot(...wind)<1e-10)throw RangeError('Invalid ship spray or wind')
  signal?.throwIfAborted()
  const gpu = !!renderer.isWebGPURenderer
  if(gpu)await renderer.init()
  if (gpu && !renderer.backend?.isWebGPUBackend) throw new TypeError('For WebGL 2, use WebGLRenderer instead of the WebGPU compatibility backend')
  const o = { ...oceanOptics, ...optics }
  const shaders = oceanShaders(sea)
  const geometry = oceanGrid(grid)

  const noiseSize = 256
  const noise = new DataTexture(foamNoise(noiseSize, seed), noiseSize, noiseSize, RGBAFormat, UnsignedByteType)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = LinearMipmapLinearFilter
  noise.magFilter = LinearFilter
  noise.generateMipmaps = true
  noise.anisotropy = 4
  noise.needsUpdate = true
  noise.name = 'Offshore foam noise'

  const fieldData = new Uint8Array(field.bytes)
  const fieldTex = new DataTexture(fieldData, field.columns, field.rows, RGBAFormat, UnsignedByteType)
  fieldTex.wrapS = fieldTex.wrapT = ClampToEdgeWrapping
  fieldTex.minFilter = fieldTex.magFilter = LinearFilter
  fieldTex.generateMipmaps = false
  fieldTex.name = 'Offshore contact field'
  field.pack(fieldData)
  fieldTex.needsUpdate = true
  // Revision last packed; undefined when the field does not report one.
  let packedAhead = 0, packedRevision = Number.isFinite(field.revision) ? field.revision : undefined

  const v4 = (...a) => ({ value: new Vector4(...a) })
  const sigma = breakingSlope(sea)
  const sun = new Vector3(...o.sun).normalize()
  const u = {
    clock: v4(0, sea.scale, o.calm, 0), eye: v4(0, 10, 30, o.fog), view: v4(0, 0, -1, 0),
    sun: v4(sun.x, sun.y, sun.z, o.intensity), light: v4(...o.sunlight, o.ambient),
    horizon: v4(...o.horizon), zenith: v4(...o.zenith),
    absorb: v4(...o.absorption, Math.max(0.3, sea.stats().significantHeight * 0.5)),
    scatter: v4(...o.backscatter, o.sunSoftness),
    foamA: v4(1.82 * sigma, 2.83 * sigma, 1.72, .67),
    wind: v4(wind[0] / Math.hypot(...wind), wind[1] / Math.hypot(...wind), sea.flow[0], sea.flow[1]),
    rect: v4(...field.rect()), finfo: v4(field.range, 1 / field.columns, 1 / field.rows, field.cell),
    hull: { value: new Matrix4() },
    plan: v4(plan.half, plan.beam / 2, plan.startX, plan.fullness), plan2: v4(plan.stern, 0.05, deckTop, -keelDepth),
    wake: v4(-plan.half, 0, 1, 0), wake2: v4(0, 0, 0, 0),
    right: v4(1, 0, 0, 0), up: v4(0, 1, 0, 0),
    fieldTex: { value: fieldTex }, foamTex: { value: noise }
  }
  let fields,materials
  function free(){
    geometry.dispose();noise.dispose();fieldTex.dispose()
    fields?.sim.dispose();fields?.tiles.dispose()
    if(materials)for(const m of Object.values(materials))m.dispose()
  }
  try{
    if(sea.spectrum){
      fields=await createOceanFields(renderer,sea.spectrum,gpu,signal)
      u.tiles={value:fields.tiles}
      u.spectrumGrid=v4(...sea.spectrum.lengths.map(l=>1/l),sea.spectrum.n)
    }
    materials = gpu ? (await import('./ocean-gpu.js')).gpuMaterials(shaders, u) : glMaterials(shaders, u)
    signal?.throwIfAborted()
  }catch(e){free();throw e}
  materials.ocean.side = FrontSide

  const mesh = new Mesh(geometry, materials.ocean)
  mesh.frustumCulled = false
  mesh.name = 'Offshore water'
  mesh.renderOrder = 0

  const sky = new Mesh(new SphereGeometry(1, 96, 64), materials.sky)
  sky.scale.setScalar(4800)
  sky.frustumCulled = false
  sky.renderOrder = -10
  sky.name = 'Offshore sky'

  // Spray layer: camera-facing sheets from createSpray().
  const quad = new PlaneGeometry(1, 1)
  const sprayGeometry = new InstancedBufferGeometry()
  sprayGeometry.setIndex(quad.index)
  sprayGeometry.setAttribute('position', quad.getAttribute('position'))
  sprayGeometry.setAttribute('uv', quad.getAttribute('uv'))
  const ia = new InstancedBufferAttribute(new Float32Array(sprayBudget * 4), 4).setUsage(DynamicDrawUsage)
  const ib = new InstancedBufferAttribute(new Float32Array(sprayBudget * 4), 4).setUsage(DynamicDrawUsage)
  sprayGeometry.setAttribute('iA', ia)
  sprayGeometry.setAttribute('iB', ib)
  sprayGeometry.instanceCount = 0
  const spray = new Mesh(sprayGeometry, materials.spray)
  spray.frustumCulled = false
  spray.renderOrder = 10
  spray.visible = false
  spray.name = 'Offshore spray sheets'

  const eye = new Vector3(), fwd = new Vector3(), rect = [0, 0, 0, 0]
  const scratch = {}, local = {}, sampleOpts = { iterations: 3, channels:'heave' }
  let disposed = false, time = 0, uploads = 0

  function update({ camera, seconds, hull, wake, drift = 0 }) {
    if (disposed) throw new Error('Ocean has been disposed')
    if (!Number.isFinite(seconds)) throw new RangeError('Invalid ocean time')
    fields?.sim.update(seconds,sea.windGain,sea.swellGain)
    time = seconds
    camera.updateMatrixWorld()
    eye.setFromMatrixPosition(camera.matrixWorld)
    fwd.set(0, 0, -1).transformDirection(camera.matrixWorld)
    u.clock.value.set(seconds, sea.scale, o.calm, 0)
    u.eye.value.set(eye.x, eye.y, eye.z, o.fog)
    u.view.value.set(fwd.x, fwd.y, fwd.z, 0)
    const e = camera.matrixWorld.elements
    u.right.value.set(e[0], e[1], e[2], 0)
    u.up.value.set(e[4], e[5], e[6], 0)
    if (hull) u.hull.value.copy(hull).invert()
    if (wake) {
      u.wake.value.set(wake.x, wake.z, wake.dx, wake.dz)
      u.wake2.value.set(wake.speed, wake.amplitude, wake.foam, wake.offset ?? 0)
    }
    u.rect.value.set(...field.rect(rect))
    // Carry the contact film on with the water since its last step.
    u.rect.value.x += sea.flow[0] * drift; u.rect.value.y += sea.flow[1] * drift
    sky.position.copy(eye)
  }
  // Default always uploads, as a host may mutate the raw field arrays without
  // bumping the revision. skipUnchanged trusts the revision and returns false
  // when that exact revision is already packed.
  function uploadField({ skipUnchanged = false, ahead = 0 } = {}) {
    if(disposed)throw Error('Ocean has been disposed')
    const revision = Number.isFinite(field.revision) ? field.revision : undefined
    if (skipUnchanged && revision !== undefined && revision === packedRevision && ahead === packedAhead) return false
    field.pack(fieldData, ahead)
    fieldTex.needsUpdate = true
    packedRevision = revision; packedAhead = ahead
    uploads++
    return true
  }
  function uploadSpray(source, ahead = 0) {
    if(disposed)throw Error('Ocean has been disposed')
    if(source.budget>sprayBudget)throw RangeError('Spray source exceeds GPU capacity')
    const n = source.pack(ia.array, ib.array, [eye.x, eye.y, eye.z], [fwd.x, fwd.y, fwd.z], u.right.value.toArray(), ahead)
    sprayGeometry.instanceCount = n
    spray.visible = n > 0
    ia.needsUpdate = ib.needsUpdate = true
    ia.clearUpdateRanges?.(); ib.clearUpdateRanges?.()
    ia.addUpdateRange?.(0, Math.max(4, n * 4)); ib.addUpdateRange?.(0, Math.max(4, n * 4))
    return n
  }
  // Surface height seen by the renderer: sea, tapered local contact field, and steady bow wave.
  function heightAt(x, z, seconds = time) {
    if (disposed) throw Error('Ocean has been disposed')
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(seconds)) throw RangeError('Invalid ocean probe')
    const y = sea.sample(x, z, seconds, scratch, sampleOpts).y
    const edge = fieldEdge(x, z, u.rect.value)
    const fh = edge > 0 ? field.sample(x, z, local).h * edge : 0
    return y + fh + bowWaveHeight(x, z, u.hull.value, u.plan.value, u.plan2.value, u.wake2.value.x)
  }
  // Fog colour toward a horizontal azimuth (for host materials).
  function horizonColour(dx, dz, out = [0, 0, 0]) {
    const l = Math.hypot(dx, dz) || 1
    const c = skyRadiance([dx / l, 0, dz / l], { horizon: o.horizon, zenith: o.zenith, light: [...o.sunlight, o.ambient], sun: [sun.x, sun.y, sun.z] })
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2]
    return out
  }
  function dispose() {
    if (disposed) return
    disposed = true
    for (const m of [mesh, sky, spray]) m.removeFromParent()
    quad.dispose();sprayGeometry.dispose();sky.geometry.dispose()
    free()
  }
  const index = geometry.index.count
  return {
    object: mesh, sky, spray, uniforms: u, optics: o, shaders,
    stats: {
      renderer: gpu ? 'webgpu' : 'webgl2',
      vertices: geometry.getAttribute('position').count, triangles: index / 3,
      waves:fields?(gpu?'webgpu':'cpu'):'analytic',
      get steps(){return fields?.sim.version??0},
      components:sea.table?.count??sea.spectrum.stats.bands.reduce((a,b)=>a+b.count,0),
      displaced:sea.table?.geometric??sea.stats().kept,
      fieldCells: field.columns * field.rows, fieldBytes: field.bytes, noiseBytes: noiseSize * noiseSize * 4,
      get uploads() { return uploads }
    },
    get time() { return time },
    update, uploadField, uploadSpray, heightAt, horizonColour, dispose
  }
}
