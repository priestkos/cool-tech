// Specialised water pass for a hull on a sheltered lake. The scene is
// rendered once into an opaque colour+depth target (and once mirrored),
// then once more to the output with a water plane whose material reads
// both. The plane keeps hardware MSAA at hull edges and the waterline;
// the material discards inside the hull, so a boat never fills with water.
//
// Native WebGPU uses wgslFn with the WGSL emitted from the same dialect
// source as the WebGL 2 ShaderMaterial. All host objects stay host-owned.
import {
  ClampToEdgeWrapping, DataTexture, DataUtils, DepthTexture, FloatType, HalfFloatType, LinearFilter, Mesh,
  NearestFilter, BufferAttribute, BufferGeometry, RedFormat, RenderTarget, RepeatWrapping, RGBAFormat, ShaderMaterial,
  UnsignedByteType, Vector2, Vector3, Vector4, Matrix4
} from 'three'
import { createWaterMirror } from '../mirror.js'
import { createWaterGrain } from '../microstructure.js'
import { bindingOrder, toGLSL, toWGSL } from './dialect.js'
import { skiffShape, waterSource, waterTextures, waterUniforms } from './surface.js'
import { selfWaveAmplitude } from './craft.js'
import { valueNoise } from './waves.js'

// Mesh pitch grows only outside the near field. Snapping its uniform centre
// to one fine cell keeps the near vertices fixed as the camera travels.
export function skiffGrid(step=.105, near=11, far=860) {
  if(!(step>=.04&&step<=.5&&near>=4&&near<24&&far>near&&far<5000))throw RangeError('Grid bounds')
  const rows=[0]
  for(let p=0;p<far;) {
    p += step + Math.max(0,p-near)*.079
    rows.push(p)
  }
  const axis=[...rows.slice(1).reverse().map(v=>-v),...rows], n=axis.length
  const gap = axis.map((v,i)=>Math.max(v-axis[Math.max(0,i-1)],axis[Math.min(n-1,i+1)]-v))
  const p=new Float32Array(3*n*n), indices=new Uint32Array(6*(n-1)*(n-1))
  let a=0
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    p[k*3]=axis[i]; p[k*3+1]=Math.max(gap[i],gap[j]); p[k*3+2]=axis[j]
    if(i===n-1||j===n-1)continue
    indices[a++]=k;indices[a++]=k+n;indices[a++]=k+1
    indices[a++]=k+1;indices[a++]=k+n;indices[a++]=k+n+1
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(p,3))
  g.setIndex(new BufferAttribute(indices,1))
  return g
}

/** Height map for terrain shadows: {minX,maxX,minZ,maxZ,width,height,data:Float32Array}. */
function landTexture(land) {
  const { width, height, data } = land
  const half = new Uint16Array(width * height)
  for (let i = 0; i < half.length; i++) half[i] = DataUtils.toHalfFloat(Math.max(-60, Math.min(60, data[i])))
  const tex = new DataTexture(half, width, height, RedFormat, HalfFloatType)
  tex.magFilter = tex.minFilter = LinearFilter
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping
  tex.generateMipmaps = false
  tex.needsUpdate = true
  tex.name = 'Skiff terrain heights'
  return tex
}

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer|import('three/webgpu').WebGPURenderer} o.renderer
 * @param {object} o.waves createWaves()
 * @param {object} o.hull createHullForm()
 * @param {object} o.wake createWake(); its `calm` flag also selects the quieter foam and sun path
 * @param {object} o.land terrain height samples (see landTexture)
 * @param {object} o.optics {absorb:[r,g,b] 1/m, scatter:[r,g,b], caustics, refraction}
 * @param {object} o.sky {sun:[x,y,z], sunColour, intensity, glow, zenith, horizon, ambient, fog:[r,g,b], density}
 * @param {number} [o.mirror] mirror resolution scale (0 disables)
 */
export async function createSkiffWater({ renderer, waves, hull, wake, land, optics, sky, mirror = 0.5 } = {}) {
  const gpu = !!renderer?.isWebGPURenderer
  if (!gpu && !renderer?.isWebGLRenderer) throw new TypeError('Expected a Three.js renderer')
  if (gpu) {
    await renderer.init()
    if (!renderer.backend?.isWebGPUBackend) throw new TypeError('For WebGL 2 use WebGLRenderer, not the compatibility backend')
  }
  if (!waves?.shader || !hull?.shader || !wake?.pack || !land?.data) throw new TypeError('Expected waves, hull, wake and land')
  const hdr = gpu || renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  const type = hdr ? HalfFloatType : UnsignedByteType
  const opaque = new RenderTarget(1, 1, { type, depthTexture: new DepthTexture(1, 1), minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false })
  opaque.texture.name = 'Skiff opaque colour'
  const reflection = mirror > 0 ? createWaterMirror(renderer, { type, filtered: false }) : null

  const foam = new DataTexture(wake.packed, wake.cells, wake.cells, RGBAFormat, UnsignedByteType)
  foam.wrapS = foam.wrapT = RepeatWrapping
  foam.magFilter = foam.minFilter = LinearFilter
  foam.generateMipmaps = false
  foam.needsUpdate = true
  foam.name = 'Skiff foam field'
  const trail = new DataTexture(wake.rings, wake.trail, 2, RGBAFormat, FloatType)
  trail.magFilter = trail.minFilter = NearestFilter
  trail.generateMipmaps = false
  trail.needsUpdate = true
  trail.name = 'Skiff wave trail'
  const ground = landTexture(land)

  const u = Object.fromEntries(waterUniforms.map(n => [n, new Vector4()]))
  u.uGrid = new Vector4()
  const grain = createWaterGrain()
  const images = { tColour: opaque.texture, tDepth: opaque.depthTexture, tMirror: opaque.texture, tFoam: foam, tTrail: trail, tLand: ground, tGrain: grain }
  const spec = { uniforms: waterUniforms, textures: waterTextures, entry: 'shadeWater',
    source: waterSource({waves,hull,calm:wake.calm}) }
  const shape = skiffShape({waves,hull,trail:wake.trail,interval:wake.interval,life:wake.life,calm:wake.calm})
  const step = .105

  let material, nodes = null
  if (gpu) {
    const [{ NodeMaterial }, tsl] = await Promise.all([import('three/webgpu'), import('three/tsl')])
    nodes = {}
    const pos = tsl.positionGeometry
    const lift = tsl.wgslFn(toWGSL(shape))(pos,...shape.uniforms.map(k=>tsl.uniform(u[k])),tsl.texture(trail)).toVar()
    const grid = tsl.uniform(u.uGrid)
    const displaced = tsl.vec3(pos.x.add(grid.x),lift.x,pos.z.add(grid.y)).toVar()
    const args = [tsl.varying(displaced,'vBoatWater'),tsl.varying(lift.yzw,'vBoatWaves')]
    for (const b of bindingOrder(spec)) {
      if (b.kind === 'uniform') args.push(tsl.uniform(u[b.name]))
      else if (b.kind === 'sampler') args.push(tsl.sampler(nodes[b.name]))
      else {
        const node = tsl.texture(images[b.name])
        node.getUniformHash = () => node.uuid
        nodes[b.name] = node
        args.push(node)
      }
    }
    material = new NodeMaterial()
    material.positionNode = displaced
    material.fragmentNode = tsl.wgslFn(toWGSL(spec))(...args)
  } else {
    const uniforms = {}
    for (const n of Object.keys(u)) uniforms[n] = { value: u[n] }
    for (const [n, tex] of Object.entries(images)) uniforms[n] = { value: tex }
    const vertexShader = toGLSL(shape) + `
varying vec3 vWorld;
varying vec3 vBoatWaves;
void main(){
  vec4 field = liftGrid(position);
  vWorld = vec3(position.x+uGrid.x,field.x,position.z+uGrid.y);
  vBoatWaves = field.yzw;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.0);
}`
    material = new ShaderMaterial({ uniforms, vertexShader,
      fragmentShader: toGLSL(spec) + '\nvarying vec3 vWorld;\nvarying vec3 vBoatWaves;\nvoid main() {\n  gl_FragColor = shadeWater(vWorld, vBoatWaves);\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n}' })
  }
  material.name = 'WateryJS skiff water'
  const mesh = new Mesh(skiffGrid(step), material)
  mesh.name = 'WateryJS skiff water'
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.castShadow = mesh.receiveShadow = false

  function bind(name, tex) {
    if (nodes) nodes[name].value = tex
    else material.uniforms[name].value = tex
  }
  function setOptics(o) {
    u.uAbsorb.set(...o.absorb, o.refraction ?? 0.06)
    u.uScatter.set(...o.scatter, o.caustics ?? 1)
  }
  function setSky(s) {
    const L = new Vector3(...s.sun).normalize()
    u.uSunDir.set(L.x, L.y, L.z, s.intensity)
    u.uSunCol.set(s.sunColour[0] * s.intensity, s.sunColour[1] * s.intensity, s.sunColour[2] * s.intensity, s.glow)
    u.uSkyZen.set(...s.zenith, u.uSkyZen.w)
    u.uSkyHor.set(...s.horizon, 0)
    u.uAmbient.set(...s.ambient, s.foamAmbient ?? 1.1)
    u.uFog.set(...s.fog, s.density)
  }
  setOptics(optics)
  setSky(sky)
  u.uLand.set(land.minX, land.minZ, 1 / (land.maxX - land.minX), 1 / (land.maxZ - land.minZ))

  const size = new Vector2(), inverse = new Matrix4()
  let frame = 0, uploaded = -1, ringUpload = -1, mirrored = false, disposed = false
  const lights=[],previousAuto=[],previousNeeds=[]
  /**
   * Pose of the hull object (world matrix whose origin is the hull frame at s = 0), speed in m/s.
   * `drive` shapes the motor water and the turn of a calm wake: {load 0…1,
   * motor angle, yaw rate, slip speed to starboard}. Without it the load follows the speed.
   */
  function boat(object, speed, { load = Math.min(.7, speed / 7), motor = 0, yaw = 0, slip = 0 } = {}) {
    if (!object) { u.uBoat.set(0, 0, 0, 0); return }
    object.updateWorldMatrix(true, false)
    inverse.copy(object.matrixWorld).invert()
    const e = inverse.elements
    u.uBoatA.set(e[0], e[4], e[8], e[12])
    u.uBoatB.set(e[1], e[5], e[9], e[13])
    u.uBoatC.set(e[2], e[6], e[10], e[14])
    u.uBoat.set(speed, selfWaveAmplitude(speed), u.uBoat.z, 1)
    const way = Math.max(1.5, speed), bound = (v, m) => Math.max(-m, Math.min(m, v))
    u.uDrive.set(bound(load, 1), motor, bound(yaw / way, .3), bound(slip / way, .35))
  }
  function camera(cam, seconds) {
    cam.updateMatrixWorld()
    const m = cam.matrixWorld.elements, p = cam.projectionMatrix.elements
    const fx = -m[8], fy = -m[9], fz = -m[10], fl = Math.hypot(fx, fy, fz)
    const rl = Math.hypot(m[0], m[1], m[2]), ul = Math.hypot(m[4], m[5], m[6])
    const target=renderer.getRenderTarget()
    if(target)size.set(target.width,target.height)
    else renderer.getDrawingBufferSize(size)
    const tanY = 1 / p[5]
    u.uCamPos.set(m[12], m[13], m[14], seconds)
    // The propeller water heaves about once a second.
    u.uBoat.z = valueNoise(seconds * 1.9, 9.1)
    u.uCamFwd.set(fx / fl, fy / fl, fz / fl, tanY)
    u.uCamRight.set(m[0] / rl, m[1] / rl, m[2] / rl, p[5] / p[0])
    u.uCamUp.set(m[4] / ul, m[5] / ul, m[6] / ul, 2 * tanY / Math.max(1, size.y))
    u.uProj.set(p[10], p[14], gpu ? 0 : 1, cam.far)
  }
  function rememberShadow(shadow) {
    const i=lights.length
    lights.push(shadow);previousAuto[i]=shadow.autoUpdate;previousNeeds[i]=shadow.needsUpdate
  }
  /**
   * Mirror, opaque and final passes for one camera. `overlay` is an object
   * without depth, like soft spray: the water would refract it as if it lay on
   * the bed, so it joins the final pass only.
   */
  function render(scene, cam, seconds, overlay = null) {
    if (disposed) throw new Error('Water disposed')
    if (!Number.isFinite(seconds)) throw new RangeError('Expected finite seconds')
    lights.length=0
    if(gpu)scene.traverse(o=>{if(o.isLight&&o.castShadow&&o.shadow)rememberShadow(o.shadow)})
    else rememberShadow(renderer.shadowMap)
    camera(cam, seconds)
    u.uGrid.set(Math.round(cam.position.x/step)*step,Math.round(cam.position.z/step)*step,step,0)
    const w = Math.max(1, size.x), h = Math.max(1, size.y)
    if (opaque.width !== w || opaque.height !== h) opaque.setSize(w, h)
    if ((wake.foamRevision??wake.version) !== uploaded) {
      wake.pack()
      foam.needsUpdate = true
      uploaded = wake.foamRevision??wake.version
    }
    if ((wake.ringRevision??wake.version) !== ringUpload) {
      trail.needsUpdate = true
      ringUpload = wake.ringRevision??wake.version
    }
    const win = wake.window
    u.uFoam.set(win.minX, win.minZ, win.size, 1 / win.size)
    if (!mesh.parent) scene.add(mesh)
    const overlaid = overlay?.visible
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear
    const face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0
    try {
      renderer.autoClear = true
      mesh.visible = false
      if (overlay) overlay.visible = false
      for(const s of lights){s.autoUpdate=false;s.needsUpdate=true}
      let tex = null
      if (reflection && cam.position.y > 0.05) tex = reflection.capture(scene, cam, 0, Math.max(1, Math.round(w * mirror)), Math.max(1, Math.round(h * mirror)))
      mirrored = !!tex
      if (tex) bind('tMirror', tex)
      u.uSkyZen.w = mirrored ? 1 : 0
      renderer.setRenderTarget(opaque)
      renderer.render(scene, cam)
      mesh.visible = true
      if (overlay) overlay.visible = overlaid
      renderer.setRenderTarget(previous,face,mip)
      renderer.render(scene, cam)
    } finally {
      mesh.visible = false
      if (overlay) overlay.visible = overlaid
      renderer.autoClear = autoClear
      for(let i=0;i<lights.length;i++){
        lights[i].autoUpdate=previousAuto[i];lights[i].needsUpdate=previousNeeds[i]
      }
      lights.length=0
      renderer.setRenderTarget(previous,face,mip)
    }
    frame++
  }
  function dispose() {
    if (disposed) return
    disposed = true
    mesh.removeFromParent()
    mesh.geometry.dispose()
    material.dispose()
    opaque.dispose()
    reflection?.dispose()
    foam.dispose(); trail.dispose(); ground.dispose(); grain.dispose()
  }
  return {
    mesh, uniforms: u, render, boat, setOptics, setSky, dispose,
    get stats() {
      return { renderer: gpu ? 'webgpu' : 'webgl2', hdr, mirrored, frame, width: opaque.width, height: opaque.height,
        foamCells: wake.cells, trail: wake.trail, wakeBytes: wake.bytes, disposed }
    }
  }
}
