import * as T from 'three'
import { diveRig } from './dive.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createAirProbe, createWaterSpray, createSplash, createSurfSplash, createBedSurvey, createDropletCloud, createWater, createWaterSound, createWaterListener } from '../src/index.js'
import { wadeStudy } from './wade.js'
import { inland as names, setPlay } from './dock.js'
import { qualityControl } from './quality.js'
import { preparePlants, prepareDetail, bankDetail } from './plants.js'
import { shore, surfStudy } from './shore.js'
import { gustStudy } from './gust.js'
import { creek } from './creek.js'
import { contactStudy } from './contact.js'
import { bankStudy } from './bank.js'
import { plungeStudy } from './channel.js'
import { frostStudy, frostSun } from './frost.js'
import { grade } from './grade.js'
import { opticsClearing, opticsStudy } from './optics.js'

const params = new URLSearchParams(location.search)
const fixed = params.has('frame')
let neutral = params.get('env') !== 'original'
// Public study paths. An unknown name fails loudly instead of quietly
// showing the ordinary scene. `terrain` asks the scene for study ground.
// `scene` lists every scene that hosts the study; the first is primary.
const studies = { contact: { scene: ['creek'], create: contactStudy },
  wade:{scene:['creek'],create:wadeStudy,terrain:{ford:true}},
  boat:{scene:['lake'],create:wadeStudy},
  gust:{scene:['lake','rain'],create:gustStudy},
  barrel:{ scene:['shore'],create:surfStudy },
  impact:{ scene:['shore'],create:surfStudy },
  plunge: { scene:['falls','rapids'],create:plungeStudy },
  frost: { scene:['falls'],create:frostStudy,terrain:{dusk:frostSun} },
  bank: { scene: ['creek'], create: bankStudy, terrain: { bar: true } },
  optics: { scene: ['lake', 'creek'], create: opticsStudy, terrain: { clearing: opticsClearing } } }
// Leaves and twigs are thinner than a pixel. Four samples keep them from
// blinking against a bright sky. `aa=0` compares without.
const samples = params.get('aa') === '0' ? 0 : 4
const studyName = params.get('study') ?? (params.get('scene')==='falls' && params.has('freeze') ? 'frost' : null)
let studying = studyName
const drops = Math.min(300000, Math.max(0, Math.floor(Number(params.get('drops') ?? (studyName==='frost' ? 220000 : 0))) || 0))
const $ = s => document.querySelector(s)
const status = $('#status')
const panel=$('#panel'), plants=$('#plants')
// Below 1 the water creeps while the camera keeps its own pace.
const pace = Math.min(4, Math.max(0, Number(params.get('speed') ?? 1) || 0))
const seed = Number(params.get('seed') ?? 6138) >>> 0

async function renderer() {
  const options = { reversedDepthBuffer: params.has('reversed'), trackTimestamp: params.has('bench') }
  if (!params.has('gl') && navigator.gpu) {
    let candidate
    try {
      const { WebGPURenderer } = await import('three/webgpu')
      candidate = new WebGPURenderer(options)
      await candidate.init()
      if (candidate.backend.isWebGPUBackend) return candidate
      candidate.dispose()
    } catch (e) {
      if (params.has('gpu')) throw e
      console.warn('Using WebGL 2', e.message)
    }
  }
  if (params.has('gpu')) throw new Error('Native WebGPU unavailable. Open without ?gpu for WebGL 2.')
  return new T.WebGLRenderer(options)
}

function release(scene) {
  const resources = new Set()
  scene.traverse(o => {
    if (o.isInstancedMesh) resources.add(o)
    if (o.shadow) resources.add(o.shadow)
    if (o.geometry) resources.add(o.geometry)
    if (o.material) {
      resources.add(o.material)
      for (const v of Object.values(o.material)) if (v?.isTexture) resources.add(v)
    }
  })
  for (const resource of resources) resource.dispose()
}

async function start() {
  const [r] = await Promise.all([renderer(),neutral ? null : preparePlants()])
  await grade(r)
  r.toneMappingExposure = params.has('exposure') ? +params.get('exposure') : 1.12
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  r.shadowMap.autoUpdate = false
  document.body.appendChild(r.domElement)
  let warming = !fixed
  const camera = new T.PerspectiveCamera(46, 1, 0.035, 220)
  const orbit = new OrbitControls(camera, r.domElement)
  orbit.enablePan = false
  orbit.minDistance = 0.55
  orbit.maxDistance = 6.5
  orbit.maxPolarAngle = Math.PI * 0.49
  orbit.rotateSpeed = 0.54
  const rig=diveRig(camera,orbit,r.domElement,refresh)
  const pause = $('#play'), audio = $('#sound')
  let spray, mode, scene, site, water, sound, context, audible = false, lab = null
  let seconds = Number(params.get('frame') || 2.1), last, dirty = true, auto = true
  let animationLoopActive = false
  let playing = !fixed && !matchMedia('(prefers-reduced-motion: reduce)').matches
  let clipEnded = false
  const soundMix = () => ({current: {creek:0.43,rapids:0.94,falls:1,rain:0.28,lake:0.03,shore:0.49}[mode],
    wind:site.settings.wind, rain:site.settings.rain, gain:mode === 'rapids' ? 0.57 : 0.73})
  let preparing, splash = null, selection=0
  // The surf throws real sheets and mist. Other scenes keep plain drops.
  async function splashes() {
    const old = splash, zone = site.settings.sheet?.zone
    splash = null
    await water.setSplash(null)
    old?.dispose()
    // Drops in the air around the fall, at most 300,000.
    if (mode === 'falls' && drops > 0 && (studying === 'frost' || params.has('drops'))) {
      const {sun, sunlight, sheet} = site.settings
      splash = createDropletCloud({renderer:r, cascade:sheet, count:drops, seed, sun, sunlight:sunlight.map(v=>1.5*v),...site.drops})
      await water.setSplash(splash)
      return
    }
    if (mode !== 'shore' || !zone || params.get('spray') === '0') return
    const {sun, sunlight} = site.settings
    splash = await createSplash({renderer:r, seed, sun, level:zone.level-.3, budget:6000,
      diffuse:sunlight.map(v=>v*.6), ambient:[.57,.6,.62], source:createSurfSplash(zone)})
    await water.setSplash(splash)
  }
  const quality=qualityControl(r,params,async level=>{
    water.set({mirror:mirrorScale(),lightField:lightSize(mode)})
    resize()
    if(neutral||mode==='shore')return
    const target=scene
    if(level===2)await prepareDetail()
    if(scene===target&&quality.level===level&&bankDetail(scene,site.lake,level===2)){
      r.shadowMap.needsUpdate=true
      refresh()
    }
  })
  const mirrorScale=()=>+(params.get('mirror')??(quality.level===2?.66:quality.level===0||innerWidth<700?0:.46))
  function lightSize(name){
    if(name!=='creek'&&name!=='lake')return 0
    return Number(params.get('light')??(params.has('lean')?0:quality.level===2?768:!quality.level||innerWidth<700?256:448))
  }
  function discard(scene,site){
    site.probe?.dispose()
    site.settings.survey?.dispose()
    site.settings.sheet?.dispose()
    release(scene)
  }
  async function choose(name,replant=false) {
    const version=++selection
    preparing?.abort()
    if (name === mode && !replant) return false
    const next = new T.Scene()
    const terrain = Object.hasOwn(studies, studying ?? '') ? studies[studying].terrain : undefined
    const discharge=params.get('flow')??(studying==='plunge'?'cycle':'normal')
    const landscape = name==='shore' ? shore(next,seed) : creek(next,name,seed,!params.has('lean') && params.get('shedding')!=='0',{...terrain,neutral,discharge})
    // Keep rendering the old site until the new storage texture is ready.
    // A later click can supersede an in-flight compute pipeline.
    if(water&&landscape.settings.sheet?.prepareRunout){
      const request=preparing=new AbortController()
      try{
        await landscape.settings.sheet.prepareRunout(r,request.signal)
        request.signal.throwIfAborted()
      }catch(error){
        discard(next,landscape)
        if(request.signal.aborted)return false
        throw error
      }finally{
        if(preparing===request)preparing=null
      }
    }
    r.shadowMap.needsUpdate = true
    const swim = name==='creek' || name==='lake'
    landscape.settings.particleScale=name==='lake' && params.get('view')==='snell'? 2.85 : 1
    landscape.settings.crossing=swim ? Number(params.get('port') ?? .105) : 0
    landscape.settings.surfaceSpeed=Number(params.get('surfaceSpeed') ?? (name==='lake' ? .27 : name==='creek' ? .34 : 1))
    landscape.settings.causticSpeed=Number(params.get('causticSpeed') ?? (swim ? .18 : .24))
    if(!neutral&&name!=='shore'&&quality.level===2){
      await prepareDetail()
      if(version!==selection){discard(next,landscape);return false}
      if(quality.level===2)bankDetail(next,landscape.lake,true)
    }
    landscape.settings.lightField=lightSize(name)
    quality.shadows(next)
    if(landscape.settings.foamDrift){
      landscape.settings.foamDrift=Number(params.get('drift') ?? (params.has('lean')?0:
        innerWidth<700?960:landscape.settings.foamDrift))
    }
    const ultra=quality.level===2&&!params.has('lean')
    landscape.settings.airProbe=null
    if (swim && !params.has('noProbe')) {
      landscape.probe=createAirProbe(r,{size:ultra?768:innerWidth<700?256:512,samples,
        type:r.isWebGPURenderer || r.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType:T.UnsignedByteType})
      landscape.settings.airProbe=landscape.probe.capture(next,landscape.lake?2.54:.08,0,landscape.lake?2.35:1.04)
    }
    if (ultra || params.has('survey') || swim || (innerWidth>=700 && !params.has('lean'))) {
      const span = landscape.lake ? 7 : name==='shore'?9:3.5
      landscape.settings.survey = createBedSurvey(r,{minX:-span,maxX:span,minZ:name==='shore'?-17:-5,maxZ:4,
        width:ultra?1536:1024,height:ultra?1536:1024,type:r.isWebGPURenderer || r.extensions.has('EXT_color_buffer_float') ?
          T.HalfFloatType : T.UnsignedByteType}).capture(next)
    } else landscape.settings.survey = null
    if (water) {
      lab?.dispose()
      lab = null
      warming = !fixed
      water.set(landscape.settings)
      water.clear()
      spray.dispose()
      discard(scene,site)
    }
    scene = next
    site = landscape
    mode = name
    if(!replant)rig.change(name,site,fixed)
    if (!fixed && mode === 'shore') seconds = 1.84
    // Inland water throws a few larger ribbons instead of a steady sprinkle.
    const ribbons=mode!=='shore'
    spray=createWaterSpray({emitters:params.get('spray')==='0'?[]:ribbons?site.emitters.map(e=>({...e,size:e.size*(e.fall?1.5:1.8)})):site.emitters,track:site.track,seed,budget:mode==='falls'?700:mode==='shore'?2800:mode==='rapids'?72:120,
      families:ribbons})
    if(site.settings.sheet)site.settings.sheet.mist=params.get('spray')!=='0'
    scene.add(spray.object)
    if(!replant)auto = true
    plants.setAttribute('aria-pressed',String(!neutral))
    plants.title=neutral?'Show vegetation':'Hide vegetation'
    if(water)await splashes()
    sound?.set(soundMix())
    if(water)await warm()
    return true
  }
  await choose(names.includes(params.get('scene')) ? params.get('scene') : 'creek')
  water = await createWater({renderer:r,seed,detail:!params.has('lean'),samples,backend:params.get('bake') ?? 'auto',...site.settings,
    dynamics: +(params.get('cells') ?? (params.has('lean') || !r.isWebGPURenderer && !r.extensions.has('EXT_color_buffer_float') ? 0 : 384)),
    mirror: mirrorScale(), sediment:0.72,
    debug: params.get('debug') ?? 'final'})
  await splashes()
  const listener=createWaterListener({water})
  const right=[1,0,0]
  let lastHeard=-Infinity
  if (studyName !== null) {
    const entry = Object.hasOwn(studies, studyName) ? studies[studyName] : null
    if (!entry) throw new Error('Unknown study: ' + studyName)
    if (!entry.scene.includes(mode)) throw new Error('Study ' + studyName + ' needs scene=' + entry.scene.join(' or '))
    lab = await entry.create(scene, water, { params, get cloud() { return mode==='falls' ? splash : null }, spray, renderer: r, camera, site, listener, inspect: params.get('inspect') === '1' })
    if (!fixed) seconds = lab?.clip?.start ?? (mode==='shore'?1.84:0)
  }
  const moment=Number(params.get('moment'))
  if (!fixed && params.has('moment') && Number.isFinite(moment)) {
    seconds=Math.max(0,moment)
    playing=false
  }
  let snellMargin
  function frame(t) {
    const a = Math.sin(t*0.23), b = Math.cos(t*0.21)
    const portrait = camera.aspect < 0.85
    const view = params.get('view')
    const swim=mode==='creek'||mode==='lake'
    if(mode==='lake' && view==='snell'){
      // Move through the illuminated grains, then tilt and widen the
      // lens together. Keep the azimuth independent of the near-vertical pitch.
      const phase=((t-2.1)%13.2+13.2)%13.2
      const d=Math.min(phase,13.2-phase)
      const tilt=T.MathUtils.smoothstep(d,.75,1.81)
      const f=T.MathUtils.smoothstep(d,0,3.54)
      // Drift under the nearest lily, leaving open sky between the pads.
      const drift=T.MathUtils.smoothstep(d,1.82,4.14)
      const x=2.61-.36*f+.146*drift,z=2.83-.67*Math.sin(f*Math.PI*.52)-.158*drift,y=-.428+.089*f
      const elevation=-.128+.168*f+1.489*tilt,yaw=.03+.24*f-.207*drift
      camera.position.set(x,y,z)
      // Keep the refraction cone clear of the dive controls. Captures use the full frame.
      snellMargin ??= fixed ? 0 : T.MathUtils.clamp(1-$('#dive').getBoundingClientRect().top/innerHeight,0,.52)
      const span=Math.min(1-1.08*snellMargin,camera.aspect)
      const wide=2*Math.atan(Math.tan(57*Math.PI/180)/span)*180/Math.PI
      camera.fov=55+(Math.min(158,wide)-55)*tilt
      if(fixed) camera.updateProjectionMatrix()
      else camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*snellMargin*.38*tilt,innerWidth,innerHeight)
      orbit.target.set(x+Math.sin(yaw)*Math.cos(elevation),y+Math.sin(elevation),z-Math.cos(yaw)*Math.cos(elevation))
      camera.lookAt(orbit.target)
      return
    }
    // A study may own the whole pose of a view, including camera roll.
    if (lab?.pose?.(view, t, camera, orbit.target)) return
    if(camera.fov!==46){camera.fov=46;camera.updateProjectionMatrix()}
    if (swim && (params.has('height') || ['split','bottom','window','dive','bank','transit'].includes(view))) {
      const lake = mode==='lake', z=lake?2.35:1.04, x=lake?2.54:.08
      const floor=lake?-.43:-.177
      const phase=(t+1.9)*Math.PI/8, rail=Math.cos(phase)
      const maxDepth=lake?.415:.179
      const transit=rail*(.132+rail*rail*((rail>0?.48:maxDepth)-.132))
      const lookUp=T.MathUtils.smoothstep(-Math.cos(phase-.31),.54,.97)
      const tilt=.01-.29*Math.max(0,rail)+.173*Math.min(0,rail)+1.104*lookUp
      const h=Number(params.get('height') ?? (view==='transit' ? transit :
        view==='split'?0:view==='bank'?.13:floor))
      const pitch=Number(params.get('pitch') ?? (view==='transit'?tilt:view==='bottom'?-.24:view==='window'||view==='dive'?1.06:view==='bank'?-.24:.015))
      const yaw=Number(params.get('yaw') ?? (view==='bank'?(lake?1.12:-.92):0))
      camera.position.set(x,h,z)
      orbit.target.set(x+Math.sin(yaw)*Math.cos(pitch),h+Math.sin(pitch),z-Math.cos(yaw)*Math.cos(pitch))
      camera.lookAt(orbit.target)
      return
    }
    const shots = {
      shore:[-3.04+0.38*a,0.93+0.13*b,1.72+0.15*b,0.04,0.17,-1.62],
      creek:[0.24+a*0.31,1.05+0.09*b,1.92+0.26*b,0.06,-0.04,-0.38],
      falls:[-0.18+a*0.27,0.59+0.12*b,1.65+b*0.22,0.24,0.33,-1.14],
      rapids:[-0.42+a*0.29,0.78+0.08*b,1.79+0.28*b,0.08,-0.03,-0.69],
      rain:[0.16+a*0.23,0.65+0.08*b,1.22+0.11*b,0.01,-0.03,-0.18],
      lake:[3.02+a*0.29,0.71+0.13*b,3.8+b*0.36,3.34,0.16,-2.36],
      eddy:[.364,.674,-.02,.754,-.027,-.985],
      pool:[.665,1.09,-.505,.82,-.02,-1.23],
      stone:[-.134,.779,.226,-.936,-.139,portrait?-.132:-.04],
      release:[-.46,1.56,-.63,.81,-.03,-.982],
      near:[0.13,0.49,1.06,0.05,0,0.26], far:[0.02,3.66,4.52,0,0,-0.4],
      low:[0.1,0.16,1.58,0.04,0.02,-1.2], dive:[0.04,-0.16,1.16,0,0.45,0.16],
      overhead:[0.32,2.85,0.18,0,0,-0.02]
    }
    const [x,y,z,tx,ty,tz] = lab?.shot?.(view) ?? shots[view] ?? shots[mode]
    camera.position.set(x,y+(portrait ? 0.14 : 0),z)
    orbit.target.set(tx,ty,tz)
    camera.lookAt(orbit.target)
  }
  function draw(t, bare = false, warm = false) {
    seconds = t
    if (rig.active && camera.view?.enabled && params.get('view')==='snell') {clearView();panel.update(mode)}
    if (auto && !rig.active) frame(t)
    const now = lab?.time?.(t) ?? t*pace
    const moving = rig.apply(performance.now())
    // A low orbit over the lake's bank must not sink into the earth.
    if(site.lake && !fixed && !rig.active){
      const floor=site.bed(camera.position.x,camera.position.z)+.3
      if(camera.position.y<floor){camera.position.y=floor;camera.lookAt(orbit.target)}
    }
    if(sound && audible){
      camera.updateMatrixWorld()
      const m=camera.matrixWorld.elements
      right[0]=m[0];right[1]=m[1];right[2]=m[2]
      listener.listen(camera.position,now,right,soundMix().current)
      const sheet=site.settings.sheet
      if(t>lastHeard&&t-lastHeard<.15){
        sheet?.events?.(camera.position.x,lastHeard,t,event=>{
          listener.hear({...event,id:'breaker/'+event.id,kind:'break',strength:Math.min(1,.51*event.energy)})
        })
        if(sheet?.spill&&Math.floor(t*3)!==Math.floor(lastHeard*3)){
          const hit=sheet.land[Math.floor(sheet.land.length*.5)]
          listener.hear({...hit,id:'jet/'+Math.floor(t*3),kind:'jet',strength:(sheet.strength??0)*.62})
        }
      }
      lastHeard=t
    }
    lab?.update?.(t)
    if(sound&&audible)listener.flush()
    site.floaters?.(water,now)
    spray.update(now,camera,r.domElement.height)
    if (warm) return water.prepare(scene,camera,now)
    if (bare) r.render(scene,camera)
    else water.render(scene,camera,now)
    dirty = moving
  }
  function startAnimationLoop() {
    if (fixed || animationLoopActive) return
    animationLoopActive = true
    r.setAnimationLoop((time) => update(time))
  }
  function stopAnimationLoop() {
    if (!animationLoopActive) return
    animationLoopActive = false
    r.setAnimationLoop(null)
  }
  function refresh() { dirty = true }
  function resize() {
    snellMargin=undefined
    const dpr = Math.min(1.75,devicePixelRatio,Math.sqrt(2304000/(innerWidth*innerHeight)))
    r.setPixelRatio(quality.ratio(dpr))
    r.setSize(innerWidth,innerHeight)
    camera.aspect = innerWidth/innerHeight
    camera.updateProjectionMatrix()
    if (fixed) draw(seconds)
    else refresh()
  }
  // The notice stays up, and the page responsive, until the shader is ready.
  async function warm() {
    if (fixed) return
    warming = true
    const note = setTimeout(()=>{status.textContent='Preparing water…';status.hidden=false},150)
    try { await draw(seconds,false,true) }
    finally { clearTimeout(note); warming = false }
    status.hidden = true
    refresh()
  }
  function update(now) {
    if (document.hidden) return
    if (warming) return
    const elapsed = last == null ? 0 : Math.min(.09, (now - last) / 1000)
    const clip = lab?.clip
    if (playing) {
      const stepped = seconds + Math.min(.075, elapsed) * (clip?.speed ?? 1)
      seconds = clip ? Math.min(clip.end, stepped) : stepped
      if (clip && stepped >= clip.end) {
        clipEnded = true
        playing = false
        label()
        mute()
      }
    }
    if (playing || dirty || last == null) draw(seconds)
    last = now
  }
  function label() {
    setPlay(playing)
    audio.setAttribute('aria-pressed',audible)
  }
  async function mute() {
    if (context) await (audible && playing && !document.hidden ? context.resume() : context.suspend())
  }
  audio.onclick = async () => {
    audio.disabled = true
    try {
      context ??= new AudioContext()
      await context.resume()
      sound ??= await createWaterSound(context,soundMix())
      audible = !audible
      listener.connect(audible?sound:null)
      await mute()
      refresh()
      label()
    } catch (error) {
      status.textContent = error.message
      status.hidden = false
    } finally { audio.disabled = false }
  }
  pause.onclick = () => {
    clipEnded=false
    if(!playing && lab?.clip && seconds>=lab.clip.end){seconds=lab.clip.start;auto=true}
    playing = !playing; last = undefined; label(); mute()
  }
  function clearView(){
    if(params.get('study')==='optics' && params.get('inspect')==='1'){
      lab?.dispose()
      lab=null
      studying=null
      panel.classList.remove('inspect')
      $('footer').hidden=false
      $('#reset').title='Reset camera'
    }
    if(params.get('view')==='ride'){
      if(clipEnded){clipEnded=false;playing=true;last=undefined;label();mute()}
      if(lab?.clip){lab.dispose();lab=null}
      water.set({reflections:true})
      camera.fov=46
      camera.updateProjectionMatrix()
    }
    if(params.get('view')==='snell'){
      water.set({particleScale:1})
      camera.fov=46
      camera.clearViewOffset()
    }
    const url=new URL(location.href)
    for(const key of ['height','pitch','yaw','swim','view','study','moment','inspect']){
      params.delete(key)
      url.searchParams.delete(key)
    }
    url.searchParams.set('scene',mode)
    history.replaceState(null,'',url)
  }
  $('#reset').onclick = () => { clearView(); rig.reset(); auto = true; panel.update(mode); refresh() }
  panel.choose = async name => {
    const ground=studies[studying]?.terrain
    studying=null
    try{
      if((name!==mode||ground)&&!await choose(name,!!ground))return
      if(lab){lab.dispose();lab=null}
      clearView()
      rig.reset()
      auto=true
      panel.update(mode)
      status.hidden=true
      refresh()
    }catch(error){
      status.textContent=error.message
      status.hidden=false
      console.error(error)
    }
  }
  plants.onclick=async()=>{
    const url=new URL(location.href)
    url.searchParams.set('env',neutral?'original':'plain')
    // Studies can own their own ground, probes and water contacts.
    if(lab){location.assign(url);return}
    const old=neutral
    plants.disabled=true
    try{
      if(old)await preparePlants()
      neutral=!old
      if(!await choose(mode,true)){neutral=old;return}
      params.set('env',url.searchParams.get('env'))
      history.replaceState(null,'',url)
      status.hidden=true
      last=undefined
      refresh()
    }catch(error){
      neutral=old
      status.textContent=error.message
      status.hidden=false
    }finally{plants.disabled=false}
  }
  orbit.addEventListener('change',()=>{auto = false; refresh()})
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0,1,0),0)
  let down
  r.domElement.addEventListener('pointerdown',e=>{down = e.isPrimary ? [e.clientX,e.clientY] : null})
  r.domElement.addEventListener('pointerup',e=>{
    if (!down || Math.hypot(e.clientX-down[0],e.clientY-down[1]) > 5) return
    const x = e.clientX/innerWidth*2-1
    ray.setFromCamera({x,y:1-e.clientY/innerHeight*2},camera)
    const p = ray.ray.intersectPlane(plane,new T.Vector3())
    if (p && playing && site.bed(p.x,p.z) < 0) {
      water.disturb(p.x,p.z,1.35)
      spray.impact(p.x,0,p.z,seconds,1.35)
      sound?.disturb(0.84,x)
    }
  })
  document.addEventListener('visibilitychange',()=>{
    last = undefined
    mute()
    if (document.hidden) stopAnimationLoop()
    else startAnimationLoop()
  })
  window.addEventListener('resize',resize)
  resize()
  await warm()
  label()
  if (!fixed) startAnimationLoop()
  status.hidden = true
  if (fixed) {
    window.renderAt = draw
    window.study = {r,camera,water,choose,get spray(){return spray},get scene(){return scene},get site(){return site},
      look(eye,target,t=seconds) {auto = false; camera.position.fromArray(eye); camera.lookAt(...target); draw(t)}}
    if (lab) Object.assign(window.study, {active: studyName, proof: () => lab?.proof() ?? null,
      chooseView(name) {params.set('view',name);auto=true}})
  } else {
    panel.hidden=params.has('clean')
    // The three optical readouts occupy the bottom of the viewport.
    $('footer').hidden=studyName==='optics' && params.get('inspect')==='1'
    if($('footer').hidden){panel.classList.add('inspect');$('#reset').title='Return to the water scenes'}
  }
  if (!fixed && ['creek','lake'].includes(mode) && (params.has('swim')||params.has('height'))) {
    frame(seconds)
    if(params.has('swim'))rig.preset(params.get('swim'),true)
    else rig.holdFrame()
  }
  window.ready = water.stats
  if (!fixed) Object.defineProperty(window, '__waterySeconds', { get: () => seconds })
}
export const open = () => start().catch(e=>{
  window.failure = e.message
  status.textContent = e.message
  status.hidden = false
  console.error(e)
})
