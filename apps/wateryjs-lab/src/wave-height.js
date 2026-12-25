import { sampleCurrent } from './current.js'
import { still } from './textures.js'
import { headFor, sampleHead } from './stone-head.js'

const mix=(a,b,t)=>a+(b-a)*t
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
function fade(x){
  const u=clamp(x,0,1)
  return u*u*(3-2*u)
}

// Corresponds to waWaterY. Read only the immutable CPU copy of the atlas.
// This keeps floaters in phase without a synchronous GPU history readback.
function layerAt(data,n,layer,x,z){
  const i=Math.floor(x),j=Math.floor(z),mask=n-1
  const u=i&mask,v=(i+1)&mask
  const a=layer*n*n+(j&mask)*n,b=layer*n*n+((j+1)&mask)*n
  return mix(mix(data[4*(a+u)+2],data[4*(a+v)+2],x-i),
    mix(data[4*(b+u)+2],data[4*(b+v)+2],x-i),z-j)-128
}
function bandAt(atlas,index,t,x,z,turn){
  if(turn){
    const u=turn[0]*x-turn[1]*z,v=turn[1]*x+turn[0]*z
    return turn[2]*bandAt(atlas,index,t,u,v)+turn[3]*bandAt(atlas,index,t,-v,u)
  }
  const {n,frames,period,length}=atlas.bands[index]
  const first=atlas.layout.starts[index],f=((t%period+period)%period)*frames/period
  const i=Math.round(f),u=x*n/length-.5,v=z*n/length-.5
  const a=layerAt(atlas.data,n,first+(i-1+frames)%frames,u,v)
  const b=layerAt(atlas.data,n,first+i%frames,u,v)
  const c=layerAt(atlas.data,n,first+(i+1)%frames,u,v)
  return b+(a-b)*.5*(.5-f+i)**2+(c-b)*.5*(.5+f-i)**2
}
function shoreAt(bank,x,z){
  if(!bank)return 1
  const {minX,minZ,maxX,maxZ,width:w,height:h,data}=bank
  const u=(x-minX)*(w-1)/(maxX-minX),v=(z-minZ)*(h-1)/(maxZ-minZ)
  const edge=Math.min((u+.5)/w,(v+.5)/h,(w-.5-u)/w,(h-.5-v)/h)
  if(edge<=0)return 1
  const i=clamp(Math.floor(u),0,w-2),j=clamp(Math.floor(v),0,h-2),k=4*(i+w*j)
  const f=clamp(u-i,0,1)
  const d=mix(mix(data[k],data[k+4],f),mix(data[k+w*4],data[k+w*4+4],f),clamp(v-j,0,1))
  return mix(1,(d-128)/127,fade(edge/.022))
}
// Shorter waves change direction faster. In calm playback give these
// wavelengths a longer interval, keeping full-rate advection at speed 1.
export function ripplePhase(phase,speed) {
  return phase*(.52+.48*Math.min(speed,1))
}
// Anchor changes at the last drawn frame so editing a playback rate
// keeps the same displacement and lighting, even far into a session.
export const zeroTime=Object.freeze({seconds:0,phase:0,short:0,fine:0,light:0})
export function waveTime(seconds,cfg,origin,out){
  const dt=seconds-origin.seconds,speed=cfg.surfaceSpeed??1
  const phase=dt*speed,short=ripplePhase(phase,speed)
  out.phase=origin.phase+phase
  out.short=origin.short+short
  out.fine=origin.fine+ripplePhase(short,speed)
  out.light=origin.light+dt*(cfg.causticSpeed??1)
  out.seconds=seconds
  return out
}
export function waveHeight(atlas,cfg,x,z,seconds,scratch,origin=zeroTime,wake,weatherTime=seconds){
  const {phase,short}=waveTime(seconds,cfg,origin,scratch)
  const current=sampleCurrent(cfg.field??still,x,z,scratch)
  current.x=cfg.current[0]+current.x*cfg.flow
  current.z=cfg.current[1]+current.z*cfg.flow
  if(wake)wake.perturb(x,z,seconds,current)
  const vx=current.x,vz=current.z
  const driftX=phase*(cfg.current[0]+.016),driftZ=phase*(cfg.current[1]+.009)
  const field=cfg.weatherField
  // Hold weather at the caller's tick during a material derivative.
  field?.advance(weatherTime)
  const weather=field?.sample(x,z,scratch)
  const wind=weather?.long??cfg.wind
  const gain=weather?.short!=null?.19+.9*Math.min(1.47,weather.short):1
  const swell=bandAt(atlas,0,phase,x-driftX,z-driftZ,field?.first)
  let ripples
  if(vx*vx+vz*vz<.00001) ripples=bandAt(atlas,1,short,x,z,field?.second)
  else {
    const a=((short%.81)/.81+1)%1,b=(a+.5)%1
    const u=(a-.5)*.81,v=(b-.5)*.81
    ripples=mix(bandAt(atlas,1,short,x-vx*u,z-vz*u,field?.second),
      bandAt(atlas,1,short,x-vx*v,z-vz*v,field?.second),fade(Math.abs(2*a-1)))
  }
  const d=shoreAt(cfg.bank,x,z),t=seconds%100
  const h=(swell*(.00032+.00038*wind)+ripples*.00012*gain)*mix(.43,1,fade(d/.53))
  const wash=.66*Math.sin(3.51858377*t+7.82*d+x*1.76-z*.57)+.34*Math.sin(4.71238898*t+11.7*d-x*2.15+z*1.61)
  const core=wake?Math.min(1,current.foam*cfg.flow):0
  const rest=headFor(cfg.field,cfg.bank)
  const head=(cfg.field?.stoneFlow&&cfg.bank ? (.0032-.022*Math.min(.66,vx*vx+vz*vz))*Math.max(core,rest?0:1-fade((d-.19)/.43))-.0042*core : 0)+
    (rest?sampleHead(rest,x,z,seconds)*cfg.flow*cfg.flow:0)
  const lip=cfg.bank ? .0036*cfg.runup*Math.exp(-Math.abs(d)/.021) : 0
  return cfg.level+cfg.waves*(h+head+lip+wash*(.005+.019*wind)*cfg.runup*(1-fade((d-.09)/.80)))
}
