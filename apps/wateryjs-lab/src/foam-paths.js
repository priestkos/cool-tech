import { sampleCurrent } from './current.js'
import { bankDistance, wakePeriod } from './shedding.js'

const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi))
export const pathSteps=64

// Four successive releases per trail follow distinct, time-dependent
// trajectories. Rebase host time modulo the same window as the vortices.
export const pathCycles=4
export function foamPaths({field,bank,wake,count=1024,seed=1,flow=1,current=[0,0]}){
  if(!Number.isInteger(count)||count<1||count>4096||!Number.isFinite(flow)||flow<0||
    !Number.isFinite(current[0])||!Number.isFinite(current[1])||
    !field?.data||!bank?.data)throw new RangeError('Invalid foam transport')
  let bits=seed^0xe2997d63
  const rand=()=>((bits=Math.imul(bits,1664525)+1013904223>>>0)/4294967296)
  const {minX,minZ,maxX,maxZ,width:w,height:h}=field
  const dx=(maxX-minX)/(w-1),dz=(maxZ-minZ)/(h-1)
  const fieldData=field.data,distance=bankDistance(bank)
  // Same 5 s parcel life in a longer vortex window: more releases per trail.
  const span=wake?.period??wakePeriod
  const cycles=wake?pathCycles*span/wakePeriod:1
  // Strong slip and separation produce patches. Quieter water gets
  // isolated bubbles. No per-obstacle tuning or screen-space emitters.
  const source=[],weights=[]
  let total=0
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
    const k=j*w+i,q=k*4
    if(fieldData[q+2]<4 || field.depth?.[k]===0)continue
    const d=distance(minX+i*dx,minZ+j*dz)
    if(d<.009||d>.74)continue
    const vx=(fieldData[q]-128)*field.range*flow/127+current[0]
    const vz=(fieldData[q+1]-128)*field.range*flow/127+current[1]
    const speed=Math.hypot(vx,vz)
    if(speed<.037)continue
    total+=Math.min(.76,speed+.07)*(fieldData[q+2]/255)**1.55
    source.push(k);weights.push(total)
  }
  if(!total)return null
  const paths=new Float32Array(count*cycles*(pathSteps+1)*4)
  const seeds=new Float32Array(count*4)
  const v={},mid={}
  // Protect the wet side of the zero contour even when the map and
  // shoreline have different cell sizes.
  const safe=(x,z)=>x>minX&&z>minZ&&x<maxX&&z<maxZ&&distance(x,z)>.003
  const advance=(x,z,t,out)=>{
    sampleCurrent(field,x,z,out)
    out.x=flow*out.x+current[0]
    out.z=flow*out.z+current[1]
    if(wake)wake.perturb(x,z,t,out,true)
  }
  let live=0,idx=0
  for(let n=0;n<count;n++){
    const roll=total*(n+rand())/count
    while(idx<weights.length-1&&weights[idx]<roll)idx++
    const cell=source[idx]
    const x0=minX+(cell%w+rand()-.5)*dx,z0=minZ+(Math.floor(cell/w)+rand()-.5)*dz
    if(!safe(x0,z0))continue
    const life=wake?span/cycles:1800/Math.round(1800/(2.65+rand()*2.68)),dt=life/pathSteps
    const seedPhase=rand(),halfWidth=.0065+rand()**2*.028
    let at=live*4*cycles*(pathSteps+1),moved=0
    for(let c=0;c<cycles;c++){
      const born=life*(c-seedPhase)
      let x=x0,z=z0
      for(let i=0;i<=pathSteps;i++){
        const t=born+dt*i
        advance(x,z,t,v)
        paths[at++]=x
        paths[at++]=z
        paths[at++]=v.x
        paths[at++]=v.z
        if(i===pathSteps)break
        const k=clamp(Math.ceil(Math.hypot(v.x,v.z)*dt/.029),1,6),delta=dt/k
        for(let j=0;j<k;j++){
          if(j>0)advance(x,z,t+j*delta,v)
          advance(x+v.x*delta*.5,z+v.z*delta*.5,t+(j+.5)*delta,mid)
          const nx=x+delta*mid.x,nz=z+delta*mid.z
          if(!safe(nx,nz))break
          x=nx;z=nz
          moved+=Math.hypot(mid.x,mid.z)*delta
        }
      }
    }
    if(moved<.075*cycles)continue
    seeds.set([seedPhase,life,live,halfWidth],live*4)
    live++
  }
  if(!live)return null
  for(let k=2;k<live*4;k+=4)seeds[k]=(seeds[k]+.5)/live
  return {paths:paths.subarray(0,live*4*cycles*(pathSteps+1)),seeds:seeds.subarray(0,live*4),count:live,cycles}
}
