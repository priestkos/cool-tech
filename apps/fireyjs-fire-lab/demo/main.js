import { PCFShadowMap, WebGLRenderer } from 'three'
import { makeStudy } from './study.js'
import { makeLens } from './lens.js'
import { studioMap } from './studio.js'
import { catalog,findScene } from './catalog.js'
import { mountLab } from './ui.js'
import { attachInput } from './input.js'
import { makeTrack } from './soundtrack.js'
import { applyControls,linkOf,maxSeek,pose,startState,studyKey } from './session.js'
import { qualities } from '../src/presets.js'
import { icon } from './icons.js'
import { acquireFlow } from '../src/field.js'

const boot=document.getElementById('boot')
const stage=document.getElementById('stage')
const lab=document.getElementById('lab')
boot.insertAdjacentHTML('afterbegin',icon('flame'))
const params=new URLSearchParams(location.search)

async function graphics(){
  if(!params.has('gl')&&(navigator.gpu||params.has('gpu'))){
    const {WebGPURenderer}=await import('three/webgpu')
    const native=new WebGPURenderer()
    try{
      await native.init()
      if(native.backend.isWebGPUBackend)return native
      if(params.has('gpu'))throw Error('WebGPU unavailable')
    }catch(error){if(params.has('gpu'))throw error}
    finally{if(!native.backend?.isWebGPUBackend)native.dispose()}
  }
  return new WebGLRenderer({powerPreference:'high-performance'})
}

// The first draw can return while the driver still builds pipelines.
// Wait once per study before starting its clock and sound. No GPU reads
// or synchronisation occur during playback.
async function firstImage(renderer){
  if(renderer.isWebGPURenderer){
    await renderer.backend.device.queue.onSubmittedWorkDone()
    return
  }
  const gl=renderer.getContext()
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!fence)return
  gl.flush()
  try{
    while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
      await new Promise(resolve=>setTimeout(resolve,12))
  }finally{gl.deleteSync(fence)}
}

async function start(){
  const renderer=await graphics()
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=PCFShadowMap
  const canvas=renderer.domElement
  canvas.tabIndex=0
  stage.appendChild(canvas)
  const environment=studioMap(),lens=await makeLens(renderer)
  // Hold a single copy across studies, including those without smoke.
  const flow=acquireFlow(),track=makeTrack()
  let study,state,last,timer,raf,epoch=0,dead=false,loading=false,dirty=false,hidden=false
  let measured=0,frameCount=0,nextDue=0,bufferedSeek,windStep
  const frames={renderer:renderer.isWebGPURenderer?'WebGPU':'WebGL 2',fps:0,draws:0,width:0,height:0}
  const api={action,change,choose,seek:queueSeek,invalidate,describe}
  const ui=mountLab(api)
  const get=()=>({study,state})
  const detach=attachInput(canvas,ui,api,get)
  function describe(){
    if(!study||!state)return
    ui.clock(state.seconds,frames,study.effect.state,study.effect.fire?.state.radiance??1)
  }
  function metrics(){
    return {...frames,streaming:track.streaming,time:state?.seconds??0,id:study?.entry.id??null,paused:state?.paused??true,lit:state?.lit??false,
      loading,ended:!!state?.ended,running:!!timer||!!raf,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}
  }
  function render(now=performance.now()){
    if(windStep){
      const amount=state.paused?1:Math.min(1,Math.max(0,(state.seconds-windStep.start)/.214))
      const mix=amount*amount*(3-2*amount)
      windStep.current=windStep.from+(state.wind-windStep.from)*mix
      study.effect.set({wind:[windStep.current,state.area?.23:0]})
      if(amount===1)windStep=null
    }
    // A link or a backwards scrub can start just before a cooling cue.
    // Split the time step at the valve change, even at fast playback.
    if(state.lava&&state.lit&&state.offAt!=null&&state.seconds>=state.offAt){
      study.effect.update(state.offAt)
      study.effect.extinguish(state.quench)
      state.lit=false
      ui.transport()
    }
    const s=study.update(state.seconds)
    const mode=({raw:1,bloom:2,luminance:3,depth:4,focus:5})[state.debug]??0
    const optics=study.optics?.(state)
    Object.assign(frames,lens.render(study.scene,study.camera,{
      distance:study.focus(),geometryKey:study.geometryKey(),aperture:state.quality==='preview'||(!mode&&state.debug!=='final')?0:study.aperture,
      foregroundOnly:study.entry.id==='ash',mode,haze:optics,exposure:state.exposure,strength:(state.debug==='final'||mode) ? .54 : 0
    }))
    frames.draws++
    frameCount++
    if(now-measured>=600) {
      frames.fps=frameCount*1000/(now-measured)
      frameCount=0;measured=now
    }
    if(state.lit&&((state.consumable&&!s.lit)||
        (study.entry.id==='ash'&&s.progress===1&&s.power<=.0001)||
        (state.area&&s.active===0&&!study.effect.front.embers?.count&&!study.effect.front.heat.some(v=>v>.101)))){
      study.effect.extinguish()
      state.lit=false;state.offAt=state.seconds;ui.transport()
    }
    const idle=study.effect.needsFrame===false
    const complete=idle && ((study.entry.id==='ash'&&s.progress===1) ||
      (state.area&&s.progress>.84) || (state.consumable&&s.fuel<=.018) ||
      (['cast','temper'].includes(study.entry.id)&&s.elapsed>=9))
    if(complete&&!state.ended){
      state.ended=true
      state.heldAtEnd=!state.paused
      state.paused=true
      state.lit=false
      ui.transport()
    }
    frames.idle=idle
    if(!hidden)describe()
    if(loading||idle)track.quiet()
    else track.sync(study,state)
    dirty=false
  }
  function stop(){
    clearTimeout(timer);cancelAnimationFrame(raf)
    timer=raf=0;last=undefined;nextDue=0
    measured=performance.now();frameCount=0
  }
  function schedule(){
    if(dead||document.hidden||loading||!study||timer||raf)return
    if(!dirty&&(state.paused||study.effect.needsFrame===false))return
    const delay=dirty?0:nextDue-performance.now()
    const request=()=>{timer=0;raf=requestAnimationFrame(loop)}
    if(delay>10)timer=setTimeout(request,delay-9)
    else request()
  }
  function loop(now){
    raf=0
    if(document.hidden||dead||!study||loading)return
    const step=1000/state.fps
    if((!dirty&&now<nextDue-1.6)||(last!==undefined&&now-last<(dirty?15.8:.61*step))){schedule();return}
    if(bufferedSeek!=null){
      resetTo(bufferedSeek,state.offAt)
      bufferedSeek=undefined
    }else if(!state.paused&&last!==undefined)state.seconds+=Math.max(0,Math.min(.12,(now-last)/1000))*state.speed
    last=now
    nextDue=nextDue>now-.87*step&&nextDue<=now+1.6?nextDue+step:now+step
    try{render(now);schedule()}catch(e){stop();fail(e)}
  }
  function invalidate(){dirty=true;schedule()}
  function resize(){
    if(!study||dead)return
    const w=innerWidth,h=innerHeight
    const dpr=Math.min(devicePixelRatio,qualities[state.quality].dpr,Math.sqrt(3390000/(w*h)))
    if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr)
    if(renderer.domElement.width!==Math.floor(w*dpr)||renderer.domElement.height!==Math.floor(h*dpr))renderer.setSize(w,h,false)
    frames.width=canvas.width;frames.height=canvas.height
    study.resize(w,h,ui.measure())
    invalidate()
  }
  function resetTo(seconds,offAt){
    const effect=study.effect
    state.seconds=seconds;windStep=null
    state.lit=true;state.ended=false;state.heldAtEnd=false;delete state.offAt
    effect.reset()
    applyControls(study,state)
    if(state.lava&&offAt!=null)state.offAt=offAt
    else if(offAt!=null&&offAt<=seconds){
      effect.update(offAt)
      effect.extinguish()
      state.lit=false;state.offAt=offAt
    }
    ui.transport()
  }
  function seek(t){
    if(!Number.isFinite(t)||t<0||t>maxSeek)throw RangeError('Time outside playback range')
    bufferedSeek=undefined
    stop()
    resetTo(t,state.offAt)
    render()
    schedule()
  }
  function queueSeek(t){
    bufferedSeek=t
    invalidate()
  }
  async function show(query,inherit,settings=false){
    if(dead)return
    const p=new URLSearchParams(query)
    const id=findScene(p.get('scene')).id
    const token=++epoch
    loading=true
    lab.inert=stage.inert=true
    track.quiet()
    lab.setAttribute('aria-busy','true')
    stop()
    bufferedSeek=undefined
    let next,previous
    try{
      // Let the console show the busy state before building new assets.
      if(study&&!hidden&&!document.hidden){
        ui.busy(findScene(id))
        await new Promise(resolve=>setTimeout(resolve,24))
        if(dead||token!==epoch)return
      }
      next=await makeStudy({renderer,id,environment,sceneDepth:p.has('slabs')?null:lens.sceneDepth,...studyKey(p)})
      if(dead||token!==epoch){next.dispose();return}
      const opts=startState(p,next)
      if(inherit)Object.assign(opts,inherit)
      applyControls(next,opts)
      next.view(opts.view)
      pose(next,p)
      // Allow the renderer to reuse programs shared by adjacent studies.
      // Keep the outgoing study alive through the first frame.
      previous=study
      study=next;state=opts;windStep=null
      hidden=p.has('clean')
      canvas.setAttribute('aria-label',study.entry[state.lang])
      ui.immersive(hidden,false)
      ui.show(study.entry,state,settings)
      if(state.cutAt!=null)resetTo(state.seconds,state.cutAt)
      resize()
      await lens.prepare(study.scene,study.camera,!previous||opts.seconds<.033||!state.lit)
      if(dead||token!==epoch)return
      render()
      await firstImage(renderer)
      if(dead||token!==epoch)return
      boot.hidden=true
      if(!previous&&!document.hidden){
        // Present the first image with the actual console. End the busy
        // animation before starting time so the compositor can upload the
        // instrument textures while the first frame is held.
        lab.removeAttribute('aria-busy')
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        if(dead||token!==epoch)return
      }
      nextDue=performance.now()+1000/state.fps
      measured=performance.now();frameCount=0;frames.fps=0
      if(!frames.idle)track.sync(study,state,true)
      if(!hidden&&state.area&&!settings&&!state.paused){
        ui.feedback(ui.groundHint(),3800)
      }
      document.body.dataset.ready='true'
    }catch(e){
      if(next&&study!==next)next.dispose()
      if(token===epoch)throw e
    }finally{
      previous?.dispose()
      if(token===epoch){
        loading=false
        lab.inert=stage.inert=false
        lab.removeAttribute('aria-busy')
        schedule()
      }
    }
  }
  function route(id){
    const url=new URL(location.href)
    const search=new URLSearchParams({scene:id})
    if(state.quality!=='balanced')search.set('quality',state.quality)
    if(state.seed!==6138)search.set('seed',state.seed)
    if(state.lang==='de')search.set('lang',state.lang)
    if(state.fps===60)search.set('fps',60)
    for(const key of ['gl','gpu'])if(params.has(key))search.set(key,'')
    if(hidden)search.set('clean','')
    url.search=search.toString()
    history.replaceState(null,'',url)
    return search
  }
  function choose(id){
    const inherit={paused:state.paused&&!(state.ended&&state.heldAtEnd),speed:state.speed,audio:state.audio,volumeGain:state.volumeGain,haze:state.haze}
    return show(route(id),inherit).catch(fail)
  }
  function change(key,value,heatAtGrab){
    if(!study||loading)return
    if(state.lava&&(key==='thermal'||key==='intensity'||key==='cooling')){
      const command=key==='cooling'?-value:value
      const fx=study.effect
      if(command>0){
        state.intensity=Math.min(command,1)
        fx.set({intensity:state.intensity})
        if(!state.lit)fx.ignite()
        state.lit=true
        delete state.offAt
      }else{
        if(heatAtGrab!=null&&heatAtGrab!==state.intensity){
          state.intensity=heatAtGrab
          fx.set({intensity:heatAtGrab})
        }
        state.quench=Math.min(1,-command)
        if(state.lit)state.offAt=state.seconds
        state.lit=false
        fx.extinguish(state.quench)
      }
      ui.transport()
      invalidate()
      return
    }
    if(key==='fps'){
      state.fps=value===60?60:30
      stop();invalidate()
      return
    }
    if(key==='wind'&&!state.paused&&study.effect.needsFrame){
      const from=windStep?.current??state.wind
      windStep={from,current:from,start:state.seconds}
      state.wind=value
      invalidate()
      return
    }
    state[key]=value
    if(key==='view')study.view(value)
    else if(key==='lang'){
      ui.show(study.entry,state,true)
      canvas.setAttribute('aria-label',study.entry[value])
      route(study.entry.id)
      resize()
    }else if(key==='seed'||key==='quality'){
      const search=new URL(linkOf(study,state,renderer)).searchParams
      if(hidden)search.set('clean','')
      route(study.entry.id)
      show(search,{paused:state.paused,speed:state.speed,audio:state.audio,volumeGain:state.volumeGain},true).catch(fail)
      return
    }else{
      applyControls(study,state)
      if(key==='burn'&&value&&state.paused)resetTo(state.seconds)
      if(key==='volumeGain')track.sync(study,state,true)
    }
    invalidate()
  }
  function frame({time,orbit}={}){
    if(orbit)Object.assign(study.orbit,orbit)
    if(time!=null){
      if(!Number.isFinite(time)||time<0)throw RangeError('Invalid frame time')
      if(time<state.seconds)resetTo(time,state.offAt)
      state.seconds=time
    }
    render()
    return canvas
  }
  function still({time,orbit,quality=.955,mime='image/jpeg'}={}){
    return frame({time,orbit}).toDataURL(mime,quality)
  }
  async function action(key){
    if(!study||loading)return
    const t=ui.txt
    try {
      if(key==='prev'||key==='next'){
        const step=key==='prev'?-1:1
        await choose(catalog[(catalog.indexOf(study.entry)+catalog.length+step)%catalog.length].id)
        return
      }
      if(key==='play'){
        if(state.ended)resetTo(0)
        state.paused=!state.paused
        stop()
        ui.transport()
        track.sync(study,state,true)
      }else if(key==='toggle'){
        const fx=study.effect
        if(state.ended){
          resetTo(0);state.paused=false;stop()
        }else if(state.lit){
          if(state.lava)state.quench=1
          fx.extinguish()
          state.lit=false;state.offAt=state.seconds
        }else{
          if(state.area){if(fx.state.progress>.84)resetTo(0);fx.start()}
          else fx.ignite()
          state.lit=true;delete state.offAt
        }
        track.cue(study,state)
        if(state.paused)state.seconds+=state.lit?.44:state.lava?1.86:.55
        ui.transport()
      }else if(key==='restart'){
        stop();bufferedSeek=undefined
        if(state.ended)state.paused=false
        resetTo(0)
      }else if(key==='shot'){
        const a=document.createElement('a')
        a.href=still({mime:'image/png'})
        a.download='FireyJS-'+study.entry.id+'-'+Math.round(state.seconds*1000)+'.png'
        a.click()
        return
      }else if(key==='hide'){
        hidden=!hidden
        ui.immersive(hidden)
        resize()
      }else if(key==='sound'){
        await track.toggle(study,state)
        if(state.audio&&state.paused)ui.feedback(t('Ton bei Wiedergabe','Sound will start with playback'))
        ui.transport()
      }else if(key==='copy'){
        await navigator.clipboard.writeText(linkOf(study,state,renderer))
        const b=document.getElementById('copy')
        if(!b)return
        const title=b.innerHTML
        b.innerHTML=icon('check')+t('Link kopiert','Link copied')
        setTimeout(()=>{if(b.isConnected)b.innerHTML=title},1700)
      }else if(key==='screen'){
        if(!document.fullscreenElement)await document.documentElement.requestFullscreen()
        else await document.exitFullscreen()
      }
      invalidate()
    } catch (error){
      ui.feedback(t('Funktion nicht verfügbar','Unavailable')+' · '+error.message)
    }
  }
  const visibility=()=>{
    stop()
    if(document.hidden)track.quiet()
    else invalidate()
  }
  const fullscreen=()=>{if(study){ui.transport();resize()}}
  const leave=e=>{if(e.persisted){stop();track.quiet()}else dispose()}
  const restore=e=>{if(e.persisted)visibility()}
  addEventListener('resize',resize)
  addEventListener('pagehide',leave)
  addEventListener('pageshow',restore)
  document.addEventListener('fullscreenchange',fullscreen)
  document.addEventListener('visibilitychange',visibility)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();track.quiet()})
  canvas.addEventListener('webglcontextrestored',()=>location.reload())
  function dispose(){
    if(dead)return
    dead=true;epoch++
    stop();detach()
    removeEventListener('resize',resize)
    removeEventListener('pagehide',leave)
    removeEventListener('pageshow',restore)
    document.removeEventListener('fullscreenchange',fullscreen)
    document.removeEventListener('visibilitychange',visibility)
    study?.dispose();flow.release();environment.dispose();lens.dispose();track.dispose()
    renderer.dispose()
    canvas.remove()
  }
  if(import.meta.hot)import.meta.hot.dispose(dispose)
  window.fireyLab={get,show,choose,change,action,seek,frame,still,metrics,dispose}
  await show(params)
}
function fail(error){
  console.error(error)
  boot.hidden=true
  const label=document.getElementById('error')
  label.hidden=false
  label.textContent='FireyJS · '+error.message
  const anchor=document.createElement('a')
  const link=new URL(location.href)
  link.searchParams.delete('gpu');link.searchParams.set('gl','')
  anchor.href=link.toString()
  anchor.textContent='WebGL 2'
  label.appendChild(anchor)
}
start().catch(fail)
