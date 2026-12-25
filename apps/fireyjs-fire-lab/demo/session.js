import { fireDebug, palettes, qualities } from '../src/fire.js'
import { clamp } from '../src/math.js'

const valid=(s,table,fallback)=>Object.hasOwn(table,s)?s:fallback
const check=(s,values,fallback)=>values.includes(s)?s:fallback
export const maxSeek=3600
const speeds=[.1,.25,.5,1,1.5,2,4]
const finite=(n,lo,hi,d)=>n!=null&&Number.isFinite(+n)?clamp(+n,lo,hi):d

export function studyKey(params){
  return {
    quality:valid(params.get('quality'),qualities,'balanced'),
    seed:Math.trunc(finite(params.get('seed'),0,2147483647,6138))
  }
}

export function startState(params,study) {
  const {entry,effect}=study, {id,group}=entry
  const get=k=>params.get(k), has=k=>params.has(k)
  const value=(k,min,max,def)=>finite(get(k),min,max,def)
  const engine=group===7, area=!!effect.front, profile=effect.fire?.profile, kind=profile?.kind
  const natural=profile?.palette, space=['hall','vacuum'].includes(id)
  const lava=['lava','magma'].includes(id)
  const tint=natural&&!['ember','spark','arc'].includes(kind)&&!lava
  const consumable=!!effect.state.thermal
  const volume=!!(lava||id==='ash'||tint||kind==='arc')
  const particles=!!profile?.sparks
  const defaultSmoke=id==='ash'||area?1:lava?.33:profile?.smoke??0
  const burnRate=value('burn',0,40,0)
  const power=value('intensity',0,engine?1.35:group===5||lava?1:1.75,1)
  const cooling=value('cooling',0,1,0)
  return {
    ...studyKey(params),area,volume,particles,consumable,engine,lava,
    smoky:defaultSmoke>0||kind==='wick',shimmer:!space&&id!=='ash'&&(!area&&id!=='temper'),
    lang:get('lang')==='de'?'de':'en',audio:false,volumeGain:.67,lit:true,
    speed:check(+get('speed'),speeds,1),fps:check(+get('fps'),[30,60],30),haze:!has('steady'),
    // The valve keeps its last positive setting when heat is cut.
    // An old link with just "off" still requests a full quench.
    intensity:lava?power||1:power,quench:value('quench',0,1,cooling||(power===0?0:1)),
    cutAt:has('off')?value('off',0,maxSeek,0):lava&&(!power||cooling||has('quench'))?0:null,
    angle:value('angle',-17,17,0),pressure:value('pressure',0,1,space?0:1),
    wind:value('wind',-6,6,area?1.86:id==='ash'?.82:kind==='wick'?.12:.39),
    rain:value('rain',0,1,0),cooling:lava?0:cooling,smoke:value('smoke',0,2,defaultSmoke),
    sparks:value('sparks',0,2,lava?.57:1),exposure:value('exposure',.35,1.9,1),
    burn:consumable&&burnRate>0,burnRate:burnRate||1,
    palette:tint?valid(get('palette'),palettes,natural):null,
    debug:has('raw')?'raw':valid(get('debug'),{...fireDebug,raw:7,bloom:8,luminance:9,depth:10,focus:11},'final'),
    view:check(get('view'),['design','near','far','side','top'],'design'),
    paused:has('paused')||(!has('play')&&(has('t')||matchMedia('(prefers-reduced-motion: reduce)').matches)),
    seconds:value('t',0,maxSeek,entry.time),duration:engine?24:id==='spark'?5.46:group===5?12:area?40:30
  }
}

export function applyControls(study,opt) {
  const changes={
    intensity:opt.intensity,wind:[opt.wind,opt.area?.23:0],smoke:opt.smoke,sparks:opt.sparks,
    debug:valid(opt.debug,fireDebug,'final')
  }
  if(opt.palette)changes.palette=opt.palette
  if(opt.consumable)changes.burnRate=opt.burn?opt.burnRate:0
  if(opt.area)changes.rain=opt.rain
  if(opt.lava||study.entry.group===5)changes.cooling=opt.cooling
  if(opt.engine){
    changes.gimbal=[0,opt.angle*Math.PI/180]
    changes.pressure=opt.pressure
  }
  study.effect.set(changes)
}

export function pose(study,params){
  const o=study.orbit
  for(const [key,field,lo,hi] of [['az','yaw',-32,32],['el','pitch',-1.42,1.52],['zoom','zoom',.27,2.4],['pan','pan',-.55,.55]]){
    o[field]=finite(params.get(key),lo,hi,o[field])
  }
}

export function linkOf(study,state,renderer){
  const url=new URL(location.href)
  const {yaw,pitch,zoom,pan}=study.orbit
  const azimuth=yaw%(Math.PI*2)
  const p=new URLSearchParams({scene:study.entry.id,t:Math.min(maxSeek,state.seconds).toFixed(3),
    seed:state.seed,quality:state.quality,lang:state.lang,view:state.view,az:azimuth.toFixed(5),el:pitch.toFixed(5),
    zoom:zoom.toFixed(4),pan:pan.toFixed(5)})
  for(const k of ['wind','palette','debug','intensity','smoke','sparks','exposure','angle','pressure','cooling','rain','speed']){
    if(state[k]!=null)p.set(k,state[k])
  }
  if(state.fps===60)p.set('fps',60)
  if(state.burn)p.set('burn',state.burnRate)
  if(!state.haze)p.set('steady','')
  if(state.lava){
    p.delete('cooling')
    if(state.offAt!=null){
      p.set('off',state.offAt)
      p.set('quench',state.quench)
    }
  }else if(!state.lit)p.set('off',state.offAt??0)
  if(renderer.isWebGPURenderer)p.set('gpu','')
  else p.set('gl','')
  url.search=p.toString()
  return url.href
}
