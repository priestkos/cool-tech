import {DataTexture,DataUtils,HalfFloatType,LinearFilter} from 'three'
import {swashDomain,swashFromDomain} from './swash/solver.js'

const sat=x=>Math.max(0,Math.min(1,x))
const ramp=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
const pulse=t=>t<=0||t>=1?0:16*t*t*(1-t)*(1-t)

// Propagate each actual impact to a characteristic boundary of the shallow
// domain. Positive and negative pulses have equal integral, so a periodic
// sea cannot continuously inject mean volume into the shoreline.
export function surfBoundary(zone,{edge=zone.shore-1.42,warm=0}={}){
  if(!Number.isFinite(edge)||!Number.isFinite(warm))throw RangeError('Invalid surf boundary')
  const maxPulses=256
  const transects=new Map()
  function lineAt(x){
    if(transects.has(x))return transects.get(x)
    const line=zone.transect(x)
    line.speedAtEdge=Math.max(.56,Math.sqrt(9.81*Math.max(.04,zone.level-zone.bottom(x,edge))))
    line.pulses=[{},{},{}]
    if(transects.size>=1024)transects.clear()
    transects.set(x,line)
    return line
  }
  const memory={}
  function at(x,t){
    if(!Number.isFinite(x)||!Number.isFinite(t))throw RangeError('Invalid surf query')
    if(memory.x===x&&memory.t===t)return memory
    const l=lineAt(x)
    const now=t-warm,dt=zone.period
    if(!Number.isFinite(now))throw RangeError('Outside surf clock')
    // Sum every pulse still crossing the boundary. Truncating the old
    // trough on a new impact adds water when the travel time is nonzero.
    const largest=Math.max(0,edge-l.breakAt)/l.speedAtEdge
    const earliest=Math.max(0,edge-l.breakAt-.21*zone.length)/l.speedAtEdge
    const first=Math.ceil((now-largest-l.arrival)/dt-.90)
    const last=Math.floor((now-earliest-l.arrival)/dt+.1)
    if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||!Number.isSafeInteger(last+1)||
        last-first+1>maxPulses)
      throw RangeError('Outside surf clock')
    let h=0,foam=0
    for(let id=first;id<=last;id++){
      const hit=l.pulses[(id%3+3)%3]
      if(hit.id!==id){
        zone.impact(l,id,hit)
        hit.arrives=hit.time+Math.max(0,edge-hit.z)/l.speedAtEdge
      }
      const u=(now-hit.arrives)*4.8/dt
      if(u<=0||u>=3.8||hit.height<=0)continue
      const front=pulse(u/.96)
      const trough=pulse((u-.92)/2.88)/3
      h+=.284*hit.height*(front-trough)
      foam+=(.38+.35*hit.energy)*ramp(0,.15,hit.height)*pulse(u/1.26)*(zone.froth?.(x,now-hit.arrives,id)??1)
    }
    memory.x=x;memory.t=t;memory.elevation=h;memory.foam=sat(foam)
    return memory
  }
  return {elevation:(x,t)=>at(x,t).elevation,foam:(x,t)=>at(x,t).foam}
}

const between=(old,now,f)=>now+(old-now)*(1-f)
export function createRunout(zone,{minX=-7.2,maxX=7.2,minZ=zone.shore-1.42,maxZ=zone.shore+2.42,
    cell=.12,rate=72,warm=zone.period,glide=.75*cell,stones=[],seed=6138,backend='auto'}={}){
  if(!['auto','cpu','webgpu'].includes(backend))throw RangeError('Invalid runout backend')
  if(!Number.isFinite(glide)||glide<0)throw RangeError('Invalid runout glide')
  // The drawn film trails its cells by two low passes. Feed the edge early by
  // as much, so that the bore still meets the analytic front it came from.
  const waves=surfBoundary(zone,{edge:minZ,warm:warm-2*glide})
  const beach={level:zone.level,coarse:zone.bottom,seed,stones}
  const options={beach,waves,minX,maxX,minZ,maxZ,cell,rate,warm,glide,
    friction:.0046,breaking:.89,foamLife:3.72,strandLife:3.1,drying:12}
  const domain=swashDomain(options),{nx,nz}=domain
  // The flow and two material charts share a binding. The last row of
  // each tile is padded so bilinear filtering cannot bleed between them.
  const stride=nx*nz*4,row=4*nx,gap=stride+row*2
  const box=[minX,minZ,1/(cell*nx),1/(cell*nz)]
  let last=-1,reach=0,forecast,sim,texture,pixels,data,pending,disposed=false
  function alive(){if(disposed)throw Error('Runout disposed')}
  // Race a shared init promise against a caller's own AbortSignal so one
  // caller can cancel its wait without aborting another caller's init.
  function wait(promise,signal){
    if(!signal)return promise
    signal.throwIfAborted()
    return new Promise((resolve,reject)=>{
      const abort=()=>reject(signal.reason)
      signal.addEventListener('abort',abort,{once:true})
      promise.then(
        v=>{signal.removeEventListener('abort',abort);resolve(v)},
        e=>{signal.removeEventListener('abort',abort);reject(e)}
      )
    })
  }
  function assertRenderer(renderer){
    alive()
    if(pending||(!sim&&backend==='webgpu'))throw Error('Await runout.prepare(renderer) before using the GPU runout')
    if(sim?.renderer&&sim.renderer!==renderer)throw Error('Runout belongs to another renderer')
  }
  // A synchronous update without prepare() retains the original CPU path.
  function ready(){
    alive()
    if(sim)return sim
    if(pending||backend==='webgpu')throw Error('Await runout.prepare(renderer) before using the GPU runout')
    sim=swashFromDomain(domain)
    pixels=new Uint16Array(2*gap)
    data=new Float32Array(stride)
    texture=new DataTexture(pixels,nx,2*(nz+2),undefined,HalfFloatType)
    texture.magFilter=texture.minFilter=LinearFilter
    texture.name='WateryJS · runout surface, foam, wetness, velocity'
    return sim
  }
  async function prepare(renderer,signal){
    alive()
    signal?.throwIfAborted()
    if(pending){
      if(pending.renderer!==renderer)throw Error('Runout belongs to another renderer')
      await wait(pending.promise,signal)
    }else if(!sim&&backend!=='cpu'&&renderer?.isWebGPURenderer){
      const task=(async()=>{
        await renderer.init()
        alive()
        signal?.throwIfAborted()
        const limits=renderer.backend?.device?.limits
        if(!renderer.backend?.isWebGPUBackend||!(limits?.maxStorageBuffersPerShaderStage>=8)||
          Math.max(nx,2*(nz+2))>limits.maxTextureDimension2D)return
        const {createGpuSwash}=await import('./swash/compute.js')
        alive()
        signal?.throwIfAborted()
        const gpu=await createGpuSwash(renderer,domain,signal,{runout:true})
        if(disposed||signal?.aborted){
          gpu.dispose()
          alive()
          signal.throwIfAborted()
        }
        sim=gpu
        texture=sim.maps[0]
      })()
      pending={renderer,promise:task.finally(()=>{pending=null})}
      await wait(pending.promise,signal)
    }
    alive()
    signal?.throwIfAborted()
    if(sim?.renderer&&sim.renderer!==renderer)throw Error('Runout belongs to another renderer')
    if(!sim&&backend==='webgpu')throw RangeError('Runout requires native WebGPU')
    return ready().backend
  }
  function seek(state,t){
    const window=Math.max(12,2*warm)
    if(t-state.time>window||(t<state.time-1/rate&&t>window))state.primeAt(t)
    else state.advance(t)
  }
  function update(seconds){
    ready()
    const t=Math.max(0,seconds)
    const goal=Math.floor(t*rate+1e-6)
    const fraction=sim.fraction
    seek(sim,t)
    if(sim.backend==='webgpu'){last=goal;return}
    if(goal===last&&sim.fraction===fraction)return
    const edge=pack(sim,data,true)
    reach=edge>=0?minZ+(Math.floor(edge/nx)+.5)*cell:minZ
    for(let i=0;i<2;i++){
      const k=i*gap
      pixels.copyWithin(k,k+row,k+row*2)
      pixels.copyWithin(k+row+stride,k+stride,k+row+stride)
    }
    texture.needsUpdate=true
    last=goal
  }
  function pack(state,values,upload){
    const {bed,wet,w,offset,secondOffset,view}=state
    const half=DataUtils.toHalfFloat
    // Gameplay samples the drawn film at exact ticks. Only the picture moves between.
    const {fraction:f,chartFraction:g}=state
    const {previousView:view0,previousW:w0,previousOffset:o0,previousSecondOffset:s0}=state
    let edge=-Infinity
    for(let i=0,k=0;i<bed.length;i++,k+=4){
      const q=4*i,h=view[q+1],v=.5*(w[i]+w[i+nx])
      const dry=Math.max(0,1-h/.003)
      const z=bed[i]-zone.level+h-.003*dry*dry
      values[k]=z;values[k+1]=view[q+3];values[k+2]=wet[i];values[k+3]=v
      if(!upload)continue
      const a=k+row,b=a+gap,j=2*i
      const d=between(view0[q+1],view[q+1],f),thin=Math.max(0,1-d/.003)
      pixels[a]=half(bed[i]-zone.level+d-.003*thin*thin);pixels[a+1]=half(between(view0[q+3],view[q+3],f))
      pixels[a+2]=half(wet[i]);pixels[a+3]=half(between(.5*(w0[i]+w0[i+nx]),v,f))
      for(let n=0;n<2;n++){
        pixels[b+n]=half(between(o0[j+n],offset[j+n],g))
        pixels[b+n+2]=half(between(s0[j+n],secondOffset[j+n],g))
      }
      if(h>.0016&&i>edge)edge=i
    }
    return edge
  }
  // Synchronous gameplay samples never wait on the graphics queue.
  // Construct a second fixed-step state only on the first such query.
  function probe(t){
    const goal=Math.floor(t*rate+1e-6)
    forecast??={sim:swashFromDomain(domain),values:new Float32Array(stride),tick:-1}
    if(forecast.tick!==goal){
      seek(forecast.sim,t)
      pack(forecast.sim,forecast.values,false)
      forecast.tick=goal
    }
    return forecast
  }
  function sample(x,z,out={},seconds){
    alive()
    const u=(x-minX)*box[2],v=(z-minZ)*box[3]
    const b=ramp(0,.095,Math.min(u,1-u))*ramp(0,.14,v)*(1-ramp(.92,1,v))
    out.weight=b
    if(b===0){out.height=zone.level;out.foam=out.wet=out.velocity=out.lateral=0;return out}
    const px=Math.max(0,Math.min(nx-1.001,u*nx-.5)),pz=Math.max(0,Math.min(nz-1.001,v*nz-.5))
    const i=Math.floor(px),j=Math.floor(pz),dx=px-i,dz=pz-j
    const k=4*(j*nx+i),m=k+4*nx
    // Physics can ask about another instant without rewinding the live
    // texture or revising its history in between two camera draws.
    const t=seconds===undefined?Math.max(0,last/rate):Math.max(0,seconds)
    const goal=Math.floor(t*rate+1e-6)
    const live=sim?.backend==='cpu'&&goal===last
    const state=live?null:probe(t)
    const flow=live?sim:state.sim,values=live?data:state.values
    const read=n=>(values[k+n]*(1-dx)+values[k+n+4]*dx)*(1-dz)+(values[m+n]*(1-dx)+values[m+n+4]*dx)*dz
    out.height=zone.level+read(0);out.foam=read(1);out.wet=read(2);out.velocity=read(3)
    const a=j*(nx+1)+i,c=a+nx+1,f=flow.u
    out.lateral=.5*((f[a]*(1-dx)+f[a+1]+f[a+2]*dx)*(1-dz)+(f[c]*(1-dx)+f[c+1]+f[c+2]*dx)*dz)
    return out
  }
  function edgeOf(depth,stride=1,at=0){
    for(let i=nx*nz-1;i>=0;i--)if(depth[stride*i+at]>.0016)return minZ+(Math.floor(i/nx)+.5)*cell
    return minZ
  }
  async function measureReach(){
    return ready().backend==='webgpu'?edgeOf((await sim.readState()).drawnDepth):reach
  }
  return {box,prepare,assertRenderer,update,sample,measureReach,
    get texture(){ready();return texture},get sim(){return ready()},
    get backend(){return sim?.backend??null},get probing(){return !!forecast},
    get reach(){return sim?.backend==='webgpu'?edgeOf(probe(Math.max(0,last/rate)).sim.view,4,1):reach},
    dispose(){
      if(disposed)return
      disposed=true;forecast=null
      if(sim?.dispose)sim.dispose()
      else texture?.dispose()
    }}

}
