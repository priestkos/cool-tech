import {
  DataTexture, RedFormat, RGFormat, DepthTexture, Frustum, HalfFloatType, LinearFilter, Matrix3, Matrix4, OrthographicCamera,
  RenderTarget, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector4
} from 'three'
import { detailedBands, waterBands } from './spectrum.js'
import { bakeWaveAtlas } from './wave-compute.js'
import { bandTimes, inputs, vertexShader, cameraFragment } from './pass.js'
import { foamCells, fieldTexture, makeTextures, still } from './textures.js'
import { waveTime, waveHeight, zeroTime } from './wave-height.js'
import { currentDepth, sampleCurrent } from './current.js'
import { sedimentTrace } from './sediment.js'
import { headFor, sampleHead } from './stone-head.js'

import { bodyAt, patchHeight, waterBodies } from './bodies.js'
import { createWakeField } from './wake-field.js'
import { wakePeriods, wakeSchedule } from './shedding.js'
import { hollowLimit, memoryBins } from './shore-memory.js'
import { createShoreGrid } from './shore-grid.js'
import { createSurfaceSet } from './surface-set.js'
import { createFoamDrift } from './foam-drift.js'
import { createDynamics } from './dynamics.js'
import { sheetTarget } from './sheet.js'
import { airCount } from './entrainment.js'
import { createLightField } from './light-field.js'
import { createInterface } from './interface.js'
import { checkAttachments } from './attachments.js'
import { createWaterMirror } from './mirror.js'
import { createDepthResolve } from './depth-resolve.js'
import { compileAhead, compileShadow } from './compile.js'
import { contactLimit, contactRate, createContactField, createContacts, wetTexture } from './contact.js'
import { extinction, lightBend, packShades, reflectance, sunEntry, sunFocus, sunOpen } from './transit.js'

const diagnostics = ['final','height','normal','flow','reflection','receiver','depth','caustics','foam','fresnel','silt','waterline','shore','drift','source','wetness','vorticity','contact',
  'confidence','path','receiverId']
const defaults = {
  level: 0, current: [0, 0], wind: 0.26, rain: 0, flow: 1, waves: 1, caustics: 1.45,
  tint: [0.018, 0.112, 0.087], density: 0.28, haze: 0.005, reflections: true,
  sun: [0.27, 0.62, -0.73], sunlight: [1, 0.91, 0.74], intensity: 1,
  horizon: [0.82, 1.07, 1.23], zenith: [0.15, 0.39, 0.77], environment: null, environmentIntensity: 1,
  foamDrift: 0, surfaceSpeed: .34, causticSpeed: .24, scattering: 1, lightField: 0, crossing: 0, airProbe: null, bank: null, shoreFoam: 1, runup: 1,
  wetSand: false, dynamics: 0, field: null, survey: null, sheet: null, sheetOnly: false, resolution: 1, bodies: null, mirror: 0, reflected: null, debug: 'final', sediment: 0,
  stream: 1, memory: null, ice: null, weatherField: null, wakePeriod: 20, network:null, originXZ:[0,0],
  // W03: analytic sun occluders, direct share of opaque radiance, insets.
  shades: null, directShare: .6, inspect: null, particleScale: 1
}
const ranges = {
  particleScale: [.25,4], environmentIntensity: [.01,8],
  level: [-Infinity, Infinity], density: [0, 100], wind: [0, 2], rain: [0, 1], stream: [0, 1], wakePeriod: [20, 60], directShare: [0, 1],
  flow: [0, 4], waves: [0, 4], caustics: [0, 10], haze: [0, 1], intensity: [0, 16],
  foamDrift: [0,4096], surfaceSpeed: [0,2], causticSpeed: [0,2], scattering: [0,3], lightField: [0,768], crossing: [0,.45], shoreFoam: [0,2], runup: [0,2], dynamics: [0, 768], resolution: [0.125, 2], mirror: [0, 1], sediment: [0, 1]
}
function validate(values) {
  for (const [k, v] of Object.entries(values)) {
    if (!Object.hasOwn(defaults, k)) throw new TypeError('Unknown water setting: ' + k)
    if (Object.hasOwn(ranges, k)) {
      const [lo, hi] = ranges[k]
      if (!Number.isFinite(v) || v < lo || v > hi || (k==='foamDrift' && !Number.isInteger(v)) || (k==='lightField' && v!==0 && (v<64 || !Number.isInteger(v))) ||
          (k==='wakePeriod' && !wakePeriods.includes(v))) throw new RangeError('Invalid ' + k)
    } else if (k === 'shades') {
      packShades(v)
    } else if (k === 'inspect') {
      if (v != null && (!Array.isArray(v) || v.length < 1 || v.length > 3 || !v.every(d => diagnostics.includes(d) && d !== 'final' && d !== 'wetness')))
        throw new TypeError('Expected one to three inset diagnostics')
    } else if (k === 'memory') {
      if (v != null && (typeof v.summary !== 'function' || !(v.bins?.ages?.length === memoryBins) ||
          !Array.isArray(v.hollows) || !(v.drying > 0) || !(v.capillary > 0))) throw new TypeError('Expected a shore memory')
    } else if (Array.isArray(defaults[k])) {
      if (!v || v.length !== defaults[k].length || !Array.from(v).every(Number.isFinite) ||
          (k === 'sun' && Math.hypot(...v) < 1e-8)) throw new TypeError('Invalid ' + k)
    } else if (k === 'environment' && v != null && (!v.isTexture || v.isCubeTexture || v.isDataArrayTexture)) {
      throw new TypeError('Expected an equirectangular texture')
    } else if (k === 'bank' && v != null && (!(v.data instanceof Uint8Array) ||
        ![v.width,v.height].every(n=>Number.isInteger(n) && n>=2 && n<=4096) ||
        v.data.length!==v.width*v.height*4 || ![v.minX,v.maxX,v.minZ,v.maxZ].every(Number.isFinite) ||
        v.minX>=v.maxX || v.minZ>=v.maxZ)) {
      throw new TypeError('Expected a shore field')
    } else if (k === 'airProbe' && v != null && !v.isRenderTargetTexture) {
      throw new TypeError('Expected a rendered air probe')
    } else if (k === 'reflected' && v != null && !v.isRenderTargetTexture) {
      throw new TypeError('Expected a linear mirror render texture')
    } else if (k === 'debug' && !diagnostics.includes(v)) {
      throw new RangeError('Unknown water diagnostic')
    } else if (k === 'survey' && v != null && (!v.target?.depthTexture?.isDepthTexture ||
        !v.target.texture?.isTexture || ![v.minX,v.maxX,v.minZ,v.maxZ,v.depth,v.level].every(Number.isFinite) ||
        v.minX>=v.maxX || v.minZ>=v.maxZ || v.depth<=0)) {
      throw new TypeError('Expected a bed survey')
    } else if (k === 'sheet' && v != null && (!v.scene?.isScene || typeof v.update !== 'function')) {
      throw new TypeError('Expected a water sheet')
    } else if(k==='network'&&v!=null&&!['query','advance','createView'].every(name=>typeof v[name]==='function')){
      throw new TypeError('Expected a water network')
    } else if (k === 'ice' && v!=null && (typeof v.update!=='function'||typeof v.query!=='function')) {
      throw new TypeError('Expected an ice edge')
    } else if(k==='weatherField'&&v!=null&&(!v.box||!['set','advance','texture','sample'].every(name=>typeof v[name]==='function'))){
      throw new TypeError('Expected a local weather field')
    } else if ((k === 'reflections' || k === 'sheetOnly' || k === 'wetSand') && typeof v !== 'boolean') throw new TypeError('Expected a boolean')
  }
}
function checkCamera(camera) {
  if (!camera?.isPerspectiveCamera || camera.isArrayCamera || !(camera.near > 0) ||
      !(camera.near < camera.far) || !Number.isFinite(camera.far)) {
    throw new TypeError('Use a perspective camera with finite near and far planes')
  }
}
function checkClock(t) {
  if (!Number.isFinite(t)) throw new RangeError('Expected finite elapsed seconds')
}

const slots = ['waHitA', 'waHitB', 'waHitC', 'waHitD', 'waHitE', 'waHitF']

/**
 * Create a water composite for analytical or rasterized surfaces, in metres in a Y-up scene.
 * Host textures, the renderer and all external targets remain caller-owned.
 * See docs/rendering.md for units, integration order and depth requirements.
 */
export async function createWater({
  renderer, seed = 0, detail = false, samples = 0, backend = 'auto', signal, onProgress, ...settings
} = {}) {
  if (!renderer?.isWebGPURenderer && !renderer?.isWebGLRenderer) throw new TypeError('Expected a Three.js renderer')
  if (typeof detail !== 'boolean') throw new TypeError('Expected boolean detail')
  if (samples !== 0 && samples !== 4) throw new RangeError('Expected 0 or 4 samples')
  validate(settings)
  signal?.throwIfAborted()
  const gpu = !!renderer.isWebGPURenderer
  if (gpu) await renderer.init()
  if (gpu && !renderer.backend?.isWebGPUBackend) {
    throw new TypeError('For WebGL 2, use WebGLRenderer instead of the WebGPU compatibility backend')
  }
  if (renderer.logarithmicDepthBuffer || renderer.capabilities?.logarithmicDepthBuffer) {
    throw new TypeError('Logarithmic depth is not supported')
  }
  waterBodies(settings.bodies)
  const [atlas, native] = await Promise.all([
    bakeWaveAtlas({ seed, bands:detail ? detailedBands : waterBands, backend, signal, onProgress, device: renderer.backend?.device }),
    gpu ? import('./gpu.js') : null,
    settings.sheet?.prepareRunout?.(renderer,signal)
  ])
  signal?.throwIfAborted()
  const hdr = gpu || renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  const target = new RenderTarget(1, 1, {
    samples, type: hdr ? HalfFloatType : UnsignedByteType, depthTexture: new DepthTexture(1, 1),
    minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false
  })
  target.texture.name = 'WateryJS opaque colour'
  target.depthTexture.name = 'WateryJS opaque depth'
  // Three resolves colour on both backends and depth on WebGL 2 only. WebGPU
  // hands back depth with samples, which the surface shader cannot read.
  const flat = gpu && samples ? createDepthResolve(native, target.depthTexture) : null
  const opaque = flat ? { texture: target.texture, depthTexture: flat.texture, get width() { return target.width }, get height() { return target.height } } : target
  const images = makeTextures(atlas, seed)
  const u = {
    waRays: { value: target.texture }, waBubbles: { value: images.sky }, waBank: { value: images.sky }, waAirProbe: { value: target.texture },
    waHistory: { value: target.texture },
    waBed: { value: target.texture }, waBedDepth: { value: opaque.depthTexture },
    waSheet: { value: target.texture }, waSheetDepth: { value: opaque.depthTexture },
    waColour: { value: target.texture }, waDepth: { value: opaque.depthTexture },
    waEnv: { value: images.sky }, waMirror: { value: target.texture }, waField: { value: null },
    waNoise: { value: images.phase }, waAtlas: { value: images.waves }
  }
  for (const [key, type] of Object.entries(inputs)) {
    u[key] = { value: type === 'mat3' ? new Matrix3() : new Vector4() }
  }
  u.waTiles.value.set(1/atlas.bands[0].length,1/atlas.bands[1].length,detail?1/atlas.bands[2].length:0,0)
  const size = new Vector2(), axes = new Matrix4()
  const camera2d = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const screen = new Scene()
  const events = slots.map(() => ({ time: -Infinity, x: 0, z: 0, strength: 0, silt:0, vx:0, vz:0, radius:.085 }))
  const lifts=slots.map((_,i)=>u['waLift'+i].value)
  let disposed = false, drawing = false, warming = null, cursor = 0, time = 0, frame = 0, surface
  const cfg = { ...defaults }
  // `run` is cfg with the gated current (flow × stream). The stream gate
  // scales every velocity without re-baking paths, and the vortex and
  // foam schedules follow a flow clock that stands still with the stream.
  const run = { ...defaults }
  let flowLost = 0, flowLast, timedWake = null
  const flowTime = seconds => seconds - flowLost
  const origin={...zeroTime}, clock={...zeroTime}
  let clockActive=false
  let wake,wakeTarget,baseField
  let drift, rays, boundary, bankMap, bankGrid, head = null, dynamics, mirror, layer, rear, bodies = null
  let views=new WeakMap(),view=null
  const frustum=new Frustum(), matrix=new Matrix4()
  const viewOptions={origin:null,planes:frustum.planes,far:0}
  const localBody={},localCurrent={},cameraBody={},columnBody={},queryBody={},sampleBody={}
  const cutBody={},cutGrid=[u.waCut0,u.waCut1,u.waCut2,u.waCut3]
  // The lens can straddle the lower face of a jet or curl and its roof.
  // Sample the actual clipping plane rather than extrapolating one
  // horizontal level through a fold. A one-sided cut costs no extra pass.
  function cutSheet(probe,near,v,p,t,runout=false){
    const span=near*(1+(1+Math.abs(p[8]))/p[0]+(1+Math.abs(p[9]))/p[5])
    // The cascade provides a slope-corrected distance. The breaker
    // measures a vertical chord which can grow arbitrarily steep.
    if(!runout){
      const gap=Math.abs(probe.gap)
      if(cfg.sheet.overturn?gap>span*6&&probe.layers<=1:gap>span*1.35)return
    }
    const clamp=Math.max(.006,near*.72)
    let min=Infinity,max=-Infinity
    for(let j=0;j<4;j++){
      const dy=near*(2*j/3-1+p[9])/p[5]
      for(let i=0;i<4;i++){
        const dx=near*(2*i/3-1+p[8])/p[0]
        const x=v[12]+dx*v[0]+dy*v[4]-near*v[8]
        const y=v[13]+dx*v[1]+dy*v[5]-near*v[9]
        const z=v[14]+dx*v[2]+dy*v[6]-near*v[10]
        const hit=(runout?cfg.sheet.zone:cfg.sheet).columnAt(x,y,z,t,cutBody)
        const gap=runout?y-hit.height:Math.min(clamp,Math.max(-clamp,hit.gap))
        min=Math.min(min,gap);max=Math.max(max,gap)
        cutGrid[j].value.setComponent(i,gap)
      }
    }
    if(runout)u.waSection.value.set(0,0,near,3)
    else if(min>0||max<0)u.waMedium.value.y=Number(max<0)
    else u.waSection.value.set(0,0,near,2)
  }
  // Classify a lens over shallow swash from the solver texture itself.
  // Only the transition strip needs samples of the approaching waves.
  function cutSwash(wash,near,v,p,t){
    if(wash?.backend!=='webgpu'||cfg.bank||!cfg.sheet.zone)return false
    const [left,start,scaleX,scaleZ]=wash.box
    const x=(v[12]-left)*scaleX,z=(v[14]-start)*scaleZ
    const span=near*(1+(1+Math.abs(p[8]))/p[0]+(1+Math.abs(p[9]))/p[5])
    const edge=Math.min(x,1-x)
    if(edge<=-span*scaleX||z<=-span*scaleZ||z>=1+span*scaleZ)return false
    const {bottom,level}=cfg.sheet.zone
    for(let i=0;i<4;i++){
      const dx=near*(2*(i%2)-1+p[8])/p[0],dy=near*(2*(i>>1)-1+p[9])/p[5]
      const px=v[12]+dx*v[0]+dy*v[4]-near*v[8]
      const pz=v[14]+dx*v[2]+dy*v[6]-near*v[10]
      u.waCutBed.value.setComponent(i,bottom(px,pz))
    }
    u.waMedium.value.x=level
    if(edge>=.095+span*scaleX&&z>=.14+span*scaleZ&&z<=.92-span*scaleZ)
      u.waSection.value.set(0,0,near,4)
    else cutSheet(null,near,v,p,t,true)
    return true
  }
  let shadePack = null, sunTransmission = 1
  const trail = new Vector2(), sampleFlow = {}
  let tracking = false, carry = 0, filteredMirror = false
  // Moving contacts. The registry evaluates hull motion against the
  // undisturbed current; the GPU map exists only while bodies are in use.
  const contacts = createContacts((x,z,out,seconds)=>current(x,z,out,seconds))
  let touchField = null, cpuTick, contactCells = 320
  const touch = { contacts, get field() { return touchField } }
  const hullBody = slotsOf('waBody'), hullMove = slotsOf('waMove')
  function slotsOf(name) { return Array.from({length:contactLimit},(_,i)=>u[name+i].value) }

  function alive() {
    if (disposed) throw new Error('Water has been disposed')
  }
  function bindBodies(zones){
    bodies=zones
    u.waOptions.value.x=zones?.length??-1
    u.waReservoirDepth.value.set(0,0,0,0)
    for(let i=0;i<(zones?.length??0);i++){
      const b=zones[i]
      if(b.depth>0)u.waReservoirDepth.value.setComponent(i,b.depth)
      u['waBox'+i].value.set(b.cx,b.cz,b.rx,b.rz)
      u['waPlane'+i].value.set(b.offset,b.sx,b.sz,Number(b.ellipse))
      u['waCurrent'+i].value.set(b.vx,b.vz,b.cos,b.sin)
    }
  }
  function selectBodies(camera){
    if(!cfg.network)return
    view=views.get(camera)
    if(!view){view=cfg.network.createView();views.set(camera,view)}
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
    viewOptions.origin=cfg.originXZ;viewOptions.far=camera.far
    const m=camera.matrixWorld.elements
    bindBodies(view.select(m[12],m[13],m[14],viewOptions))
  }
  // Queries cover the complete index, including bodies culled in the
  // previous camera. Coordinates supplied by the host are always local.
  function locate(x,z,out,y=Infinity){
    if(cfg.network)return cfg.network.query(x+cfg.originXZ[0],z+cfg.originXZ[1],out,y)
    let b=null,level=bodies?-Infinity:cfg.level
    if(bodies)for(const p of bodies){
      const h=patchHeight(p,x,z,cfg.level)
      if(h>level){level=h;b=p}
    }
    out.height=out.level=level;out.valid=Number.isFinite(level)
    out.body=b?.index??(bodies?-1:0);out.bodyId=b?.id??(bodies?null:0)
    out.sx=b?.sx??0;out.sz=b?.sz??0;out.vx=b?.vx??0;out.vz=b?.vz??0
    out.vy=out.sx*out.vx+out.sz*out.vz
    out.wet=out.valid&&(y===Infinity||y<level);out.layers=Number(out.valid)
    out.floor=-Infinity;out.ceiling=out.wet?level:Infinity;out.depth=null
    return out
  }
  function levelAt(x,z){
    alive()
    return cfg.network?locate(x,z,localBody).height:bodyAt(bodies,x,z,cfg.level)
  }
  // Use the same ownership rule for the lens, collision, flow and
  // height probes. The local approach mesh overlaps its feeding reach.
  function profileAt(x,z){
    const sheet=cfg.sheet
    return !!sheet?.columnAt&&(cfg.sheetOnly||!sheet.local||
      !cfg.network?.supplies?.(sheet.spill,x+cfg.originXZ[0],z+cfg.originXZ[1]))
  }
  function set(changes) {
    alive()
    validate(changes)
    // Fail before detaching the old field or mutating host-owned bindings.
    changes.sheet?.runout?.assertRenderer?.(renderer)
    const network=Object.hasOwn(changes,'network')?changes.network:cfg.network
    const definition=Object.hasOwn(changes,'bodies')?changes.bodies:cfg.bodies
    if(network&&(definition!=null||(changes.level??cfg.level)!==0))
      throw new RangeError('Network reservoirs own their levels and footprints')
    const zones=network?(network===cfg.network?bodies:[]):
      Object.hasOwn(changes,'bodies')||cfg.network?waterBodies(definition):bodies
    const field = (Object.hasOwn(changes, 'field') ? changes.field : cfg.field) ?? still
    const cells = changes.dynamics ?? cfg.dynamics
    if (cells && (!hdr || !Number.isInteger(cells) || cells<32 || field===still))
      throw new RangeError('Dynamics needs HDR, a current map and 32–768 cells')
    rays?.invalidate()
    const replacing = !u.waField.value || field !== (cfg.field ?? still)
    const map = replacing ? fieldTexture(field) : null
    const changedFlow=replacing || ['bank','flow','wakePeriod'].some(k=>Object.hasOwn(changes,k)&&changes[k]!==cfg[k]) ||
        (changes.current && (changes.current[0]!==cfg.current[0]||changes.current[1]!==cfg.current[1]))
    if(changedFlow){
      wakeTarget?.dispose()
      wakeTarget=undefined
      touchField?.dispose()
      touchField=null
      u.waField.value=baseField
    }
    if(changedFlow || (changes.foamDrift??cfg.foamDrift)!==cfg.foamDrift){
      drift?.dispose()
      drift=undefined
    }
    if(changes.sheet?.chart>1.5){
      images.cells??=foamCells(seed)
      u.waBubbles.value=images.cells
    }
    const shore=Object.hasOwn(changes,'bank')?changes.bank:cfg.bank,level=headFor(field,shore)
    if (shore !== cfg.bank || level !== head) {
      const field=shore
      head=level
      u.waRest.value.x=head?.25/shore.height:0
      bankMap?.dispose();bankGrid?.dispose()
      bankMap=bankGrid=null
      u.waBankBounds.value.set(0,0,0,0)
      if(field) {
        images.cells ??= foamCells(seed)
        u.waBubbles.value=images.cells
        bankGrid=createShoreGrid(field,native,renderer.backend?.device?.limits.maxTextureDimension2D)
        if(!bankGrid){
          // The head of fixed stones rides below the contour. A separate
          // map would cost a texture binding, which WebGL 2 is short of.
          let pages=field.data
          if(head){
            pages=new Uint8Array(2*field.data.length)
            pages.set(field.data);pages.set(head.data,field.data.length)
          }
          bankMap=new DataTexture(pages,field.width,head?2*field.height:field.height)
          bankMap.magFilter=bankMap.minFilter=LinearFilter
          bankMap.needsUpdate=true
        }
        const dx=(field.maxX-field.minX)/(field.width-1),dz=(field.maxZ-field.minZ)/(field.height-1)
        u.waBankBounds.value.set(field.minX-.5*dx,field.minZ-.5*dz,1/(dx*field.width),1/(dz*field.height))
      }
      u.waBank.value=bankGrid?.texture ?? bankMap ?? images.sky
    }
    if (cells !== cfg.dynamics || field !== (cfg.field ?? still)) {
      dynamics?.dispose()
      dynamics = null
    }
    if (replacing) {
      baseField?.dispose()
      baseField=map
      u.waField.value = map
      const { minX, minZ, maxX, maxZ, width, height, range } = field
      u.waBounds.value.set(minX, minZ, 1 / (maxX - minX), 1 / (maxZ - minZ))
      u.waMap.value.set(0.5 / width, 0.5 / height, range, 1)
    }
    if(clockActive && ((changes.surfaceSpeed??cfg.surfaceSpeed)!==cfg.surfaceSpeed ||
        (changes.causticSpeed??cfg.causticSpeed)!==cfg.causticSpeed)) {
      Object.assign(origin,clock)
    }
    if(network!==cfg.network){views=new WeakMap();view=null}
    for (const [key, value] of Object.entries(changes)) {
      cfg[key] = Array.isArray(defaults[key]) ? Array.from(value) : value
    }
    Object.assign(run, cfg)
    // A standalone sheet can borrow the unused bank slot for weather.
    // Keep the entire pass within WebGPU's base sampled texture limit.
    run.weatherField=(cfg.sheet?(cfg.sheet.runout||cfg.bank):cfg.foamDrift&&cfg.bank&&cfg.shoreFoam)?null:cfg.weatherField
    run.flow = cfg.flow * cfg.stream
    if (Object.hasOwn(changes,'memory')) memoryVersion = -2
    // On a staged WebGPU bank, materialize CPU bytes only if requested.
    if (cfg.bank?.select && (Object.hasOwn(changes,'level') || Object.hasOwn(changes,'bank')) &&
        cfg.bank.select(cfg.level,!!bankGrid)&&bankMap)bankMap.needsUpdate=true
    if(changedFlow){
      wake=hdr?wakeSchedule({field:cfg.field,bank:cfg.bank,flow:cfg.flow,current:cfg.current,seed,period:cfg.wakePeriod}):null
      const source=wake
      timedWake=source&&{period:source.period,perturb:(x,z,s,v)=>source.perturb(x,z,flowTime(s),v)}
    }
    if(zones!==bodies)bindBodies(zones)
    u.waOptions.value.set(bodies?.length ?? -1,diagnostics.indexOf(cfg.debug),0,cfg.sediment)
    if (cfg.dynamics && !dynamics) {
      let wet
      if(field.mobility){
        const data=new Uint8Array(field.width*field.height*2)
        for(let i=0;i<field.mobility.length;i++){
          data[2*i]=field.depth?.[i]??255
          data[2*i+1]=field.mobility[i]
        }
        wet=new DataTexture(data,field.width,field.height,RGFormat)
      }else wet=field.depth ? new DataTexture(field.depth,field.width,field.height,RedFormat) :
        new DataTexture(new Uint8Array([255]),1,1,RedFormat)
      wet.minFilter=wet.magFilter=LinearFilter
      wet.needsUpdate=true
      dynamics=createDynamics(native,u,wet,field,cfg.dynamics,touch)
    }
    const bed = cfg.survey
    if (bed) u.waSurvey.value.set(bed.minX,bed.minZ,1/(bed.maxX-bed.minX),1/(bed.maxZ-bed.minZ))
    u.waVolume.value.set(bed?.depth ?? 0,bed?.level ?? 0,Number(cfg.wetSand),cfg.scattering)
    const swash=cfg.sheet?.runout
    u.waWashBox.value.set(0,0,0,0)
    if(!cfg.bank){
      u.waBank.value=swash?.texture??images.sky
      if(swash)u.waWashBox.value.fromArray(swash.box)
    }
    u.waMap.value.w = run.flow
    u.waRest.value.y=head?head.peak*run.flow**2:0
    u.waRest.value.z=head?head.slope*run.flow**2:0
    u.waRest.value.w=head?.breath??1
    u.waEnv.value = cfg.environment ?? images.sky
    u.waMotion.value.set(...cfg.current, cfg.wind, cfg.rain)
    u.waTone.value.set(...cfg.tint, cfg.density)
    u.waSky.value.set(...cfg.horizon, cfg.environment ? cfg.environmentIntensity : 0)
    u.waSun.value.set(...cfg.sun, 0).normalize().w = cfg.intensity
    u.waLight.value.set(...cfg.sunlight, 0)
    u.waAir.value.set(...cfg.zenith, cfg.haze)
    u.waOpt.value.set(cfg.reflections ? 1 : 0, cfg.waves, cfg.caustics, 0)
    // Optical transit: occluders as centre/half axes, the direct share and
    // the Fresnel transmission of the sun at the mean plane.
    shadePack = packShades(cfg.shades)
    const occluders = [[u.waOccC0, u.waOccU0, u.waOccV0], [u.waOccC1, u.waOccU1, u.waOccV1]]
    occluders.forEach(([c, a, b], i) => {
      const s = shadePack?.[i]
      if (s) { c.value.set(...s.c, cfg.directShare); a.value.set(...s.u, 1); b.value.set(...s.v, 0) }
      else { c.value.set(0, 0, 0, cfg.directShare); a.value.set(1, 0, 0, 0); b.value.set(0, 0, 1, 0) }
    })
    sunTransmission = 1 - reflectance(u.waSun.value.y)
    u.waTransit.value.set(cfg.directShare, sunTransmission, cfg.particleScale, samples ? 1 : 0)
    // Slot 0 is the rightmost panel: the first listed diagnostic reads leftmost.
    const panels = (cfg.inspect ?? []).slice().reverse()
    u.waInspect.value.set(...[0, 1, 2].map(i => panels[i] ? diagnostics.indexOf(panels[i]) : -1), panels.length ? .2 : 0)
  }
  function disturb(x, z, strength = 1, seconds = time, {silt=1,vx=0,vz=0,radius=.085,floor=cfg.level}={}) {
    alive()
    if (![x, z, strength, seconds].every(Number.isFinite) || strength < 0 || strength > 4) {
      throw new RangeError('Expected an impact at finite coordinates and time, strength 0–4')
    }
    if(![silt,vx,vz,radius,floor].every(Number.isFinite)||silt<0||silt>1||radius<=0)
      throw RangeError('Invalid disturbance material')
    Object.assign(events[cursor], { x, z, strength, time: seconds, applied:false,silt,vx,vz,radius,floor })
    cursor = (cursor + 1) % events.length
  }
  function clear() {
    alive()
    run.weatherField?.reset()
    for (const impact of events) impact.time = -Infinity
    cursor = 0
    clockActive=false
    Object.assign(origin,zeroTime)
    dynamics?.clear()
    contacts.clear()
    touchField?.clear()
    cpuTick = undefined
    flowLost = 0
    flowLast = undefined
    rays?.invalidate()
    tracking = false
    carry = 0
  }
  // Undisturbed current (map, flow scale and vortex shedding), m/s.
  function current(x, z, out, seconds, interval) {
    const v = sampleCurrent(cfg.field ?? still, x, z, out)
    v.x = cfg.current[0] + run.flow * v.x
    v.z = cfg.current[1] + run.flow * v.z
    if(bodies){
      // A probe below an elevated reach must keep the lower current.
      const c=interval??locate(x,z,localCurrent)
      if(!c.valid){v.x=v.z=v.foam=0;return v}
      v.x+=c.vx;v.z+=c.vz
    }
    // The vortex velocity was baked at full flow; the gate scales it too.
    if(wake&&!cfg.sheet&&!bodies&&cfg.stream===1)wake.perturb(x,z,flowTime(seconds),v)
    else if(wake&&!cfg.sheet&&!bodies&&cfg.stream>0){
      const bx=v.x,bz=v.z
      wake.perturb(x,z,flowTime(seconds),v)
      v.x=bx+(v.x-bx)*cfg.stream
      v.z=bz+(v.z-bz)*cfg.stream
    }
    v.foam = Math.min(1, run.flow * v.foam)
    return v
  }
  /**
   * Persistent moving contact in metres: {x, z, radius, depth} where radius
   * is the waterline radius and depth the immersed depth. Pass null to lift
   * the body out over 0.3 s. Ids persist until released; at most four.
   */
  function contact(id, state, seconds = time) {
    alive()
    contacts.set(id, state, seconds)
  }
  // Fixed-step state shared by every camera of a tick: vortex current,
  // contact momentum and the local wave solver. No camera is involved.
  function simulate(seconds) {
    bankGrid?.update(renderer,camera2d)
    run.weatherField?.advance(seconds)
    // Flow clock: time the gated stream has actually carried things.
    if (flowLast !== undefined && seconds > flowLast && seconds - flowLast <= .25) flowLost += (seconds - flowLast) * (1 - cfg.stream)
    if (flowLast === undefined || seconds !== flowLast) flowLast = seconds
    const flowing = !cfg.sheet && !bodies
    const touching = contacts.live || !!touchField?.running
    if (flowing && touching && hdr && cfg.field && baseField) {
      touchField ??= createContactField(native, baseField, wetTexture(cfg.field), cfg.field, contactCells, contacts)
      touchField.advance(renderer, camera2d, seconds, run)
    } else if (contacts.live) {
      // Without a float target the bodies still move the CPU state and the
      // analytic blockage; no momentum map is kept (see stats.contact).
      const now = Math.floor(seconds * contactRate + 1e-6)
      const start = cpuTick === undefined || now < cpuTick || now - cpuTick > 6 ? now : cpuTick + 1
      for (let tick = start; tick <= now; tick++) contacts.advance(tick / contactRate)
      cpuTick = now
    }
    if((wake || touching && hdr) && flowing && cfg.field && baseField){
      wakeTarget??=createWakeField(native,baseField,u.waBank,cfg.field,wake,cfg,touch,u.waRest.value.x)
      u.waField.value=wakeTarget.project(renderer,camera2d,seconds,flowTime(seconds))
    }else u.waField.value=baseField
    if (dynamics) dynamics.advance(renderer,camera2d,seconds,events,run)
    else {
      u.waDynamics.value.set(0,0,0,0)
      u.waHistory.value=target.texture
    }
    const live = flowing && contacts.live ? contacts.state(seconds) : 0
    u.waTouch.value.set(0,0,0,0)
    for (let i = 0; i < contactLimit; i++) {
      hullBody[i].fromArray(contacts.body, 4*i)
      hullMove[i].fromArray(contacts.move, 4*i)
      if (!live) hullMove[i].w = 0
      else if(hullMove[i].w>0)u.waTouch.value.x=i+1
    }
  }
  // Sample an actor path by metres, not by render frames. Teleports and
  // dry gaps break the trail. Keep at most six live pulses per surface.
  function wade(x,z,seconds,strength=0.82) {
    alive()
    checkClock(seconds)
    if (![x,z,strength].every(Number.isFinite) || strength<0 || strength>4)
      throw new RangeError('Invalid wading sample')
    const dx=x-trail.x, dz=z-trail.y, distance=Math.hypot(dx,dz)
    if (!tracking || distance>2 || !strength || !Number.isFinite(levelAt(x,z))) {
      tracking = strength>0 && Number.isFinite(levelAt(x,z))
      carry = 0
    } else if (distance>0) {
      for (let d=0.23-carry; d<=distance; d+=0.23) {
        const f=d/distance
        disturb(trail.x+dx*f,trail.y+dz*f,strength,seconds)
      }
      carry = (carry+distance)%0.23
    }
    trail.set(x,z)
  }
  // Copy the host-owned shore memory into uniforms. It is read only; the
  // host advances it with its own level history (see shore-memory.js).
  const shoreAges = [u.waShore0.value,u.waShore1.value,u.waShore2.value,u.waShore3.value]
  const hollowShape = Array.from({length:hollowLimit},(_,i)=>u['waHollow'+i].value)
  const hollowWater = Array.from({length:hollowLimit},(_,i)=>u['waHollowLevel'+i].value)
  let memoryVersion = -1
  function remember() {
    const memory = cfg.bank && !cfg.sheet && !bodies ? cfg.memory : null
    if (!memory) {
      if (memoryVersion !== -1) {
        u.waShoreState.value.set(0,0,0,0)
        for (const w of hollowWater) w.z = 0
        memoryVersion = -1
      }
      return
    }
    const s = memory.summary()
    if (s.version === memoryVersion) return
    memoryVersion = s.version
    const ages = memory.bins.ages
    for (let b = 0; b < memoryBins; b++) shoreAges[b>>2].setComponent(b&3, ages[b])
    u.waShoreRange.value.set(memory.bins.min, 1/memory.bins.step, s.reach, memory.drying)
    u.waShoreState.value.set(1, memory.capillary, s.hollows, s.level)
    for (let i = 0; i < hollowLimit; i++) {
      const h = memory.hollows[i]
      if (i < s.hollows) {
        hollowShape[i].set(h.cx, h.cz, 1/h.rx, 1/h.rz)
        hollowWater[i].set(h.surface, h.depth, 1, h.volume)
      } else hollowWater[i].z = 0
    }
  }
  function draw(camera, source, seconds, output, reflected,face,outputMip) {
    selectBodies(camera)
    const port=cfg.crossing && !cfg.sheet && !bodies ? Math.max(camera.near,cfg.crossing) : 0
    const stoneFlow=Number(!!(cfg.field?.stoneFlow&&cfg.bank))
    const unsteady=Number(!!wake&&!cfg.sheet&&!bodies)
    u.waDrift.value.set(0,0,stoneFlow,unsteady)
    const forcing=run.weatherField
    u.waFetch.value.set(0,0,0,0)
    if(forcing){
      u.waFetch.value.fromArray(forcing.box)
      if(cfg.sheet){
        u.waBank.value=forcing.texture(false)
        u.waFetch.value.w=-u.waFetch.value.w
      }else u.waSheet.value=forcing.texture(gpu)
      u.waFetch.value.x-=cfg.originXZ[0]
      u.waFetch.value.y-=cfg.originXZ[1]
      u.waTurnA.value.fromArray(forcing.first)
      u.waTurnB.value.fromArray(forcing.second)
      u.waMotion.value.z=forcing.state.wind
      u.waMotion.value.w=forcing.state.rain
    }
    if(cfg.foamDrift && cfg.shoreFoam && cfg.field && cfg.bank && !cfg.sheet && !bodies){
      if(drift===undefined)drift=createFoamDrift(native,u,cfg,seed,wake,touch)
      if(drift){
        u.waSheet.value=drift.project(renderer,camera2d,seconds,flowTime(seconds))
        u.waDrift.value.set(drift.density,drift.count,stoneFlow,unsteady)
      }
    }
    remember()
    u.waAirProbe.value=cfg.airProbe ?? source.texture
    const scale=cfg.airProbe?.userData?.wateryProbeScale??.98
    const faceSize=cfg.airProbe?.image?.height*.5||1
    const mip=cfg.airProbe?.generateMipmaps ? Math.max(0,Math.floor(Math.log2(faceSize*(1-scale)*.45))) : 0
    const mirrorSize=reflected?.generateMipmaps?reflected.image.height:0
    u.waFilter.value.set(scale*.5,Math.log2(faceSize/512),mip,mirrorSize)
    u.waPort.value.set(port,Number(!!cfg.airProbe),cfg.bank ? cfg.shoreFoam : 0,cfg.bank ? cfg.runup : 0)
    if(cfg.survey){
      const {width,height}=cfg.survey.target
      u.waBedTexel.value.set(1/width,1/height,width,height)
    }
    u.waBed.value = cfg.survey?.target.texture ?? source.texture
    const backDepth=cfg.sheet?.backScene&&rear&&(hdr||!cfg.survey)
    u.waBedDepth.value = cfg.survey?.target.depthTexture ?? (backDepth&&!hdr ? rear.depthTexture : source.depthTexture)
    u.waMirror.value = reflected ?? source.texture
    u.waOptions.value.z = reflected ? 1 : 0
    time = seconds
    u.waColour.value = source.texture
    u.waDepth.value = source.depthTexture
    const v = camera.matrixWorld.elements, p = camera.projectionMatrix.elements
    u.waEye.value.set(v[12], v[13], v[14], cfg.level)
    const active=locate(v[12],v[14],cameraBody,v[13])
    u.waMedium.value.set(active.valid?active.height:cfg.level,Number(active.wet),0,cfg.sheet ? (cfg.sheetOnly ? 2 : 1) : 0)
    const radius=cfg.network&&cfg.crossing&&active.valid&&v[13]>=active.floor?Math.max(camera.near,cfg.crossing):0
    u.waSection.value.set(active.sx,active.sz,radius,Number(!!cfg.network))
    u.waInside.value.set(active.vx,active.vz,0,0)
    const swash=cfg.sheet?.runout
    u.waWashState.value.set(swash?.sim.nz??0,swash?.sim.displayBlend??swash?.sim.blend??0,0,0)
    if(profileAt(v[12],v[14])&&!cutSwash(swash,camera.near,v,p,seconds)) {
      columnBody.gap=undefined;columnBody.foam=columnBody.vy=0
      const probe=cfg.sheet.columnAt(v[12],v[13],v[14],seconds,columnBody)
      if(Number.isFinite(probe.height)&&(cfg.sheetOnly||!active.wet||probe.wet||!bodies)){
        u.waMedium.value.x=probe.wet?probe.ceiling:probe.height
        u.waMedium.value.y=Number(probe.wet)
        u.waSection.value.set(0,0,0,0)
        if(cfg.sheet.plume){
          u.waWashState.value.z=probe.foam??0
          u.waWashState.value.w=Math.abs(probe.vy??0)
        }
        if(probe.gap!=null)cutSheet(probe,camera.near,v,p,seconds)
      }else if(cfg.sheetOnly){
        u.waMedium.value.y=0
        u.waSection.value.set(0,0,0,0)
      }
    }
    // Reduce phases in double precision before the origin reaches the
    // shader. Rotate before modulo so the crossing band stays registered.
    const ox=cfg.originXZ[0],oz=cfg.originXZ[1],a=forcing?.first,b=forcing?.second
    const l=atlas.bands[0].length,s=atlas.bands[1].length
    u.waOrigin.value.set((a?ox*a[0]-oz*a[1]:ox)%l,(a?oz*a[0]+ox*a[1]:oz)%l,
      (b?ox*b[0]-oz*b[1]:ox)%s,(b?oz*b[0]+ox*b[1]:oz)%s)
    const fl=detail?atlas.bands[2].length:s
    u.waGrain.value.set(ox%fl,oz%fl,(ox*2.83)%s,(oz*2.83)%s)
    u.waChart.value.set(cfg.sheet?.chart??0,seconds,cfg.sheet?.foam??1,cfg.sheet?.overturn?(backDepth?(hdr?2:1):0):cfg.sheet?.strength??1)
    const plume=cfg.sheet?.plume
    if(plume){
      plume.update(seconds)
      u.waInside.value.z=airCount
      u.waPlume.value.fromArray(plume.span)
      u.waPlumeBox.value.fromArray(plume.bounds)
      u.waSurge.value.fromArray(plume.surge)
      for(let i=0;i<airCount;i++)u['waJet'+i].value.fromArray(plume.cells,4*i)
    }else u.waPlume.value.set(0,0,0,0)
    if(plume?.mist&&cfg.sheet.mist!==false){
      u.waMistBox.value.fromArray(plume.mistBounds)
      for(let i=0;i<airCount;i++)u['waMist'+i].value.fromArray(plume.mist,4*i)
    }else u.waMistBox.value.w=0
    u.waLens.value.set(0.5 * p[0], 0.5 * p[5], 0.5 - 0.5 * p[8], 0.5 - 0.5 * p[9])
    u.waFrame.value.setFromMatrix4(axes.extractRotation(camera.matrixWorld))
    u.waClip.value.set(camera.near, camera.far, 1 / source.width, 1 / source.height)
    u.waOpt.value.w = camera.reversedDepth ? 1 : 0
    // Keep the drop cycle continuous over long-running clocks (1.83 and 2.24 Hz).
    u.waClock.value.set(time % 100, (time / 0.81) % 128,
      time * (cfg.current[0] + 0.016), time * (cfg.current[1] + 0.009))
    const {phase,short,fine,light:lightTime}=waveTime(time,cfg,origin,clock)
    clockActive=true
    u.waSolar.value.set(lightTime%100,(lightTime%.81)/.81,
      lightTime*(cfg.current[0]+.016),lightTime*(cfg.current[1]+.009))
    bandTimes(lightTime,u.waLightA.value,0,atlas.layout.starts[0])
    bandTimes(lightTime,u.waLightB.value,1,atlas.layout.starts[1])
    if(detail)bandTimes(lightTime,u.waLightC.value,2,atlas.layout.starts[2])
    // Only the free spectral waves follow this clock. Flow history,
    // impacts, rain and light continue to use their own time domains.
    u.waPhase.value.set(phase%100,(short%.81)/.81,
      phase*(cfg.current[0]+.016),phase*(cfg.current[1]+.009))
    bandTimes(phase,u.waBandA.value,0,atlas.layout.starts[0])
    bandTimes(short,u.waBandB.value,1,atlas.layout.starts[1])
    if(detail)bandTimes(fine,u.waBandC.value,2,atlas.layout.starts[2])
    for (let i = 0; i < slots.length; i++) {
      const hit = events[i], age = time - hit.time
      if (age >= 0 && age <= 3.1) u.waMedium.value.z = 1
      if (age >= 0 && age <= 3.1 && events[i].silt>0) u.waInside.value.w=i+1
      u[slots[i]].value.set(hit.x, hit.z, age < 0 || age > 3.1 ? -1 : age, hit.strength)
      lifts[i].set(hit.vx,hit.vz,hit.radius,hit.silt)
      const bottom=i<3?u.waSoilA.value:u.waSoilB.value
      bottom.setComponent(i%3,hit.floor??cfg.level)
    }
    if(cfg.lightField && hdr && cfg.caustics && cfg.waves && cfg.intensity && cfg.sun[1]>0 && !bodies && !cfg.sheet) {
      rays ??= createLightField(native,u)
      u.waRays.value=rays.project(renderer,camera2d,seconds,cfg.lightField)
    } else {
      u.waRays.value=backDepth&&hdr?rear.texture:source.texture
      u.waPool.value.set(0,0,0,0)
    }
    if(port>0) {
      boundary ??= createInterface(native,u)
      layer ??= sheetTarget(hdr)
      layer.setSize(source.width,source.height)
      boundary.render(renderer,camera,layer,port)
      u.waSheetDepth.value=layer.depthTexture
    }
    renderer.setRenderTarget(output,face,outputMip)
    {
      // Outside the sensor's range only one medium can be visible.
      // The conservative bound includes camera roll, asymmetric frusta,
      // local surface tilt and the interface's wave evaluation band.
      const {x,y,z,w}=u.waLens.value
      const radius=port||u.waSection.value.z
      const bound=radius*(1+Math.max(Math.abs(z),Math.abs(1-z))/x+Math.max(Math.abs(w),Math.abs(1-w))/y)*1.5+(port ? .19 : 0)
      const gap=u.waEye.value.y-(port?cfg.level:u.waMedium.value.x)
      const mixed=u.waSection.value.w>1.5
      surface.select(mixed||(radius?gap>=-bound:!u.waMedium.value.y),mixed||(radius?gap<=bound:!!u.waMedium.value.y))
    }
    if(splash){
      splash.frame(camera,seconds,source.depthTexture,cfg.sheet?layer.depthTexture:null,source.height,source.texture)
      if(u.waMedium.value.y)splash.object.visible=false
    }
    if(warming){
      // Compile for exactly the target, textures and state of this pass.
      warming.ready=surface.prepare()
      return
    }
    renderer.render(screen, camera2d)
    surface.drawn()
    frame++
  }

  // Airborne water from createSplash(), drawn over the finished surface.
  // The host keeps ownership. Pass null to detach it.
  let splash=null, wanted=0
  async function setSplash(next){
    const call=++wanted
    splash?.object?.removeFromParent()
    splash=null
    if(!next)return
    const object=next.object??await next.prepare(opaque.depthTexture)
    // Either side may have been disposed in the meantime.
    if(disposed||!object||call!==wanted)return
    await compileAhead(renderer,object,camera2d,screen)
    // A later call wins, also one that asked for none.
    if(disposed||next.object!==object||call!==wanted)return
    screen.add(object)
    splash=next
  }

  function pass(scene, camera, source, seconds, output) {
    alive()
    if (drawing) throw new Error('Recursive water render')
    checkCamera(camera)
    checkClock(seconds)
    checkAttachments(source,output,cfg,!scene)
    const previous = renderer.getRenderTarget()
    const cubeFace = renderer.getActiveCubeFace?.() ?? 0, mip = renderer.getActiveMipmapLevel?.() ?? 0
    const autoClear = renderer.autoClear
    drawing = true
    try {
      renderer.autoClear = true
      // Ice is host-owned opaque geometry and must move before the colour
      // and depth capture. External compose users can call advance first.
      cfg.network?.advance(seconds)
      cfg.ice?.update(seconds)
      if (scene) {
        if (output) size.set(output.width, output.height)
        else renderer.getDrawingBufferSize(size)
        const w = Math.max(1, Math.round(size.x * cfg.resolution))
        const h = Math.max(1, Math.round(size.y * cfg.resolution))
        target.setSize(w, h)
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
        flat?.render(renderer, camera2d, w, h)
      }
      simulate(seconds)
      if (!dynamics) u.waHistory.value=source.texture
      if (cfg.sheet) {
        layer ??= sheetTarget(hdr)
        layer.setSize(source.width,source.height)
        cfg.sheet.update(seconds,native,renderer,camera2d,hdr)
        renderer.setRenderTarget(layer)
        renderer.render(cfg.sheet.scene,camera)
        if(cfg.sheet.backScene && (hdr||!cfg.survey)){
          // A sheet never needs the projected light atlas. Its back
          // surface reuses that slot, not the survey's depth.
          rear??=sheetTarget(hdr)
          rear.setSize(Math.ceil(source.width*.66),Math.ceil(source.height*.66))
          renderer.setRenderTarget(rear)
          renderer.render(cfg.sheet.backScene,camera)
        }
      }
      u.waSheet.value = cfg.sheet ? layer.texture : source.texture
      u.waSheetDepth.value = cfg.sheet ? layer.depthTexture : source.depthTexture
      let reflected = cfg.reflected
      if (scene && cfg.mirror && cfg.reflections && !bodies &&
          (!cfg.airProbe || camera.matrixWorld.elements[13]-cfg.level>.075)) {
        const filtered=cfg.crossing>0&&!cfg.sheet||!!cfg.sheet?.overturn
        if(!mirror || filteredMirror!==filtered){
          mirror?.dispose()
          mirror=createWaterMirror(renderer,{type:target.texture.type,filtered})
          filteredMirror=filtered
        }
        reflected = mirror.capture(scene,camera,cfg.level,Math.max(1,Math.round(source.width*cfg.mirror)),
          Math.max(1,Math.round(source.height*cfg.mirror)))
      }
      draw(camera, source, seconds, output, cfg.reflections ? reflected : null,output===previous?cubeFace:0,output===previous?mip:0)
    } finally {
      renderer.setRenderTarget(previous, cubeFace, mip)
      renderer.autoClear = autoClear
      drawing = false
    }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    splash?.object?.removeFromParent()
    surface?.dispose()
    rays?.dispose()
    boundary?.dispose()
    bankMap?.dispose();bankGrid?.dispose()
    mirror?.dispose()
    drift?.dispose()
    dynamics?.dispose()
    layer?.dispose()
    rear?.dispose()
    flat?.dispose()
    target.dispose()
    wakeTarget?.dispose()
    touchField?.dispose()
    baseField?.dispose()
    for (const value of Object.values(images)) value.dispose()
  }
  try {
    set(settings)
    surface=createSurfaceSet({renderer,screen,camera:camera2d,uniforms:u,
      expected:()=>[cfg.sheet?.plume&&'plume',cfg.sheet?.plume&&'mist',cfg.memory&&'ponds',contacts.live&&'hulls'],
      material:(wet,off)=>gpu?native.createPass(u,wet,off):
      new ShaderMaterial({
        name: wet?'WateryJS submerged':'WateryJS surface', uniforms: u, vertexShader,
        fragmentShader:cameraFragment(wet,off), depthTest: false, depthWrite: false
      })})
  } catch (error) {
    dispose()
    throw error
  }
  // Query the uppermost interval for rafts and gameplay sensors. An
  // arbitrary Y at the rest level can select a pool under a falling jet.
  function sheetTop(x,z,t,out){
    return cfg.sheet.topAt?cfg.sheet.topAt(x,z,t,out):cfg.sheet.columnAt(x,cfg.level,z,t,out)
  }
  function freeHeight(x,z,seconds,weatherTime=seconds){
    const h=waveHeight(atlas,run,x,z,seconds,sampleFlow,origin,cfg.stream===1&&!flowLost?wake:timedWake,weatherTime)
    return contacts.live ? h+cfg.waves*contacts.height(x,z) : h
  }
  // Kinematic surface condition. Follow the local current through the
  // wave field, keeping atmospheric forcing at one time on both sides.
  function vertical(x,z,t,vx,vz){
    if(!cfg.waves)return 0
    const h=1/120
    return (freeHeight(x+h*vx,z+h*vz,t+h,t)-freeHeight(x-h*vx,z-h*vz,t-h,t))/(2*h)
  }
  function riseAt(x,z,t,flow,local){
    if(!bodies&&!cfg.sheet&&cfg.crossing)return vertical(x,z,t,flow.x,flow.z)
    // Reservoir vy already includes its own flow along the slope.
    return local.vy+(flow.x-local.vx)*local.sx+(flow.z-local.vz)*local.sz
  }
  function heightAt(x,z,seconds=time) {
    alive()
    if(!Number.isFinite(x)||!Number.isFinite(z))throw new RangeError('Expected finite coordinates')
    checkClock(seconds)
    if(profileAt(x,z)){
      const top=sheetTop(x,z,seconds,columnBody)
      if(cfg.sheetOnly)return top.height
      if(!top.layers)return levelAt(x,z)
      return bodies?Math.max(top.height,levelAt(x,z)):top.height
    }
    if(!cfg.crossing || bodies || cfg.sheet){
      // The flat plane still climbs the stones, as in the composite.
      const still=levelAt(x,z)
      return head&&!bodies&&!cfg.sheet?still+cfg.waves*run.flow**2*sampleHead(head,x,z,seconds):still
    }
    return freeHeight(x,z,seconds)
  }
  const iceProbe={},columnFlow={}
  function columnAt(x,y,z,seconds=time,out={}) {
    alive()
    if(![x,y,z].every(Number.isFinite))throw new RangeError('Expected finite coordinates')
    checkClock(seconds)
    // The survey stores rest depth, not height relative to the moving
    // surface. A zero byte is an obstacle even under a passing crest.
    locate(x,z,out,y)
    out.foam=0
    if(!cfg.network&&out.valid){
      if(!bodies&&!cfg.sheet)out.height=heightAt(x,z,seconds)
      const depth=currentDepth(cfg.field,x,z)
      out.floor=depth==null?-Infinity:out.level-depth
      out.depth=depth==null?null:depth>0?Math.max(0,out.height-out.floor):0
      out.layers=Number(out.depth!==0)
      out.wet=out.layers>0&&y>=out.floor&&y<out.height
      out.ceiling=out.wet?out.height:Infinity
      if(!out.layers)out.vx=out.vy=out.vz=0
    }
    if(out.valid&&out.layers){
      const flow=bodies||cfg.sheet?current(x,z,columnFlow,seconds,out):sample(x,z,columnFlow,seconds)
      out.vy=riseAt(x,z,seconds,flow,out)
      out.vx=flow.x;out.vz=flow.z;out.foam=flow.foam
    }
    if(!cfg.network)out.bed=out.floor
    let medium
    if(profileAt(x,z)){
      columnBody.vy=0;columnBody.medium=columnBody.bed=undefined
      const col=cfg.sheet.columnAt(x,y,z,seconds,columnBody)
      // Between a flume end and a lip the sheet may consist only of the
      // upper chord. Preserve the underlying reservoir and the dry gap.
      const stacked=cfg.network&&!cfg.sheetOnly&&out.valid&&col.layers===1&&col.floor>out.height
      if(cfg.sheetOnly||col.layers>0&&(!bodies||col.wet||(!out.wet&&col.height>out.height))){
        const layers=col.layers+(stacked?out.layers:0)
        const ceiling=stacked&&!col.wet?Math.min(out.ceiling,col.ceiling):col.ceiling
        out.height=col.height;out.ceiling=ceiling;out.floor=col.floor
        out.bed=stacked?Math.min(out.bed,col.bed??col.floor):col.bed??col.floor
        medium=col.medium
        out.layers=layers;out.wet=!!col.wet
        out.valid=col.layers>0&&Number.isFinite(col.height)
        out.body=out.valid?0:-1;out.bodyId=out.valid?'sheet':null
        out.level=out.valid?cfg.level:-Infinity
        out.depth=out.valid?Math.max(0,(col.wet?col.ceiling:col.height)-col.floor):0
        out.vx=col.vx??0;out.vy=col.vy??0;out.vz=col.vz??0
        out.foam=col.foam??0;out.sx=out.sz=0
      }else if(stacked)out.layers++
    }
    out.medium=medium??(out.wet?'water':!cfg.network&&y<out.floor?'ground':'air')
    out.iceTop=out.iceBottom=out.icePiece=null
    if(cfg.ice&&cfg.ice.query(x,z,iceProbe,seconds).covered){
      out.iceTop=iceProbe.top;out.iceBottom=iceProbe.bottom;out.icePiece=iceProbe.piece??null
      const {top,bottom}=iceProbe
      // Half-open intervals let a vertical probe leave the solid at its
      // exact upper face. A sunken shard can have water on both sides.
      if(out.valid&&bottom>out.floor&&top<(out.wet?out.ceiling:out.height))out.layers++
      if(y>=bottom&&y<top){
        out.wet=false;out.medium='ice';out.ceiling=top;out.floor=bottom
        out.vx=out.vy=out.vz=out.foam=out.depth=0
      }else{
        if(y<bottom)out.ceiling=Math.min(out.ceiling,bottom)
        else if(out.wet)out.floor=Math.max(out.floor,top)
        if(out.wet)out.depth=Number.isFinite(out.floor)?out.ceiling-out.floor:null
      }
    }
    return out
  }
  function sample(x, z, out = {},seconds=time) {
    alive()
    if(!Number.isFinite(x)||!Number.isFinite(z))throw new RangeError('Expected finite coordinates')
    checkClock(seconds)
    current(x,z,out,seconds)
    sampleBody.layers=0
    if(profileAt(x,z)){
      sampleBody.vy=0;sampleBody.bed=undefined
      const col=sheetTop(x,z,seconds,sampleBody)
      if(col.layers>0&&(!bodies||cfg.sheetOnly||col.height>=levelAt(x,z))){
        out.x=col.vx??out.x;out.z=col.vz??out.z
        out.foam=col.foam??out.foam
        if(col.height<=col.floor)out.x=out.z=out.foam=0
      }else if(cfg.sheetOnly)out.x=out.z=out.foam=0
    }
    if(!cfg.sheet&&!bodies)contacts.perturb(x,z,seconds,out)
    if(!sampleBody.layers&&!cfg.network&&currentDepth(cfg.field,x,z)===0)out.x=out.z=out.foam=0
    return out
  }
  const probe = {}
  // One reusable CPU light path: the light-clock waves of waBend, the
  // receiver's own entry, its normal, the canopy gate and extinction.
  const lightClock = { ...zeroTime }, entryOut = {}, normalOut = {}, gateOut = {}, lightColumn={}, sigma = [0, 0, 0]
  const lightParams = { sun: [0, 1, 0], wind: 0, rain: 0, waves: 1, current: [0, 0], light: 0, seconds: 0, detail,
    flow: (x, z, v) => current(x, z, v, lightParams.seconds) }
  const bend = lightBend(atlas, lightParams)
  // Hot path for per-frame AllWeatherJS updates: validate the same 6 fields
  // as set(waterWeather(state)) without allocating or repacking static state,
  // and always forward to weatherField so local forcing changes are never missed.
  function weather(state) {
    alive()
    const { wind, rain, sun, sunlight: intensity, tint, horizon } = state
    const sx = sun.x, sy = sun.y, sz = sun.z
    const lr = tint.r, lg = tint.g, lb = tint.b
    const hr = horizon.r, hg = horizon.g, hb = horizon.b
    if (!Number.isFinite(wind) || wind < 0 || wind > 2) throw new RangeError('Invalid wind')
    if (!Number.isFinite(rain) || rain < 0 || rain > 1) throw new RangeError('Invalid rain')
    if (!Number.isFinite(intensity) || intensity < 0 || intensity > 16) throw new RangeError('Invalid intensity')
    if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sz) || Math.hypot(sx, sy, sz) < 1e-8)
      throw new TypeError('Invalid sun')
    if (!Number.isFinite(lr) || !Number.isFinite(lg) || !Number.isFinite(lb))
      throw new TypeError('Invalid sunlight')
    if (!Number.isFinite(hr) || !Number.isFinite(hg) || !Number.isFinite(hb))
      throw new TypeError('Invalid horizon')

    const windChanged = wind !== cfg.wind
    const rainChanged = rain !== cfg.rain
    const intensityChanged = intensity !== cfg.intensity
    const sunChanged = sx !== cfg.sun[0] || sy !== cfg.sun[1] || sz !== cfg.sun[2]
    const lightChanged = lr !== cfg.sunlight[0] || lg !== cfg.sunlight[1] || lb !== cfg.sunlight[2]
    const skyChanged = hr !== cfg.horizon[0] || hg !== cfg.horizon[1] || hb !== cfg.horizon[2]

    if (windChanged || rainChanged || intensityChanged || sunChanged) rays?.invalidate()
    if (windChanged) cfg.wind = run.wind = u.waMotion.value.z = wind
    if (rainChanged) cfg.rain = run.rain = u.waMotion.value.w = rain
    if (intensityChanged) cfg.intensity = run.intensity = u.waSun.value.w = intensity
    if (sunChanged) {
      if (cfg.sun === defaults.sun) cfg.sun = [sx, sy, sz]
      else { cfg.sun[0] = sx; cfg.sun[1] = sy; cfg.sun[2] = sz }
      run.sun = cfg.sun
      u.waSun.value.set(sx, sy, sz, 0).normalize().w = cfg.intensity
      sunTransmission = 1 - reflectance(u.waSun.value.y)
      u.waTransit.value.y = sunTransmission
    }
    if (lightChanged) {
      if (cfg.sunlight === defaults.sunlight) cfg.sunlight = [lr, lg, lb]
      else { cfg.sunlight[0] = lr; cfg.sunlight[1] = lg; cfg.sunlight[2] = lb }
      run.sunlight = cfg.sunlight
      u.waLight.value.set(lr, lg, lb, 0)
    }
    if (skyChanged) {
      if (cfg.horizon === defaults.horizon) cfg.horizon = [hr, hg, hb]
      else { cfg.horizon[0] = hr; cfg.horizon[1] = hg; cfg.horizon[2] = hb }
      run.horizon = cfg.horizon
      u.waSky.value.set(hr, hg, hb, cfg.environment ? cfg.environmentIntensity : 0)
    }
    cfg.weatherField?.set(state)
  }
  return {
    set, setSplash, disturb, wade, clear, dispose, contact, heightAt, columnAt, sample,
    weather,
    levelAt,
    /**
     * Advance time-dependent fields to `seconds` without drawing. Useful to
     * replay inputs tick by tick from a known start after a rewind.
     */
    advance(seconds) {
      alive()
      checkClock(seconds)
      if (drawing) throw new Error('Recursive water render')
      cfg.network?.advance(seconds)
      cfg.ice?.update(seconds)
      cfg.sheet?.runout?.update(seconds)
      const previous = renderer.getRenderTarget()
      drawing = true
      const face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0
      const autoClear=renderer.autoClear
      try { simulate(seconds);time=seconds }
      finally { renderer.setRenderTarget(previous,face,mip);renderer.autoClear=autoClear;drawing=false }
    },
    /**
     * One reusable CPU estimate at (x,z). Analytic: the GPU wave history
     * is not read back. depth is null where the 1 m depth map saturates.
     */
    query(x, z, out = {}, seconds = time) {
      alive()
      if(!Number.isFinite(x)||!Number.isFinite(z))throw new RangeError('Expected finite coordinates')
      checkClock(seconds)
      const local=locate(x,z,queryBody)
      const level=local.level
      // sample computed the profile once. Read its hit before sampling
      // normals with separate scratch storage, especially under a curl.
      sample(x,z,probe,seconds)
      const h=cfg.sheet?.columnAt?sampleBody.height:-Infinity
      const profile=Number.isFinite(h)&&sampleBody.layers>0&&(!bodies||cfg.sheetOnly||h>=level)
      const valid=profile||local.valid&&!(cfg.sheet?.columnAt&&cfg.sheetOnly)
      const surface=profile?h:valid?heightAt(x,z,seconds):NaN
      const measured=valid&&!profile&&!cfg.network?currentDepth(cfg.field,x,z):null
      const floor=profile?sampleBody.floor:cfg.network?local.floor:measured!=null?level-measured:-Infinity
      const depth=!valid||!Number.isFinite(floor)?null:measured===0?0:Math.max(0,surface-floor)
      const e = .02
      let sx=local.sx,sz=local.sz
      if(valid&&(profile||!bodies&&cfg.crossing)){
        const dx=heightAt(x+e,z,seconds)-heightAt(x-e,z,seconds)
        const dz=heightAt(x,z+e,seconds)-heightAt(x,z-e,seconds)
        sx=Number.isFinite(dx)?dx/(2*e):0;sz=Number.isFinite(dz)?dz/(2*e):0
      }
      const n = Math.hypot(sx, 1, sz)
      out.body=profile?0:valid?local.body:-1
      out.bodyId=profile?'sheet':valid?local.bodyId:null
      out.valid = valid
      out.wet = valid && (depth === null || depth > 0)
      out.level = profile ? cfg.level : valid ? level : NaN
      out.surface = surface
      out.depth = depth
      out.floor = floor
      out.bed = profile ? sampleBody.bed??floor : cfg.network ? local.bed : floor
      out.layers = valid ? profile ? sampleBody.layers : local.layers : 0
      if(profile&&cfg.network&&!cfg.sheetOnly&&local.valid&&sampleBody.layers===1&&floor>local.height){
        out.layers+=local.layers
        out.bed=Math.min(out.bed,local.bed)
      }
      out.vx = out.wet ? probe.x : 0
      out.vz = out.wet ? probe.z : 0
      out.vy = out.wet ? (profile?sampleBody.vy??0:riseAt(x,z,seconds,probe,local)) : 0
      out.foam=out.wet?probe.foam:0
      out.mobility=valid?probe.mobility??0:0
      out.silt=0
      if(out.wet&&cfg.sediment){
        let dust=0
        for(const e of events)dust+=sedimentTrace(e,x,z,seconds,probe.x,probe.z)
        out.silt=(1-Math.exp(-dust*2.14))*cfg.sediment
      }
      out.nx = -sx/n; out.ny = 1/n; out.nz = -sz/n
      out.material = 'water'
      out.accuracy = cfg.network?'reservoir':'analytic'
      out.wind=out.rippleWind=cfg.wind;out.rain=cfg.rain
      if(run.weatherField){
        run.weatherField.advance(seconds)
        const forcing=run.weatherField.sample(x+cfg.originXZ[0],z+cfg.originXZ[1],probe)
        out.wind=forcing.long;out.rippleWind=forcing.short;out.rain=forcing.rain
      }
      out.iceThickness=0;out.icePiece=null
      if(profile)out.accuracy='profile'
      if(valid&&cfg.ice&&cfg.ice.query(x,z,iceProbe,seconds).covered){
        out.iceThickness=iceProbe.top-iceProbe.bottom;out.icePiece=iceProbe.piece??null
        if(iceProbe.top>=surface){
          out.material='ice'
          out.surface=iceProbe.top;out.vx=out.vy=out.vz=out.foam=out.silt=0
          out.wet=false;out.accuracy='mesh'
          if(out.depth!=null)out.depth=Math.max(0,Math.min(surface,iceProbe.bottom)-floor)
        }else if(iceProbe.top>floor){
          if(iceProbe.bottom>floor)out.layers++
          out.floor=iceProbe.top
          out.depth=surface-iceProbe.top
        }
      }
      return out
    },
    /**
     * Direct sunlight at a receiver in metres, traced back to its own entry
     * on the mean plane through the light-clock waves. CPU twin of the
     * shader's waEntry, waSunReachAt and waLightLeg. Analytic: the GPU wave
     * history is not read back. irradiance is the direct flux relative to
     * the dry, unshaded sun on the same receiver: occluders × canopy gate ×
     * Fresnel transmission × extinction along the sun leg × focus.
     */
    sunlight(x, y, z, out = {}, seconds = time) {
      alive()
      if (![x, y, z].every(Number.isFinite)) throw new RangeError('Expected finite coordinates')
      checkClock(seconds)
      const interval=cfg.sheet?.columnAt||cfg.ice?columnAt(x,y,z,seconds,lightColumn):
        cfg.network?locate(x,z,localBody,y):null
      const level=interval?(interval.wet?interval.ceiling:interval.height):levelAt(x,z)
      const s = u.waSun.value
      out.valid = Number.isFinite(level) && cfg.intensity > 0 && s.y > 0
      out.level = Number.isFinite(level) ? level : NaN
      out.accuracy = 'analytic'
      if (!out.valid) {
        Object.assign(out, { submerged: false, depth: 0, entryX: x, entryZ: z, leg: 0, transmission: 0, open: 0, canopy: 0,
          transmittance: 0, det: 1, focus: 0, irradiance: 0, iterations: 0, converged: false, conditioned: false, residual: 0 })
        return out
      }
      run.weatherField?.advance(seconds)
      Object.assign(lightParams, { wind: cfg.wind, rain: cfg.rain, waves: cfg.waves, current: cfg.current, seconds, weatherField:run.weatherField,
        light: waveTime(seconds, cfg, origin, lightClock).light })
      lightParams.sun[0] = s.x; lightParams.sun[1] = s.y; lightParams.sun[2] = s.z
      const submerged = interval?interval.wet:y < level&&currentDepth(cfg.field,x,z)!==0
      let open = 1, transmission = 1, transmittance = 1, focus = 1
      if (submerged) {
        sunEntry(x, y, z, level, bend, entryOut)
        bend(entryOut.x, entryOut.z, normalOut)
        transmission = 1 - reflectance(s.x * normalOut.nx + s.y * normalOut.ny + s.z * normalOut.nz)
        const lx = entryOut.x - x, ly = level - y, lz = entryOut.z - z, l = Math.hypot(lx, ly, lz)
        open = sunOpen(x, y, z, lx / l, ly / l, lz / l, shadePack, .0005, l) * sunOpen(entryOut.x, level, entryOut.z, s.x, s.y, s.z, shadePack)
        extinction(cfg.density, sigma)
        transmittance = .2126 * Math.exp(-sigma[0] * l) + .7152 * Math.exp(-sigma[1] * l) + .0722 * Math.exp(-sigma[2] * l)
        focus = sunFocus(entryOut.det)
      } else {
        Object.assign(entryOut, { x, z, depth: 0, leg: 0, det: 1, iterations: 0, residual: 0, conditioned: true, converged: true })
        open = sunOpen(x, y, z, s.x, s.y, s.z, shadePack)
      }
      const canopy = current(entryOut.x, entryOut.z, gateOut, seconds).sun
      out.submerged = submerged
      out.depth = entryOut.depth
      out.entryX = entryOut.x
      out.entryZ = entryOut.z
      out.leg = entryOut.leg
      out.transmission = transmission
      out.open = open
      out.canopy = canopy
      out.transmittance = transmittance
      out.det = entryOut.det
      out.focus = focus
      out.irradiance = open * canopy * transmission * transmittance * focus
      out.iterations = entryOut.iterations
      out.converged = entryOut.converged
      out.conditioned = entryOut.conditioned
      out.residual = entryOut.residual
      return out
    },
    render(scene, camera, seconds, output = renderer.getRenderTarget()) {
      if (!scene?.isObject3D) throw new TypeError('Expected a Three.js scene')
      pass(scene, camera, opaque, seconds, output)
    },
    /**
     * Compile the surface shader off the main thread. Runs the passes that
     * render() would, leaves the output alone, and resolves once a first
     * render() with the same output no longer blocks.
     */
    async prepare(scene, camera, seconds = time, output = renderer.getRenderTarget()) {
      if (!scene?.isObject3D) throw new TypeError('Expected a Three.js scene')
      const job = warming = {}
      try { pass(scene, camera, opaque, seconds, output) }
      finally { warming = null }
      await job.ready
    },
    /**
     * Compile an object of the host before it joins the scene. Frames may go on
     * meanwhile. Add it to `scene` when the promise resolves and it appears
     * without a hitch, in the picture, the mirror and the shadow maps.
     */
    async compile(object, scene, camera) {
      alive()
      if (!object?.isObject3D || !scene?.isObject3D) throw new TypeError('Expected a Three.js object and scene')
      await compileAhead(renderer, object, camera, scene, target)
      if (gpu && samples && !disposed && cfg.mirror) {
        // The mirror has no samples, which makes it another pipeline.
        const plain = new RenderTarget(1, 1, { type: target.texture.type })
        await compileAhead(renderer, object, camera, scene, plain)
        plain.dispose()
      }
      if (!disposed) await compileShadow(renderer, object, scene)
    },
    compose(camera, source, seconds, output = null) {
      pass(null, camera, source, seconds, output)
    },
    get stats() {
      return {
        renderer: gpu ? 'webgpu' : 'webgl2', waves: atlas.backend, fallback: atlas.issue, hdr,
        localWeather:!!run.weatherField, surface:surface.stats,
        runout:cfg.sheet?.runout?.backend??null,
        network:cfg.network?{...cfg.network.stats,visible:view?.ids??[],dropped:view?.dropped??0}:null,
        lightField: u.waPool.value.z>0 ? cfg.lightField : 0, crossing: u.waPort.value.x, foamDrift:u.waDrift.value.y, shedding:!!u.waDrift.value.w, dynamics: dynamics?.stats,
        contact: {...contacts.stats, mode: touchField ? 'field' : contacts.live ? 'analytic' : 'idle', field: touchField?.stats ?? null},
        shore: { staged: !!cfg.bank?.select, stage: cfg.bank?.select ? cfg.bank.lower + cfg.bank.weight/32 : null,
          uploads:bankGrid?Number(bankGrid.draws>0):cfg.bank?.version??0, blends:bankGrid?.draws??0,
          memory: memoryVersion >= 0, stream: cfg.stream, flowTime: flowLast === undefined ? null : flowTime(flowLast), wakePeriod: wake?.period ?? null },
        optics: { refraction: 'metric march', shades: shadePack?.length ?? 0, directShare: cfg.directShare,
          transmission: sunTransmission, inspect: cfg.inspect ? cfg.inspect.slice() : [], history: 'none' },
        atlasBytes: atlas.data.byteLength, width: target.width, height: target.height, samples, mirrored: !!u.waOptions.value.z, frame, time, disposed
      }
    }
  }
}
