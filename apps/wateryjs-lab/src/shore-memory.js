import { depressionStorage } from './drainage.js'

// Slow shore memory on a small metric tile, in metres and seconds.
// Separates four things a single shoreline cannot carry:
//   geometric contour  - the host water level against the ground
//   retained water     - hollows whose rim (spill height) stands above the
//                        level keep water and lose it only by seepage
//   thin wet film      - last flooding time per cell, dried with a local
//                        porosity and capillary support from the water table
//   high-water mark    - wetting never exceeds the highest run-up reached
// Fixed 1/20 s steps replay from a known start, so any time is
// reproducible in any call order. No GPU readback is involved.
export const memoryRate=20
export const memoryBins=16
export const hollowLimit=4
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const never=-1e9

function hash(seed,i){
  let h=Math.imul(seed^0x9e3779b9,0x85ebca6b)^Math.imul(i+1,0xc2b2ae35)
  h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16
  return (h>>>0)/4294967296
}

/**
 * Film life time in seconds at a given height above the water table.
 * Shared with the shader (waFilmLife) so both dry the same band.
 */
export function filmLife(drying,porosity,above,capillary=.025){
  return drying*porosity*(1+2.5*Math.exp(-Math.max(0,above)/capillary))
}

export function createShoreMemory({minX,maxX,minZ,maxZ,cell=.02,ground,low,high,swash=.007,
  drying=5,seep=.0006,capillary=.025,seed=0}={}){
  if(![minX,maxX,minZ,maxZ,cell,low,high,swash,drying,seep,capillary].every(Number.isFinite)||
     minX>=maxX||minZ>=maxZ||cell<=0||low>=high||swash<0||drying<=0||seep<0||capillary<=0||typeof ground!=='function')
    throw new RangeError('Expected a bounded tile, a ground sampler and a level interval')
  const columns=Math.round((maxX-minX)/cell)+1,rows=Math.round((maxZ-minZ)/cell)+1,n=columns*rows
  if(columns<4||rows<4||n>262144)throw new RangeError('Shore memory tile must have 16–262144 cells')
  const dx=(maxX-minX)/(columns-1),dz=(maxZ-minZ)/(rows-1),area=dx*dz
  const height=new Float64Array(n),porosity=new Float32Array(n)
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const k=j*columns+i,h=ground(minX+i*dx,minZ+j*dz)
    if(!Number.isFinite(h))throw new RangeError('Non-finite ground sample')
    height[k]=h
    // Two octaves of value noise so drying fronts break into patches.
    porosity[k]=.55+.55*hash(seed,k)+.35*hash(seed^0x51ed27,(i>>2)+(j>>2)*997)
  }
  // Lowest escape height of every cell to a free tile edge (drainage.js).
  // A cell whose spill stands above the level holds water in a hollow.
  const storage=depressionStorage(height,columns)
  const spill=new Float32Array(n)
  for(let k=0;k<n;k++)spill[k]=height[k]+storage[k]
  const surface=new Float32Array(n),flooded=new Float32Array(n)
  const hMin=low-.02,hMax=high+swash+.03,hStep=(hMax-hMin)/(memoryBins-1)
  const binTime=new Float64Array(memoryBins)
  const label=new Int32Array(n),queue=new Int32Array(n)
  const ages=new Float32Array(memoryBins)
  const hollows=Array.from({length:hollowLimit},()=>({cx:0,cz:0,rx:0,rz:0,surface:0,depth:0,volume:0,cells:0}))
  const out={time:0,level:NaN,reach:never,volume:0,retained:0,hollows:0,wetArea:0,filmArea:0,
    coverArea:0,flooded:0,version:0}
  let tick=-1,level=NaN,reach=never,dirty=true

  function reset(){
    surface.fill(-Infinity)
    flooded.fill(never)
    binTime.fill(never)
    reach=never
    level=NaN
    tick=-1
    dirty=true
  }
  function step(t,L){
    const dt=1/memoryRate,top=L+swash
    // The first tick has no history: start from a settled water table.
    if(!Number.isFinite(level))for(let k=0;k<n;k++)surface[k]=Math.min(spill[k],L)
    level=L
    if(top>reach)reach=top
    for(let b=0;b<memoryBins;b++)if(hMin+b*hStep<=top)binTime[b]=t
    for(let k=0;k<n;k++){
      const g=height[k]
      if(spill[k]<=L)surface[k]=L
      else if(surface[k]>g)surface[k]=Math.min(surface[k],spill[k])-seep*dt
      // Swash only reaches cells open to the stream.
      if(g<surface[k]||(g<=top&&spill[k]<=top))flooded[k]=t
    }
    dirty=true
  }
  /** Advance to `seconds`. `levelAt` is a number or a function of time. */
  function advance(seconds,levelAt){
    if(!Number.isFinite(seconds))throw new RangeError('Expected finite seconds')
    const at=typeof levelAt==='function'?levelAt:()=>levelAt
    const now=Math.floor(seconds*memoryRate+1e-6)
    if(now<tick)reset()
    for(let k=Math.max(tick+1,now-memoryRate*600);k<=now;k++){
      const L=at(k/memoryRate)
      if(!Number.isFinite(L))throw new RangeError('Expected a finite level')
      step(k/memoryRate,L)
    }
    tick=Math.max(tick,now)
    return summarise()
  }
  function film(k,t){
    const g=height[k]
    if(g<surface[k])return 1
    return Math.exp(-(t-flooded[k])/filmLife(drying,porosity[k],g-Math.max(level,surface[k]),capillary))
  }
  // Retained hollows: 4-connected cells with water above a rim that
  // stands higher than the stream. Largest volumes first.
  function summarise(){
    if(!dirty)return out
    dirty=false
    const t=tick/memoryRate
    label.fill(-1)
    let found=0,volume=0,wet=0,filmy=0,cover=0,flood=0
    const list=[]
    for(let k=0;k<n;k++){
      const g=height[k],s=surface[k]
      // Connected to the stream (by spill height), not merely below its level:
      // the floor of a cut-off hollow may lie deeper than the stream surface.
      if(spill[k]<=level){flood++;continue}
      const f=film(k,t)
      if(f>.5)wet++
      if(f>.05)filmy++
      if(s>g)cover++
      if(label[k]>=0||!(s>g+.0005)||spill[k]<=level)continue
      let head=0,tail=0,count=0,sx=0,sz=0,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,vol=0,top=-Infinity,deep=0
      label[k]=found;queue[tail++]=k
      while(head<tail){
        const c=queue[head++],i=c%columns,j=(c-i)/columns,d=surface[c]-height[c]
        count++;sx+=i;sz+=j;vol+=d;deep=Math.max(deep,d);top=Math.max(top,surface[c])
        x0=Math.min(x0,i);x1=Math.max(x1,i);z0=Math.min(z0,j);z1=Math.max(z1,j)
        for(const m of [i>0?c-1:-1,i<columns-1?c+1:-1,j>0?c-columns:-1,j<rows-1?c+columns:-1]){
          if(m<0||label[m]>=0||!(surface[m]>height[m]+.0005)||spill[m]<=level)continue
          label[m]=found;queue[tail++]=m
        }
      }
      found++
      volume+=vol*area
      if(count>=4)list.push({cx:minX+.5*(x0+x1)*dx,cz:minZ+.5*(z0+z1)*dz,
        rx:(.5*(x1-x0)+1)*dx*1.12,rz:(.5*(z1-z0)+1)*dz*1.12,surface:top,depth:deep,volume:vol*area,cells:count})
    }
    list.sort((a,b)=>b.volume-a.volume)
    for(let i=0;i<hollowLimit;i++)Object.assign(hollows[i],list[i]??{cx:0,cz:0,rx:0,rz:0,surface:0,depth:0,volume:0,cells:0})
    for(let b=0;b<memoryBins;b++)ages[b]=Math.min(9999,t-binTime[b])
    Object.assign(out,{time:t,level,reach,volume:volume*1000,retained:list.length,hollows:Math.min(hollowLimit,list.length),
      wetArea:wet*area,filmArea:filmy*area,coverArea:cover*area,flooded:flood*area})
    out.version++
    return out
  }
  reset()
  return {
    columns,rows,minX,maxX,minZ,maxZ,cell:dx,height,spill,surface,flooded,porosity,
    bins:{min:hMin,step:hStep,ages},hollows,drying,capillary,swash,
    advance,reset,
    get time(){return tick/memoryRate},
    get level(){return level},
    /** Film fraction 0–1 at a metric position (nearest cell); NaN outside. */
    film(x,z){
      const i=Math.round((x-minX)/dx),j=Math.round((z-minZ)/dz)
      if(i<0||j<0||i>=columns||j>=rows||tick<0)return NaN
      return film(j*columns+i,tick/memoryRate)
    },
    /** Retained or stream water surface in metres at a position, or NaN if dry. */
    water(x,z){
      const i=Math.round((x-minX)/dx),j=Math.round((z-minZ)/dz)
      if(i<0||j<0||i>=columns||j>=rows||tick<0)return NaN
      const k=j*columns+i
      return surface[k]>height[k]?surface[k]:NaN
    },
    summary:summarise,
    /** Seconds since the last wetting at a ground height (linear in bins). */
    age(h){
      summarise()
      const u=clamp((h-hMin)/hStep,0,memoryBins-1),b=Math.min(memoryBins-2,Math.floor(u)),f=u-b
      return ages[b]+(ages[b+1]-ages[b])*f
    }
  }
}
