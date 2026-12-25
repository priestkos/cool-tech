// Spillway in metres. +Z is downstream. Each streamline has an actual
// crest elevation and an exit station. Travel time is also the material
// coordinate on the free sheet, so detail accelerates with the water.
import {runThrough} from './ice/slices.js'
import { DataTexture, FloatType, RedFormat } from 'three'
import { createWaterSheet } from './sheet.js'
import { sheetGrid, table as gridTable } from './sheet-grid.js'
import { plungeKernel, poolMemory } from './plunge-kernels.js'
import { createCascadeProbe } from './plunge-probe.js'
import { createEntrainment } from './entrainment.js'
import { frostField, running } from './plunge-frost.js'

const g=9.81
const sat=x=>Math.max(0,Math.min(1,x))
const ramp=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u
const bell=x=>Math.exp(-x*x)
// Three unequal boils share the landing line: place and reach in fall widths.
export const boils=[{place:-.3,reach:.17,power:1},{place:.07,reach:.1,power:.62},{place:.35,reach:.13,power:.84}]

// Aperiodic compact interpolation. Each directed band has its own metre
// and time scale. There is no common sine comb along the lip.
// Time since launch in the material channel of a fall. Half a second is kept as
// it is, which is a drop of 1.2 m. Longer flights close in on .646: the pass
// reads .65 and above as the pool.
export const flightTag=age=>{
  const late=Math.max(0,age-.5)
  return .15+.62*(Math.min(age,.5)+late/(1+late/.3))
}
export function streamNoise(seed){
  const n=256, a=new Float32Array(n*n)
  let r=(seed|0)||1
  for(let i=0;i<a.length;i++){
    r^=r<<13; r^=r>>>17; r^=r<<5
    a[i]=r/2147483648
  }
  const sample=(x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),p=i&255,q=(i+1)&255
    const l=(j&255)*n,h=((j+1)&255)*n
    const f=x-i,w=z-j,u=f*f*(3-2*f),v=w*w*(3-2*w)
    return mix(mix(a[l+p],a[l+q],u),mix(a[h+p],a[h+q],u),v)
  }
  sample.lattice=a
  return sample
}

export function createSpillway({seed=6138,level=0,stage=.89,start=-1.62,centre=.54,
    width=4.1,flow='normal',sill,lip,headAt,tailAt}={}){
  if(![seed,level,stage,start,centre,width].every(Number.isFinite)||stage-level<.3||width<=0||
    !['low','normal','high','cycle'].includes(flow)||[headAt,tailAt,sill,lip].some(fn=>fn!=null&&typeof fn!=='function'))throw new RangeError('Invalid spillway')
  const tail=tailAt??(()=>level)
  const noise=streamNoise(seed^0x59298)
  const tooth=x=>.16*bell((x-centre+.57)/.139)+.14*bell((x-centre-.92)/.17)
  const lipZ=lip??(x=>start+.12*noise(1.33*x,5)+.043*noise(x*5.2,1)+.018*noise(x*10.7,30)-.46*tooth(x))
  const crest=sill??(x=>stage-.205+.074*noise(2.28*x,23)+.053*noise(x*5.6,11)+.038*noise(x*14.1,31)
    +tooth(x)+.34*ramp(.67,1,2*Math.abs(x-centre)/width))
  const head=headAt??(time=>{
    const t=time-16*Math.floor(time/16)
    if(flow==='cycle')return stage-.187+.293*(ramp(.42,1.22,t)-ramp(2.45,3.8,t))+
      .187*(ramp(4.6,6.8,t)-ramp(12.1,15.2,t))
    return stage+(flow==='low'?-.196:flow==='high'?.122:0)
  })
  // Bounds on the launch, not sampled predictions. The three noise
  // amplitudes sum to .048 m. Custom hydrographs may exceed this range.
  function flightLimits(l,out){
    const upper=stage+(flow==='cycle'?.106:flow==='high'?.122:flow==='low'?-.196:0)+.048
    const lower=stage+(flow==='cycle'?-.187:flow==='high'?.122:flow==='low'?-.196:0)-.048
    const sill=Math.max(l.crest,level)
    const velocity=h=>1.28*Math.sqrt(g*.71*Math.max(0,h-sill))
    out.low=Math.max(.48,velocity(lower)*(1+l.ledge-.115))
    out.high=Math.max(.48,velocity(upper)*(1+l.ledge+.115))
    out.duration=Math.sqrt(2*Math.max(sill-level,upper-level)/g)
  }
  function lipAt(x){
    return {x,z:lipZ(x),crest:crest(x),
      lateral:.096*noise(x*1.65,7)+.031*noise(5.1*x,2),
      ledge:.083*noise(x*3.13,13)+.043*noise(x*8.6,55)}
  }
  // Critical flow at the sill. The real surface is drawn down as it
  // passes the high point. Discharge per metre is conserved in flight.
  function release(l,t,out={},upstream=head(t),downstream=tail(t)){
    const x=l.x
    const a=noise(2.3*x+.24*t,1.78*t+4.2)
    const b=noise(x*6.41-.56*t,3.3*t-2)
    const c=noise(14.86*x+.8*t,6.17*t)
    const stageNow=upstream+.029*a+.014*b+.005*c
    const headroom=stageNow-Math.max(l.crest,downstream)
    const d=.71*Math.max(0,headroom)
    const u=Math.sqrt(g*d)*1.28
    const launch=Math.max(l.crest,downstream)+d, vy=-.145-.122*u
    out.head=headroom;out.start=launch;out.depth=d;out.q=d*u
    out.x=l.x;out.z=l.z;out.vy=vy;out.vx=(l.lateral+.061*a+.024*b)*ramp(0,.085,d)
    out.vz=Math.max(.48,u*(1+l.ledge+.075*b+.04*c))
    out.duration=(vy+Math.sqrt(vy*vy+2*g*Math.max(0,launch-downstream)))/g
    out.energy=out.q*(g*Math.max(0,launch-downstream)+.5*(u*u+vy*vy))
    out.churn=.45*a+.37*b+.18*c
    return out
  }
  function flight(src,age,out={}){
    out.x=src.x+age*src.vx;out.z=src.z+age*src.vz
    out.y=src.start+age*(src.vy-.5*g*age)
    out.vy=src.vy-age*g;out.vx=src.vx;out.vz=src.vz
    out.speed=Math.sqrt(out.vx*out.vx+out.vy*out.vy+out.vz*out.vz)
    out.thickness=src.q/out.speed
    out.age=age
    return out
  }
  const impactSource={}
  function impact(l,t,out={}){
    const water=tail(t)
    let age=Math.sqrt(2*(stage-level)/g)
    for(let i=0;i<4;i++)age=release(l,t-age,impactSource,head(t-age),water).duration
    flight(impactSource,age,out)
    out.q=impactSource.q;out.energy=impactSource.energy
    out.releaseTime=t-age;out.churn=impactSource.churn
    return out
  }
  // Integrate in real metres, using the exact same launch as the drawn
  // curtain. The network splits each volume by its own flight time.
  function route(count=48){
    if(!Number.isInteger(count)||count<4||count>512)throw RangeError('Invalid spillway sampling')
    const dx=width/(count-1),weights=new Float64Array(count),flight=new Float64Array(count)
    const lips=Array.from({length:count},(_,i)=>lipAt(centre-width*.5+i*dx)),src={}
    function sample(t,upstream,downstream){
      let sum=0
      for(let i=0;i<count;i++){
        release(lips[i],t,src,upstream,downstream)
        if(!(src.duration>=0&&src.duration<=8))throw RangeError('Flight outside spillway history')
        flight[i]=src.duration
        sum+=weights[i]=src.q*dx*(i===0||i===count-1?.5:1)
      }
      if(sum>0)for(let i=0;i<count;i++)weights[i]/=sum
      return sum
    }
    return {sample,weights,flight}
  }
  return {centre,width,start,level,stage,analyticFlow:headAt||tailAt?null:flow,
    flightLimits:headAt||tailAt?null:flightLimits,lipZ,crest,head,tail,lipAt,release,flight,impact,noise,route}
}

// One free sheet, plus a separate pool extending underneath it. An opening
// exposes the actual shaded ledge and pool. The pool never follows a hole.
export function createCascade({spill,bed,center=()=>spill.centre,columns=164,rows=73,poolRows=104,local=false,inletFloor,accelerate=true}={}){
  if(!spill||typeof bed!=='function'||(inletFloor!=null&&!Number.isFinite(inletFloor))||
    ![columns,rows,poolRows].every(n=>Number.isInteger(n)&&n>=12&&n<=512))
    throw new RangeError('Invalid cascade')
  const {width,centre,level,start,noise,head,tail,lipAt,release,flight,impact}=spill
  const headRows=Math.floor(.39*rows)
  const lips=Array.from({length:columns},(_,i)=>lipAt(centre+width*(i/(columns-1)-.5)))
  const land=lips.map(()=>({})), src={}, p={}, old={}
  const poolW=width*1.34
  let last, stats, strength=1
  // At freeze 0 none of this exists and every path below is the liquid one.
  let freeze=0,cold=null
  const alive=i=>running(cold.foot[i],freeze)
  function* chill(){
    const field=frostField(spill,bed,center),sheet=new Float32Array(columns*rows),lid=new Float32Array(columns*poolRows)
    const span=rows-1-headRows,foot=new Float32Array(columns)
    for(let i=0;i<columns;i++){
      if(i%16===0)yield
      const x=lips[i].x,room=field.launch(x).room
      for(let j=0;j<rows;j++){
        const k=4*(j*columns+i)
        sheet[j*columns+i]=j<headRows?field.reach(x,approach[k+1],approach[k+2],room):field.fall(x,(j-headRows)/span,room)
      }
      foot[i]=sheet[(rows-1)*columns+i]
    }
    for(let k=0;k<lid.length;k++){if(k%2000===0)yield;lid[k]=field.pool(rest[4*k],stations[Math.floor(k/columns)])}
    return {field,sheet,lid,foot,maps:[null,null]}
  }
  const chilled=()=>cold??=runThrough(chill())
  const single=(data,h)=>{
    const t=new DataTexture(data,columns,h,RedFormat,FloatType)
    t.needsUpdate=true
    return t
  }
  const table=new Float32Array(4*columns)
  function record(table,k,l,t,hit){
    // Bubbles driven down by the current impact, resurfacing downstream
    // some distance later. The source clock is shared with the spray.
    impact(l,t-.34,old)
    table[k]=hit.z
    table[k+1]=sat(hit.energy/3.2)
    table[k+2]=sat(old.energy/2.5)
    table[k+3]=old.z
    if(freeze>0){const a=alive(k/4);table[k+1]*=a;table[k+2]*=a}
  }
  function impacts(t){
    if(last===t)return
    let inlet=0,total=0,power=0,open=0,holes=0
    for(let i=0;i<columns;i++){
      const l=lips[i],hit=impact(l,t,land[i]),k=4*i
      const now=release(l,t,src)
      const weight=i===0||i===columns-1?.5:1
      inlet+=weight*now.q;total+=weight*hit.q;power+=weight*hit.energy*(freeze>0?alive(i):1)
      if(now.head>.004)open+=weight
      record(table,k,l,t,hit)
    }
    const dx=width/(columns-1)
    strength=sat(power*dx/5.5)
    stats={t,inlet:inlet*dx,outlet:total*dx,power:power*dx,wetWidth:open*dx,holes}
    last=t
  }
  // Fixed stations in the upstream reach are shared by both evaluators.
  const approach=new Float32Array(columns*headRows*4)
  for(let j=0;j<headRows;j++){
    const a=(headRows-j)/headRows,d=local?a*1.36:a*1.8+10.6*a**5
    for(let i=0;i<columns;i++){
      const l=lips[i],z=l.z-d,k=4*(j*columns+i)
      approach[k]=l.x+(center(z)-centre)*ramp(0,1.91,d)
      approach[k+1]=z;approach[k+2]=d
    }
  }
  const fast=accelerate&&!!noise.lattice
  function freeGrid(native){
    const data=new Float32Array(columns*8),stride=4*columns
    for(let i=0;i<columns;i++){
      const l=lips[i],k=4*i
      data[k]=l.x;data[k+1]=l.z;data[k+2]=l.crest
      data[k+stride]=l.lateral;data[k+stride+1]=l.ledge
    }
    function prepare(t,clock){
      impacts(t)
      clock.w=freeze
      const upper=head(t)
      for(let i=0;i<columns;i++){
        const k=4*i,l=lips[i]
        release(l,t,src,upper)
        data[k+3]=land[i].age
        data[k+stride+2]=Math.min(upper+.032,src.start)
        data[k+stride+3]=src.head
      }
      stats.holes=null
    }
    return sheetGrid(native,{name:'fall',columns,rows,prepare,noise:noise.lattice,raw:true,
      control:gridTable(data,columns,2),rail:gridTable(approach,columns,headRows),
      code:plungeKernel({local,headRows,width,level,stage:spill.stage,flow:spill.analyticFlow}),
      frost:{frozen:()=>freeze>0,table:()=>chilled().maps[0]??=single(cold.sheet,rows),
        code:()=>plungeKernel({local,headRows,width,level,stage:spill.stage,flow:spill.analyticFlow,frost:true})}})
  }
  // Evaluate the same vertex for the CPU mesh and for isolated hit tests.
  // The optional last four components are velocity and vertical thickness.
  function writeFall(i,j,t,data,k,duration,y0,wet,probe,receiver=level){
    const l=lips[i],x=l.x
    if(j<headRows){
      const u=4*(j*columns+i),sx=approach[u],z=approach[u+1],d=approach[u+2]
      const b=noise(sx*3.9,(z-t*1.27)*3.3)
      const f=local?1-ramp(.39,1.34,d):1
      const y=mix(y0,head(t)+f*(.022*b+.016*noise(sx*1.6,z*1.55-t*2.15)),ramp(0,.62,d))
      data[k]=sx;data[k+1]=y;data[k+2]=z
      data[k+3]=.37+.63*sat((.075+.13*b)*ramp(.84,.08,d))
      data[k+4]=.15*Math.max(0,1-d/.45);data[k+5]=mix(wet,.12,ramp(0,.65,d))
      if(freeze>0)data[k+5]=Math.min(data[k+5],.06*(cold.sheet[j*columns+i]-freeze))
      if(probe){
        release(l,t,src)
        const r=ramp(.62,0,d)
        data[k+6]=src.vx*r;data[k+7]=src.vy*r;data[k+8]=mix(1.27,src.vz,r)
        // A flume may project beyond the reservoir above a second body.
        // The receiving pool's bed cannot support a suspended inlet.
        data[k+9]=local||inletFloor!=null?Math.max(0,y-(inletFloor??l.crest)):-1
      }
      return 0
    }
    const f=(j-headRows)/(rows-1-headRows),age=f*duration,time=t-age
    release(l,time,src)
    flight(src,age,p)
    const fine=noise(x*22.2+1.5*age,8.2*time)
    const remaining=p.thickness-.001-f*f*(.0028+.009*(.5+.5*fine))
    data[k]=p.x+f*.007*fine
    data[k+1]=Math.min(p.y,head(time)+.032)
    data[k+2]=p.z+.013*f*fine
    // A signed wet margin is required on the few millimetres of a
    // fragmenting jet. Reserve the low part of B for partial coverage.
    // Past the last neighbour a fall frays: strands at its ends let go one by
    // one on the way down. They keep their launch time, so the tear falls too.
    const end=width*Math.min(i,columns-1-i)/(columns-1)
    const hem=end+.012-Math.sqrt(f)*(.03+.2*sat(.42+.45*noise(.4*x+31,2.1*time)+.8*noise(7*x,8.3*time+7)))
    // Where the crest just parts the fall, it still sheds single threads and
    // torn spray. They come and go at the lip and fall like the rest.
    const thread=ramp(.46,.8,.5+.55*noise(17*x,2.6*time+9)+.35*noise(6.3*x+5,1.1*time))
    const drip=ramp(-.16,-.05,src.head)*ramp(.0,.12,f)*(.27+.6*thread)*ramp(.25,.55,end)
    const cover=Math.max(ramp(.0,.028,src.head)*ramp(-.008,.021,remaining)*ramp(.0,.07,hem),drip)
    const air=sat((.14+.26*f+.34*f*f+.39*src.churn+.18*fine+.13*(1-ramp(.01,.048,p.thickness)))*ramp(.02,.36,f))
    data[k+3]=.37*cover+.63*air*ramp(.68,1,cover)
    data[k+4]=flightTag(age)
    // Open the film where its cover is spent. Left in place it would hide the
    // pool behind it and show the dry ground.
    data[k+5]=Math.max(Math.min(src.head-.003,p.thickness-.0019*f*f,.05*(cover-.22)),.05*(drip-.22))
    if(freeze>0)data[k+5]=Math.min(data[k+5],.06*(cold.sheet[j*columns+i]-freeze))
    if(probe){
      data[k+6]=p.vx;data[k+7]=p.vy;data[k+8]=p.vz
      // Convert the cross-section perpendicular to the trajectory to
      // a vertical chord. q is discharge per unit width.
      data[k+9]=Math.max(src.q/p.vz,.004*drip)
    }else{
      data[k+6]=Math.max(src.q/p.vz,.004*drip)
      data[k+7]=data[k+1]-data[k+6]-receiver
    }
    return Number(f>.65&&remaining<=0&&src.head>.005)
  }
  const tops=new Float64Array(columns),stocks=new Float64Array(columns)
  const fall=createWaterSheet({columns,rows,sample(u,v,s,i){
    s.x=lips[i%columns].x;s.z=lips[i%columns].z;s.y=spill.stage
  },profile:{type:2,freeFrom:headRows,accelerate:fast&&spill.analyticFlow?freeGrid:null,advance(data,t){
    impacts(t)
    const receiver=tail(t)
    let holes=0
    for(let i=0;i<columns;i++){
      tops[i]=Math.min(head(t)+.032,release(lips[i],t,src).start);stocks[i]=src.head
    }
    // Row by row, the order in which the texture lies in memory.
    for(let j=0,k=0;j<rows;j++)for(let i=0;i<columns;i++,k+=8)
      holes+=writeFall(i,j,t,data,k,land[i].age,tops[i],stocks[i],false,receiver)
    stats.holes=holes
  }}})
  // A local, aperiodic hydraulic jump. Smooth pressure laterally at the
  // scale of entrainment, independent of the spacing of the source grid.
  // Below the smoothed landing line the same table remembers which strands
  // arrived when. The kernel and the point queries read identical rows.
  const {step,ages,life,speed:ringSpeed}=poolMemory
  const lanes=Math.max(2,Math.min(12,Math.floor(columns/3),Math.round(width/.45)))
  const controlRows=ages/4+3,eventRow=4*columns*(ages/4+2)
  const pool=new Float32Array(columns*4*controlRows)
  const stations=new Float32Array(poolRows),rest=new Float32Array(columns*poolRows*4)
  function preparePool(t){
    impacts(t)
    combine(table,pool,t)
  }
  // A landed strand is a fact: keep it on an absolute 0.08 s raster, so a
  // frame adds at most one row and any seek rebuilds the same ones. A host
  // hydrograph can be rewound and edited. Its two gauges validate each row.
  const slots=64,arrivals=new Float32Array(slots*columns),raw=new Float32Array(columns),landing={}
  const keys=new Float64Array(slots).fill(NaN),gauges=new Float64Array(2*slots)
  const drop=Math.sqrt(2*(spill.stage-level)/g),fixed=!!spill.analyticFlow
  // White, well aerated strands strike harder than the clear sheet between.
  const strike=hit=>Math.sqrt(sat(hit.energy/2.2))*(.3+.7*ramp(-.3,.34,hit.churn))
  function arrival(n){
    const slot=(n%slots+slots)%slots,t=n*step
    const a=fixed?0:head(t-drop),b=fixed?0:tail(t)
    if(keys[slot]!==n||gauges[2*slot]!==a||gauges[2*slot+1]!==b){
      for(let i=0;i<columns;i++)raw[i]=strike(impact(lips[i],t,landing))
      for(let i=0,k=slot*columns;i<columns;i++)
        arrivals[k+i]=.5*raw[i]+.25*(raw[Math.max(0,i-1)]+raw[Math.min(columns-1,i+1)])
      keys[slot]=n;gauges[2*slot]=a;gauges[2*slot+1]=b
    }
    return slot*columns
  }
  // Each swells and sinks on its own slow clock, so the foot never stands as
  // one even wall. The sheet above and the pool below follow the same clock.
  const swelling=(n,t)=>boils[n].power*(.72+.4*noise(.83*t+31*n,11*n+3))
  const rising=[0,0,0]
  function remember(t,pool){
    const newest=Math.floor(t/step)
    rowT=now=undefined
    for(let n=0;n<ages;n++){
      const from=arrival(newest-n),to=4*columns*(1+(n>>2))+(n&3)
      for(let i=0;i<columns;i++)pool[to+4*i]=freeze>0?arrivals[from+i]*alive(i):arrivals[from+i]
    }
    pool[eventRow-4*columns]=t/step-newest
    pool[eventRow-4*columns+2]=freeze
    for(let n=0;n<3;n++)rising[n]=swelling(n,t)
    for(let i=0;i<columns;i++){
      const u=i/(columns-1)-.5
      let gap=1
      for(let n=0;n<3;n++)gap*=1-Math.min(1,rising[n]*bell((u*1.34-boils[n].place)/boils[n].reach))
      pool[eventRow-4*columns+4*i+1]=freeze>0?(1-gap)*alive(i):1-gap
    }
    // Single packets stand out of the sheet: one per lane and second, at a
    // scattered place and time, as strong as the strand that lands there.
    const turn=Math.floor(t)
    for(let m=0,k=eventRow;m<lanes;m++)for(let back=0;back<3;back++,k+=4){
      const n=turn-back,row=n+67*Math.floor(n/256)
      const age=t-n-.5-.4*noise(7*m+3,row)
      pool[k+3]=0
      if(age<=0||age>=life)continue
      const place=sat((m+.5+.48*noise(7*m+5,row))/lanes)
      const lane=Math.round(place*(columns-1)),hit=impact(lips[lane],t-age,landing)
      pool[k]=hit.x;pool[k+1]=hit.z+.05+.3*age;pool[k+2]=age
      pool[k+3]=freeze>0?strike(hit)*alive(lane):strike(hit)
    }
  }
  function combine(table,pool,t){
    remember(t,pool)
    for(let i=0;i<columns;i++){
      const x=rest[i*4], col=((x-centre)/width+.5)*(columns-1)
      let w=0,area=0,bub=0,dz=0,dOld=0
      for(let n=-6;n<=6;n++){
        const c=Math.round(col)+n
        if(c<0||c>=columns) continue
        const k=4*c,q=bell((col-c)*.3)
        w+=q;area+=q*table[k+1];bub+=q*table[k+2]
        dz+=q*table[k]*table[k+1];dOld+=q*table[k+3]*table[k+2]
      }
      const k=i*4
      pool[k]=area>.0001?dz/area:start+.55
      pool[k+1]=area/Math.max(.5,w);pool[k+2]=bub/Math.max(.5,w)
      pool[k+3]=bub>.0001?dOld/bub:start+.55
    }
  }
  function jumpGrid(native){
    return sheetGrid(native,{name:'plunge pool',columns,rows:poolRows,noise:noise.lattice,raw:true,
      control:gridTable(pool,columns,controlRows),rail:gridTable(rest,columns,poolRows),
      code:plungeKernel({pool:true,start,local,lanes,width}),
      frost:{frozen:()=>freeze>0,table:()=>chilled().maps[1]??=single(cold.lid,poolRows),
        code:()=>plungeKernel({pool:true,start,local,lanes,width,frost:true})},
      prepare(t,clock){preparePool(t);clock.w=tail(t)}})
  }
  // The newest arrivals at the age of this frame, the same for every row.
  const fresh=new Float32Array(columns+2)
  let now
  function current(pool,t){
    if(now===t&&freshOf===pool)return
    const k=1-pool[eventRow-4*columns],n=Math.floor(k),v=k-n
    const a=4*columns*(1+(n>>2))+(n&3),b=4*columns*(1+(n+1>>2))+(n+1&3)
    for(let i=0;i<columns;i++)fresh[i+1]=mix(pool[a+4*i],pool[b+4*i],v)
    now=t;freshOf=pool
  }
  // Arrivals at a fractional lane and age, zero beyond the fall's edges.
  function recall(pool,i,u,k){
    if(i<-1||i>=columns)return 0
    const n=Math.floor(k),v=k-n
    const a=4*(columns*(1+(n>>2))+i)+(n&3),b=4*(columns*(1+(n+1>>2))+i)+(n+1&3)
    const l=i<0?0:mix(pool[a],pool[b],v),r=i>=columns-1?0:mix(pool[a+4],pool[b+4],v)
    return mix(l,r,u)
  }
  const burst=[0,0],near=new Float64Array(24*lanes),tall=new Float64Array(columns),spume=new Float64Array(columns)
  let found=0,rowZ,rowT,rowOf,freshOf
  // Grid rows share one z. Keep the few packets in reach and everything
  // that depends on age alone.
  function reachable(pool,z,t){
    if(z===rowZ&&t===rowT&&pool===rowOf)return
    rowZ=z;rowT=t;rowOf=pool;found=0
    for(let e=0,k=eventRow;e<3*lanes;e++,k+=4){
      const power=pool[k+3],age=pool[k+2],dz=z-pool[k+1]
      const front=.06+ringSpeed*age,band=.085+.05*age,far=front+2.7*band
      if(power<=0||Math.abs(dz)>far)continue
      const fade=1-age/life
      near[found]=pool[k];near[found+1]=dz*dz;near[found+2]=far*far
      near[found+3]=front;near[found+4]=1/band
      near[found+5]=power*age*(.198*Math.exp(1-4.5*age)-.75*Math.exp(1-15*age))
      near[found+6]=power*ramp(0,.12,age)*Math.exp(-2.6*age)*fade
      near[found+7]=power*.036*ramp(.03,.2,age)*fade*fade
      found+=8
    }
  }
  // The ring's section, tabulated. Both callers read the same table.
  const rings=384,ring=Float64Array.from({length:rings+2},(_,i)=>{
    const q=5.4*i/rings-2.7
    return bell(q)*Math.cos(2.1*q)
  })
  // A packet punches a dent, the rebound lifts a boil and a short train of
  // rings runs out over the pool while the current carries it downstream.
  function packet(k,x){
    const dx=x-near[k],rr=dx*dx+near[k+1]
    let h=0,foam=0
    if(rr<=near[k+2]){
      const q=(Math.sqrt(rr)-near[k+3])*near[k+4]
      if(rr<.25){h=near[k+5]*Math.exp(-54.76*rr);foam=near[k+6]*Math.exp(-37.21*rr)}
      if(q>-2.7){
        const s=(q+2.7)*(rings/5.4),n=Math.min(rings,s|0)
        h+=near[k+7]*mix(ring[n],ring[n+1],s-n)
      }
    }
    burst[0]=h;burst[1]=foam
  }
  // A point asks every packet in reach. A whole row lets each packet visit
  // only the columns it covers.
  function packets(x,i){
    tall[i]=spume[i]=0
    for(let k=0;k<found;k+=8){packet(k,x);tall[i]+=burst[0];spume[i]+=burst[1]}
  }
  function packetRow(j){
    tall.fill(0);spume.fill(0)
    const l=4*j*columns,x0=rest[l],pitch=(rest[l+4*(columns-1)]-x0)/(columns-1)
    for(let k=0;k<found;k+=8){
      const half=Math.sqrt(Math.max(0,near[k+2]-near[k+1]))
      const last=Math.min(columns-1,Math.ceil((near[k]+half-x0)/pitch))
      for(let i=Math.max(0,Math.floor((near[k]-half-x0)/pitch));i<=last;i++){
        packet(k,rest[l+4*i]);tall[i]+=burst[0];spume[i]+=burst[1]
      }
    }
  }
  // Along a grid row the two broad waves only move sideways through their
  // lattice. Blend its two lines once per row, not once per vertex.
  function wave(){
    const line=noise.lattice&&new Float64Array(257)
    let at
    return {row(y){
      at=y
      if(!line)return
      const f=Math.floor(y),w=y-f,v=w*w*(3-2*w),l=(f&255)*256,h=(f+1&255)*256
      for(let p=0;p<256;p++)line[p]=mix(noise.lattice[l+p],noise.lattice[h+p],v)
      line[256]=line[0]
    },sample(x){
      if(!line)return noise(x,at)
      const i=Math.floor(x),p=i&255,f=x-i
      return mix(line[p],line[p+1],f*f*(3-2*f))
    }}
  }
  const swell=wave(),roll=wave()
  function writePool(i,j,t,data,k,receiver,pool,probe){
    const z=stations[j]
    const l=(j*columns+i)*4,o=i*4,x=rest[l],wet=rest[l+1],warp=rest[l+2]
    const d=z-pool[o], m=pool[o+1], rel=z-pool[o+3], run=Math.max(0,rel)
    if(wet<0){
      data[k]=x;data[k+1]=receiver;data[k+2]=z;data[k+3]=0
      data[k+4]=.78+.12*sat(rel*.63);data[k+5]=1
      if(probe){data[k+6]=data[k+7]=data[k+8]=0;data[k+9]=-1}
      return
    }
    const sx=1.45*x+.45*warp+.28*t,large=probe?noise(sx,1.75*z-1.62*t):swell.sample(sx)
    const bx=x*3.2+large*.51+.53*warp,boil=probe?noise(bx,z*3.1-3*t):roll.sample(bx)
    // Time since this water landed. It leaves the jet fast, then slows, so
    // each remembered strand stretches into a patch that travels with it.
    const tau=Math.min(3,run*(1.15+.35*run)),frac=pool[eventRow-4*columns]
    const lane=(((i/(columns-1)-.5)*1.34+(.1*warp+.05*large)*ramp(0,.9,run)/width)/(1+.1*run)+.5)*(columns-1)
    const from=Math.floor(lane),part=lane-from
    const fresh0=from<-1||from>=columns?0:mix(fresh[from+1],fresh[from+2],part)
    const stock=recall(pool,from,part,Math.min(ages-1.001,1-frac+tau/step))
    // Both bells are far below a micrometre past these distances.
    const heap=pool[eventRow-4*columns+o+1]
    const collar=d<1.1?bell((d-.05-.12*heap)*(6.4-1.6*heap))*ramp(.01,.2,m)*(.5+.5*heap):0
    const crest=d<1.2?bell((d-.07-.16*heap-.07*large-.07*warp)*4.6)*Math.sqrt(m):0
    const trail=rel<=0?0:ramp(.0,.28,rel)*Math.exp(-1.72*Math.max(0,rel-.29))*pool[o+2]
    const sheet=d<.6?bell(d*7.26)*m:0
    if(probe){current(pool,t);reachable(pool,z,t);packets(x,i)}
    const rise=crest*(.1+.9*heap)*(.014+.078*fresh0+.042*boil+.048*large)-(.012+.045*fresh0)*sheet+.075*collar+
      trail*(.04*large+.019*boil+.05*(stock-.5))+.7*tall[i]
    // Water this full of air collapses before it can stand up as a peak.
    const open=freeze>0?running(cold.lid[j*columns+i],freeze):1
    const h=open*wet*(.011*large+.008*boil+.008*rest[l+3]+rise/(1+5*Math.max(0,rise)))
    const weight=local?1-ramp(.34,.5,Math.max(Math.abs(j/(poolRows-1)-.5),Math.abs(i/(columns-1)-.5))):1
    data[k]=x;data[k+1]=receiver+h*weight-.03*(1-open);data[k+2]=z
    // The raft thins with age from its weak strands inwards. What is left
    // are ragged islands around the strongest arrivals.
    const hold=.05+.24*tau
    // Tearing costs two lookups. Ask only where foam can exist at all.
    const body=Math.max(sheet*(.34+.6*fresh0),crest*(.22+.74*fresh0)*(.45+.55*heap))
    const floats=d>-.07&&tau<3&&.82*stock+.51>hold,born=t-tau
    const tear=floats?noise(4.6*x+.6*warp,2.6*born):0,shred=floats||body>.02?noise(9*x,5.1*born+3):0
    const raft=floats?ramp(hold,hold+.34,.82*stock+.27*tear+.24*shred)*
      ramp(-.07,.1,d)*Math.exp(-.5*tau)*ramp(3,2.1,tau)*(.6+.16*boil):0
    // Strands set how white the foot is, the fine grain where its edge tears.
    const froth=body<.001?0:ramp(.13,.74,body+(.32*shred+.16*boil)*ramp(.02,.2,body))*Math.sqrt(m)
    data[k+3]=open*weight*sat(Math.max(collar,froth,raft)+.22*Math.min(froth,raft)+.4*spume[i]*(1+.5*boil))
    data[k+4]=.78+.12*sat(rel*.63);data[k+5]=1
    if(probe){
      // Downwash under the jet, rising bubbles downstream. Velocities
      // in the jump are an envelope estimate from the entrained energy.
      const flow=wet*weight
      data[k+6]=flow*.18*boil*crest
      data[k+7]=flow*(.38*crest-.84*sheet+.17*trail)
      data[k+8]=flow*(.54+.34*trail+.19*crest)
      data[k+9]=-1
    }
  }
  const basin=createWaterSheet({columns,rows:poolRows,sample(u,v,s,i){
    const z=start-.25+v*3.53+(local?0:v**6*12.3)
    const sx=(u-.5)*poolW+mix(centre,center(z),ramp(.8,2.4,z-start))
    const d=level-bed(sx,z),k=4*i
    s.x=sx;s.y=level;s.z=z
    rest[k]=sx;rest[k+1]=ramp(-.025,.16,d);rest[k+2]=noise(sx*2.5,2.1*z);rest[k+3]=noise(sx*4.55,z*5.7)
    stations[Math.floor(i/columns)]=z
  },profile:{type:2,accelerate:fast?jumpGrid:null,advance(data,t){
    preparePool(t)
    const receiver=tail(t)
    current(pool,t)
    for(let j=0;j<poolRows;j++){
      reachable(pool,stations[j],t)
      packetRow(j)
      swell.row(1.75*stations[j]-1.62*t);roll.row(stations[j]*3.1-3*t)
      for(let i=0;i<columns;i++)writePool(i,j,t,data,(j*columns+i)*8,receiver,pool,false)
    }
  }}})
  // Under a fixed tailwater the banks hide every triangle whose corners all
  // lie inside the ground. Flag vertices that only serve such triangles, so
  // the mesh, the kernel and the point queries skip them alike.
  const buried=[]
  if(fixed)for(let j=0;j<poolRows;j++)for(let i=0;i<columns;i++){
    let wet=0
    for(let b=Math.max(0,j-1);b<=Math.min(poolRows-1,j+1);b++)
      for(let a=Math.max(0,i-1);a<=Math.min(columns-1,i+1);a++)wet+=rest[4*(b*columns+a)+1]
    if(wet===0)buried.push(4*(j*columns+i)+1)
  }
  for(const k of buried)rest[k]=-1
  fall.scene.add(basin.scene.children[0])
  // A physics query may seek independently from the renderer. Preserve the
  // public landing records and the spray/audio clock even on random seeks.
  const durations=new Float64Array(columns),controls=new Float32Array(pool.length)
  const heights=new Float64Array(columns),margins=new Float64Array(columns),hit={},history=new Float32Array(4*columns)
  let receiver
  const queries=createCascadeProbe({columns,rows,poolRows,headRows,stations,rest,lips,approach,bed,limits:spill.flightLimits,
    prepare(t){
      const upper=head(t)
      receiver=tail(t)
      for(let i=0;i<columns;i++){
        const l=lips[i]
        if(t===last)durations[i]=land[i].age
        else{
          durations[i]=impact(l,t,hit).age
          record(history,4*i,l,t,hit)
        }
        release(l,t,src,upper,receiver)
        heights[i]=Math.min(upper+.032,src.start)
        margins[i]=src.head
      }
      if(t===last)controls.set(pool)
      else combine(history,controls,t)
      return durations
    },
    fall(i,j,t,data,k){writeFall(i,j,t,data,k,durations[i],heights[i],margins[i],true)},
    pool(i,j,t,data,k){writePool(i,j,t,data,k,receiver,controls,true)}
  })
  const probe={}
  const emitters=lips.map((l,i)=>({x:i,z:l.z,radius:.057,speed:1.75+.5*noise(l.x*3.5,61),size:.0058}))
  // Strands shed drops where the sheet is full. Past its thin ends they would
  // hang as single white dots in front of the rock.
  const hem=Math.ceil(.13*columns)
  for(let i=0;i<columns;i++)emitters.push({x:Math.max(hem,Math.min(columns-1-hem,i)),z:lips[i].z,radius:.024,fall:true,size:.0028})
  // Fine spray leaves two places only, in short bursts .4 s apart.
  const spouts=[-.27,.3],beat=1.3
  function track(source,t,out){
    let l=lips[source.x]
    if(source.fall){
      if(freeze>0&&cold.sheet[headRows*columns+source.x]<freeze)return null
      release(l,t,probe)
      if(probe.head<.014)return null
      out.x=probe.x;out.y=probe.start;out.z=probe.z
      out.vx=probe.vx;out.vy=probe.vy;out.vz=probe.vz
      out.duration=probe.duration
      return out
    }
    const side=source.x&1,phase=t/beat-.31*side,lull=phase-Math.floor(phase)
    if(lull>.3)return null
    const spot=(spouts[side]+.05*(source.x/columns-.5)+.5)*(columns-1)
    l=lips[Math.round(spot)]
    if(freeze>0&&alive(Math.round(spot))<.5)return null
    const h=impact(l,t,probe)
    // Drops leave the pool in bursts, where and when a strand strikes. A
    // thin stream only flicks a few low ones.
    const kick=strike(h)
    if(kick<.07||h.churn<-.16)return null
    out.speed=source.speed*(.36+.74*kick)
    out.x=h.x;out.y=tail(t)+.022;out.z=h.z+.075
    out.vx=h.vx+.48*h.churn;out.vz=h.vz*(.22+.22*h.churn)
    return out
  }
  // Only analytic flow has immutable launch times. A host-supplied head
  // or tail can change when a hydraulic network is edited or rewound.
  track.cacheLaunch=!!spill.analyticFlow
  track.epoch=0
  // What still runs within a tenth of the width on either side of a station.
  function share(x){
    if(!(freeze>0))return 1
    const at=((x-centre)/width+.5)*(columns-1),half=Math.max(1,Math.round(.1*columns))
    let sum=0,n=0
    for(let i=Math.max(0,Math.round(at)-half);i<=Math.min(columns-1,Math.round(at)+half);i++){sum+=alive(i);n++}
    return n?sum/n:0
  }
  const parcel={},slice={}
  const plume=createEntrainment(centre,width,tail,(t,x,out)=>{
    const lip=lips[Math.round(((x-centre)/width+.5)*(columns-1))]
    impact(lip,t,parcel)
    impact(lip,t-.32,slice)
    const power=(.73*parcel.energy+.27*slice.energy)*(1+.55*parcel.churn)
    const speed=Math.max(0,-parcel.vy)
    const stock=share(x)*(1-Math.exp(-.63*power))
    out.z=.72*parcel.z+.28*slice.z+.064*parcel.vz
    out.depth=Math.min(Math.max(0,tail(t)-bed(x,out.z)),(.13+.22*speed)*Math.sqrt(stock))
    out.radius=.13+.072*speed+.09*stock
    out.density=5.1*stock
    out.front=out.z+.16*parcel.vz
    // A low, wide veil. Its stations overlap, so none shows its own outline.
    out.spread=.27+.12*speed
    out.lift=.12+.72*stock
    out.mist=.95*stock
  },(t,out)=>{
    for(let n=0;n<3;n++){
      const l=lips[Math.round((boils[n].place+.5)*(columns-1))]
      out[n]=.42*(spill.stage-level)*swelling(n,t)*Math.sqrt(sat(impact(l,t,parcel).energy/2.2))*share(l.x)
    }
    out[3]=width
  })
  // The number of detached tips is a diagnostic only. On the GPU path
  // evaluate just the last third of each jet if a host requests it.
  function diagnostics(){
    if(stats?.holes===null){
      let holes=0
      const span=rows-1-headRows
      for(let i=0;i<columns;i++)for(let j=Math.floor(.65*span)+1;j<=span;j++){
        const f=j/span,age=f*land[i].age,t=last-age
        release(lips[i],t,src)
        if(src.head<=.005)continue
        const fine=noise(lips[i].x*22.2+1.5*age,8.2*t)
        if(flight(src,age,p).thickness-.001-f*f*(.0028+.009*(.5+.5*fine))<=0)holes++
      }
      stats.holes=holes
    }
    return stats
  }
  /**
   * 0 liquid to 1 frozen. The water retreats along the threshold field. The
   * solid itself comes from createCascadeIce(). A pure function of the value,
   * so a falling one melts.
   */
  function setFreeze(value){
    if(!(value>=0&&value<=1))throw RangeError('Expected a freeze level from 0 to 1')
    if(value===freeze)return
    freeze=value
    if(value>0)chilled()
    last=undefined;track.epoch++
    fall.refresh();basin.refresh();plume.refresh();queries.reset()
  }
  return {scene:fall.scene,geometry:fall.geometry,chart:1,spill,local,lips,land,emitters,track,plume,...queries,bed,center,setFreeze,
    get freeze(){return freeze},
    /** Threshold of a column on its way down, f = 0 at the lip to 1 at the pool. */
    frostAt(i,f){return chilled().field.fall(lips[i].x,f)},
    get frost(){return chilled().field},
    /** Generator that builds the frost tables in short steps. Optional. */
    *prepareFrost(){if(!cold){const made=yield* chill();cold??=made}},
    get strength(){return strength},get stats(){return diagnostics()},
    /** Compile the frozen water ahead of the first frost, once frames are drawn. Optional. */
    async compileFrost(renderer,camera){await fall.warm(renderer,camera);await basin.warm(renderer,camera)},
    update(t,native,renderer,camera){fall.update(t,native,renderer,camera);basin.update(t,native,renderer,camera)},
    dispose(){fall.dispose();basin.dispose();for(const m of cold?.maps??[])m?.dispose()}}
}
