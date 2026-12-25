import { sampleCurrent } from './current.js'

// A shared phase window for the signed velocity map and the foam knots.
// Staggered left/right releases have different ages, radii and strengths.
// The 20 s window is the cheap reference profile. Longer windows (40 or
// 60 s) keep the same event density but stagger every release with its
// own seed, so a long watch never sees the same spiral twice inside it.
export const wakePeriod=20
export const wakePeriods=[20,40,60]
export const wakeLimit=24
const rate=60
export const wakeWidth=12
const stride=wakeWidth*wakeLimit
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const wrap=(k,n)=>(k%n+n)%n

export function bankDistance(bank){
  const w=bank.width,h=bank.height
  const bx=(w-1)/(bank.maxX-bank.minX),bz=(h-1)/(bank.maxZ-bank.minZ)
  const g=bank.data
  return (x,z)=>{
    const u=(x-bank.minX)*bx,v=(z-bank.minZ)*bz
    if(u<0||v<0||u>=w-1||v>=h-1)return -1
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=4*(i+w*j)
    return ((1-b)*((1-a)*g[k]+a*g[k+4])+b*((1-a)*g[k+4*w]+a*g[k+4*w+4])-128)/127
  }
}

// Advance a vortex with the surrounding current. The core stays behind
// the obstacle while it spins up, then slips out of the recirculation zone.
// Probe the two shoulders as well, so the vortex cannot trap itself.
function trace(site,sign,life,rand,field,bank,flow,current,surge){
  const {ax,az,r,drive}=site
  const offset=r*(.397+.16*rand())*sign
  const forward=r*(.16+.14*rand())
  let x=site.x+az*offset+ax*forward,z=site.z-ax*offset+az*forward
  const size=clamp(.92*r,.083,.46)*(.91+.15*rand())
  const speed=drive*flow+ax*current[0]+az*current[1]
  if(bank(x,z)<.24*size || speed<.048)return null
  // Gather on the real rear edge before pulling off it. Do not start
  // a nearly detached circle several core radii behind a narrow flank.
  for(let i=0;i<8;i++){
    const dx=ax*size*.059,dz=az*size*.059
    if(bank(x-dx,z-dz)<.44*size)break
    x-=dx;z-=dz
  }
  const turn=sign*site.strength*surge*clamp((1.13+.47*rand())*speed/(size*.226),2.6,11.8)
  const count=Math.floor(life*rate),track=new Float32Array(count*wakeWidth)
  const detach=life*(.128+rand()*.082)
  const carry=.70+.21*rand()
  let end=count
  let vx=ax*speed,vz=az*speed
  const a={},left={},right={}
  for(let i=0;i<count;i++){
    const t=i/rate,progress=t/life
    const age=.105*smooth(t/detach)+.895*smooth((t-detach)/(.31+.105*life))
    const dist=bank(x,z)
    if(dist<.055*size){end=i;break}
    sampleCurrent(field,x,z,a)
    sampleCurrent(field,x+az*size*.85,z-ax*size*.85,right)
    sampleCurrent(field,x-az*size*.85,z+ax*size*.85,left)
    const mx=(.5*a.x+.25*(left.x+right.x))*flow+current[0]
    const mz=(.5*a.z+.25*(left.z+right.z))*flow+current[1]
    const steering=.41+.55*smooth(progress*1.72)
    let ux=(1-steering)*ax*speed+steering*mx
    let uz=(1-steering)*az*speed+steering*mz
    const floor=speed*(.77-.43*progress)
    const assist=Math.max(0,floor-(ux*ax+uz*az))
    ux+=ax*assist;uz+=az*assist
    if(dist<size*.7){
      const gx=bank(x+.025,z)-bank(x-.025,z),gz=bank(x,z+.025)-bank(x,z-.025)
      const length=Math.max(.001,Math.hypot(gx,gz))
      const avoid=Math.max(0,-(ux*gx+uz*gz)/length+.115*speed)*smooth((.7-dist/size)/.46)
      ux+=gx*avoid/length;uz+=gz*avoid/length
    }
    vx+=(ux-vx)*.082;vz+=(uz-vz)*.082
    const dx=vx*age*carry,dz=vz*age*carry
    const scale=.75+.31*smooth(progress/.48)+.22*progress
    const radius=size*scale
    const lifeGain=smooth(t/Math.max(.35,detach))*(1-smooth((progress-.44)/.56))
    const gain=lifeGain*smooth((dist/size-.055)/.32)
    const k=wakeWidth*i
    track[k]=x;track[k+1]=z;track[k+2]=1/(radius*radius)
    track[k+3]=turn*gain/(scale*scale)
    track[k+4]=dx;track[k+5]=dz;track[k+6]=gain;track[k+7]=sign
    // Differential flow across the shoulders stretches the stream
    // function. A weaker core picks up more of the ambient strain.
    const shear=clamp(((right.x-left.x)*ax+(right.z-left.z)*az)*flow/speed,-1.,1.)
    const stretch=.085+.18*progress+.071*Math.abs(shear)
    const skew=.17*shear+.095*sign*Math.sin(t*1.72)
    const c=az*az-ax*ax,s=2.*ax*az
    track[k+8]=c*stretch+s*skew
    track[k+9]=c*skew-s*stretch
    track[k+10]=1.-.33*smooth((progress-.31)/.52)
    x+=dx/rate;z+=dz/rate
  }
  if(end<rate*1.65)return null
  if(end<count)for(let i=0;i<end;i++){
    const fade=smooth((end-1-i)/(.50*end))
    track[i*wakeWidth+3]*=fade;track[i*wakeWidth+6]*=fade
  }
  return {track,end,detach}
}

export function wakeSchedule({field,bank,flow=1,current=[0,0],seed=0,period=wakePeriod}){
  if(!wakePeriods.includes(period))throw new RangeError('Wake period must be 20, 40 or 60 s')
  if(!field?.shedding?.length||!bank||flow<=0)return null
  const frames=rate*period,repeats=period/wakePeriod
  const distance=bankDistance(bank)
  const sources=field.shedding.slice().sort((a,b)=>b.drive*b.r-a.drive*a.r)
  const values=new Float32Array(frames*stride)
  const events=[]
  let stations=0,used=0
  for(const site of sources){
    if(stations>=wakeLimit/3)break
    let bits=seed^Math.round(site.x*37271)^Math.round(site.z*17839)^0xdc772151
    const rand=()=>((bits=Math.imul(bits,1664525)+1013904223>>>0)/4294967296)
    const base=site.r/(site.drive*flow)>.83?8:10,n=base*repeats
    const interval=wakePeriod/base
    const offset=rand()*interval,side=rand()<.5?1:-1
    const cycle=[]
    // In a long window each 20 s group gets its own surge phase and
    // a larger jitter; the reference window keeps its original draws.
    const drift=repeats>1?Array.from({length:repeats},()=>rand()*2*Math.PI):null
    for(let i=0;i<n;i++){
      const sign=i%2?-side:side
      const jitter=drift?.5:.24
      const start=Math.round((i*interval+offset+(rand()-.5)*jitter*interval)*rate)
      const life=interval*(2.15+.49*rand())
      // A quiet interval allows the last curl to fade completely
      // before another strong roll forms on this side.
      const phase=drift?drift[Math.floor(i/base)]:offset*.32
      const surge=.47+.53*smooth(.71+.69*Math.cos(i*2*Math.PI/base+phase))
      const pulse=trace(site,sign,life,rand,field,distance,flow,current,surge)
      if(!pulse)continue
      cycle.push({pulse,sign,start})
    }
    if(!cycle.length)continue
    for(const {pulse,sign,start} of cycle){
      const {track,end,detach}=pulse
      // Fit the whole life in one lane, including the wrap. Unrelated
      // stones can reuse it at other times. Leave a blank tick at each end.
      let lane=-1
      for(let j=0;j<wakeLimit;j++){
        const slot=j*wakeWidth
        let busy=false
        for(let i=-1;i<=end;i++)if(values[wrap(start+i,frames)*stride+slot+2]){busy=true;break}
        if(!busy){lane=slot;break}
      }
      if(lane<0)continue
      used=Math.max(used,1+lane/wakeWidth)
      for(let i=0;i<end;i++)values.set(track.subarray(i*wakeWidth,(i+1)*wakeWidth),wrap(start+i,frames)*stride+lane)
      events.push({site,sign,start:start/rate,duration:end/rate,detach,slot:lane/wakeWidth})
    }
    stations++
  }
  if(!stations)return null
  // Per-axis bins exclude distant vortices during the one-time path
  // integration. A bit is shared only if both coordinates are in range.
  const bins=24,row=2*bins,mask=new Uint32Array(frames*row)
  const sx=bins/(field.maxX-field.minX),sz=bins/(field.maxZ-field.minZ)
  for(let f=0;f<frames;f++){
    for(let i=0;i<used;i++){
      const k=f*stride+i*wakeWidth
      if(!values[k+6])continue
      const x=values[k]-field.minX,z=values[k+1]-field.minZ
      const r=Math.sqrt(1.75/values[k+2])
      const x0=Math.max(0,Math.floor((x-r)*sx)),x1=Math.min(bins-1,Math.floor((x+r)*sx))
      const z0=Math.max(0,Math.floor((z-r)*sz)),z1=Math.min(bins-1,Math.floor((z+r)*sz))
      for(let j=x0;j<=x1;j++)mask[f*row+j]|=1<<i
      for(let j=z0;j<=z1;j++)mask[f*row+bins+j]|=1<<i
    }
  }
  // Interpolate the moving centre at the actual host time. A vacant
  // slot has zero circulation and keeps its neighbour's position.
  const instant=new Float32Array(stride)
  let previous
  function state(seconds){
    if(previous===seconds)return instant
    const f=wrap(seconds,period)*rate,i=Math.floor(f),u=f-i
    const a=(i%frames)*stride,b=((i+1)%frames)*stride
    for(let k=0;k<wakeWidth*used;k+=wakeWidth){
      if(!values[a+k+2]||!values[b+k+2]){
        const source=values[a+k+2]?a:b
        for(let j=0;j<wakeWidth;j++)instant[k+j]=values[source+k+j]
        const scale=source===a?1-u:u
        instant[k+3]*=scale
        instant[k+6]*=scale
      }else for(let j=0;j<wakeWidth;j++){
        const s=values[a+k+j]
        instant[k+j]=s+(values[b+k+j]-s)*u
      }
    }
    previous=seconds
    return instant
  }
  // The flow map and immersed optics use the same compact vortex
  // velocity and local entrainment as the parcel integrator.
  function perturb(x,z,seconds,v,bake=false){
    let first=0,nearby=(1<<used)-1
    if(bake){
      const f=wrap(Math.round(seconds*rate),frames)
      const u=clamp(Math.floor((x-field.minX)*sx),0,bins-1)
      const w=clamp(Math.floor((z-field.minZ)*sz),0,bins-1)
      nearby=mask[f*row+u]&mask[f*row+bins+w]
      if(!nearby)return v
      first=f*stride
    }
    const data=bake?values:state(seconds)
    const vx=v.x,vz=v.z
    let ux=0,uz=0,power=0
    while(nearby){
      const k=first+(31-Math.clz32(nearby&-nearby))*wakeWidth
      nearby&=nearby-1
      if(!data[k+6])continue
      const rx=x-data[k],rz=z-data[k+1]
      const r2=data[k+2]
      if((rx*rx+rz*rz)*r2>1.75)continue
      const xform=rx*(1+data[k+8])+rz*data[k+9]
      const zform=rz*(1-data[k+8])+rx*data[k+9]
      const q=1-(rx*xform+rz*zform)*r2
      if(q<=0)continue
      const weight=q*q*data[k+6]
      const spin=q*q*q*data[k+3]
      const pull=weight*data[k+10]
      ux+=(data[k+4]-vx)*pull-zform*spin
      uz+=(data[k+5]-vz)*pull+xform*spin
      power=Math.max(power,weight)
    }
    if(power){
      const wet=smooth(distance(x,z)/.056)
      v.x+=ux*wet
      v.z+=uz*wet
      v.foam=Math.max(v.foam,power*wet)
    }
    return v
  }
  return {used,events,state,perturb,period}
}
