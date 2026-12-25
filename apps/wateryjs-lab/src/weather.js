import {DataTexture,LinearFilter} from 'three'
import {streamNoise} from './plunge.js'

const tau=Math.PI*2,angles=12,rate=30
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const finite=(x,otherwise=0)=>Number.isFinite(x)?x:otherwise

// Copy numeric state immediately. Weather systems often reuse one mutable
// object. Air velocity is a direction and forcing, never a current.
export function readWeather(state,out={}){
  const u=finite(state.windX),v=finite(state.windZ),length=Math.hypot(u,v)
  out.wind=clamp(finite(state.wind,length),0,2)
  out.windX=length>1e-6?u/length:Math.sin(.48)
  out.windZ=length>1e-6?v/length:Math.cos(.48)
  out.gust=clamp(finite(state.gust,finite(state.gusts)))
  out.rain=clamp(finite(state.rain));out.snow=clamp(finite(state.snow))
  out.snowCover=clamp(finite(state.snowCover))
  out.wetness=clamp(finite(state.wetness))
  out.cloud=clamp(finite(state.clouds,finite(state.cloud)))
  out.night=clamp(finite(state.night));out.fog=clamp(finite(state.fog))
  out.strike=state.strike?.id??null
  out.airTemperature=finite(state.airTemperature,null)
  return out
}

// Fixed spectral orientations. Rotate a second band by 90 degrees and
// crossfade amplitudes on the unit circle, preserving variance. Rotating
// coordinates continuously would make crests spin about the world origin.
function direction(angle,heading,out){
  const q=(angle-heading)/(Math.PI*.5)
  const l=Math.floor(q),blend=(q-l)*Math.PI*.5
  out[0]=Math.round(Math.cos(l*Math.PI*.5))
  out[1]=Math.round(Math.sin(l*Math.PI*.5))
  out[2]=Math.cos(blend);out[3]=Math.sin(blend)
}

// A bounded wind exposure atlas over the host coastline. Optional roof
// returns 0 outdoors, 1 for a completely sheltered sample.
export function createWaterWeather({minX=-8,maxX=8,minZ=-8,maxZ=8,width=48,height=48,
    depthAt=()=>1,roof=()=>0,recovery=6,seed=6138,source,externalDrops=false}={}){
  if(![minX,maxX,minZ,maxZ,recovery].every(Number.isFinite)||minX>=maxX||minZ>=maxZ||
      recovery<=0||![width,height].every(n=>Number.isInteger(n)&&n>=4&&n<=256)||
      typeof depthAt!=='function'||typeof roof!=='function'||source&&typeof source!=='function')
    throw RangeError('Invalid weather field')
  const n=width*height,dx=(maxX-minX)/(width-1),dz=(maxZ-minZ)/(height-1)
  const fetch=new Float32Array(angles*n),open=new Float32Array(n)
  const low=new Float32Array(n),high=new Float32Array(n),rain=new Float32Array(n)
  const bytes=new Uint8Array(n*4),noise=streamNoise(seed^0x98172)
  const first=new Float32Array(4),second=new Float32Array(4)
  const exposure=(x,z)=>{const d=depthAt(x,z);if(!Number.isFinite(d))throw RangeError('Invalid weather depth');return d}
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k++){
    const x=minX+dx*i,z=minZ+dz*j
    if(exposure(x,z)<=0)continue
    open[k]=1-clamp(roof(x,z))
    for(let b=0;b<angles;b++){
      const ux=Math.sin(tau*b/angles),uz=Math.cos(tau*b/angles)
      let span=0
      for(let m=1;m<=16;m++){
        const d=recovery*(m/16)**1.39
        if(exposure(x-ux*d,z-uz*d)<=0)break
        span=d
      }
      fetch[b*n+k]=(.14+.86*smooth(span/recovery))*open[k]
    }
  }
  const input=readWeather({wind:.26}),snapshot={}
  const box=[minX-.5*dx,minZ-.5*dz,1/(width*dx),1/(height*dz)]
  let tick=-1,phaseX=0,phaseZ=0,long=0,short=0,version=0,disposed=false
  const maps=new Map()
  function set(state){readWeather(state,input)}
  function reset(){
    tick=-1;phaseX=phaseZ=0;low.fill(0);high.fill(0);rain.fill(0)
  }
  const delta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
  function step(now,initial){
    const t=now/rate,state=source?readWeather(source(t),snapshot):input
    const yaw=Math.atan2(state.windX,state.windZ)
    if(initial){long=short=yaw;phaseX=t*state.windX*1.94;phaseZ=t*state.windZ*1.94}
    else {
      long+=delta(yaw,long)*.0182
      short+=delta(yaw,short)*.0945
      const speed=(.72+state.wind*2.35)/rate
      phaseX+=speed*state.windX;phaseZ+=speed*state.windZ
    }
    direction(long,.48,first);direction(short,.26,second)
    const key=(short/tau-Math.floor(short/tau))*angles,lo=Math.floor(key)%angles
    const a=lo*n,b=((lo+1)%angles)*n,f=key-Math.floor(key)
    const shade=(1-.81*state.cloud)*(1-.83*state.night)
    for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k++){
      const exposure=fetch[a+k]*(1-f)+fetch[b+k]*f
      const x=minX+i*dx,z=minZ+j*dz
      const band=noise((x-phaseX)*.27,(z-phaseZ)*.27)
      const patch=smooth(.47+.84*band+.27*noise(.57*x-.48*phaseX,.66*z-.49*phaseZ))
      const wind=clamp(state.wind*(1-state.gust*.37)+1.08*state.gust*patch,0,2)
      const energy=wind*wind*exposure
      high[k]+=(energy-high[k])*(initial?1:energy>high[k]?.146:.068)
      low[k]+=(energy-low[k])*(initial?1:energy>low[k]?.021:.012)
      const wet=state.rain*open[k]
      rain[k]+=(wet-rain[k])*(initial?1:wet>rain[k]?.195:.05)
      bytes[4*k]=Math.round(127.5*Math.sqrt(low[k]))
      bytes[4*k+1]=Math.round(127.5*Math.sqrt(high[k]))
      bytes[4*k+2]=externalDrops?0:Math.round(255*rain[k])
      bytes[4*k+3]=Math.round(255*clamp(shade+.14*state.cloud*band))
    }
    tick=now
  }
  function advance(t){
    if(disposed)throw Error('Weather disposed')
    if(!Number.isFinite(t))throw RangeError('Invalid weather time')
    const goal=Math.max(0,Math.floor(t*rate+1e-6))
    if(goal===tick)return
    if(goal<tick||goal-tick>rate*18)reset()
    if(tick<0)step(Math.max(0,goal-18*rate),true)
    while(tick<goal)step(tick+1,false)
    version++
  }
  function sample(x,z,out={}){
    if(tick<0)advance(0)
    const u=clamp((x-minX)/dx,0,width-1),v=clamp((z-minZ)/dz,0,height-1)
    const i=Math.min(width-2,Math.floor(u)),j=Math.min(height-2,Math.floor(v))
    const k=4*(i+width*j),q=k+4*width,g=u-i,h=v-j
    const read=n=>((bytes[k+n]*(1-g)+bytes[k+n+4]*g)*(1-h)+(bytes[q+n]*(1-g)+bytes[q+n+4]*g)*h)/255
    out.long=2*read(0);out.short=2*read(1);out.rain=read(2);out.light=read(3)
    out.windX=Math.sin(short);out.windZ=Math.cos(short)
    return out
  }
  function texture(gpu){
    if(tick<0)advance(0)
    let stored=maps.get(gpu)
    if(!stored){
      const texture=new DataTexture(gpu?bytes.slice():bytes,width,height)
      texture.minFilter=texture.magFilter=LinearFilter
      texture.name='WateryJS · fetch, capillaries and rainfall'
      stored={texture,version:-1};maps.set(gpu,stored)
    }
    if(stored.version!==version){
      if(gpu)for(let j=0;j<height;j++)stored.texture.image.data.set(bytes.subarray(j*width*4,(j+1)*width*4),(height-1-j)*width*4)
      stored.texture.needsUpdate=true;stored.version=version
    }
    return stored.texture
  }
  function dispose(){for(const m of maps.values())m.texture.dispose();maps.clear();disposed=true}
  return {advance,set,reset,sample,texture,dispose,first,second,box,externalDrops,
    get time(){return tick/rate},get version(){return version},get state(){return source?snapshot:input}}
}
