import { HalfFloatType, LinearFilter } from 'three'
import { StorageTexture } from 'three/webgpu'
import { displayFraction, swashGoal, swashTick } from './solver.js'
import { swashBoundary } from './waves.js'
import { swashShader } from './compute-shader.js'

// Fixed steps are batched. The only per-step input from the host is a
// 1D wave train on the offshore edge. Bed, water, momentum, both foam
// charts and dry sand persist on the device across frames and cameras.
export async function createGpuSwash(renderer, domain, signal, {runout=false}={}) {
  const {nx,nz,n,level,cell,minX,minZ,maxX,maxZ,dt,rate,warmTicks,warm,period,waves,cx,shore} = domain
  const {device} = renderer.backend, {limits,queue} = device
  const height = runout ? 2 * (nz + 2) : nz
  if (Math.max(nx,height) > limits.maxTextureDimension2D) throw new RangeError('Swash grid too large for device')
  const batch = Math.min(128, Math.floor(262144 / nx))
  const stride = Math.max(16, limits.minUniformBufferOffsetAlignment)
  const offsets = Uint32Array.from({length:batch}, (_,i) => i*stride)
  const stamps = new Uint32Array(batch * stride / 4)
  const incoming = new Float32Array(batch * nx * 2)
  const boundary = swashBoundary(waves,Float64Array.from({length:nx},(_,i)=>cx(i)))
  const label = 'WateryJS swash '
  const buffers = [], maps = []
  let tick=0, steps=0, origin=0, index=0, revision=0, bytes=0, disposed=false, fraction=1
  const U=GPUBufferUsage
  function buffer(name, size, usage=U.STORAGE) {
    const b=device.createBuffer({label:label+name, size, usage})
    buffers.push(b); bytes+=size
    return b
  }
  function dispose() {
    if (disposed) return
    disposed=true
    for (const b of buffers) b.destroy()
    for (const m of maps) m.dispose()
  }
  function alive() { if (disposed) throw new Error('Swash simulation disposed') }
  try {
    const module=device.createShaderModule({label:label+'solver',code:swashShader(domain,{runout})})
    const visibility=GPUShaderStage.COMPUTE
    const entries=Array.from({length:8},(_,binding)=>({binding,visibility,
      buffer:{type:[0,1,2,4].includes(binding)?'read-only-storage':'storage'}}))
    entries.push({binding:8,visibility,buffer:{type:'uniform',hasDynamicOffset:true,minBindingSize:16}})
    const names=runout?['runout']:['flow','memory','material']
    for(let i=0;i<names.length;i++)entries.push({binding:9+i,visibility,storageTexture:{format:'rgba16float',access:'write-only'}})
    const groupLayout=device.createBindGroupLayout({entries})
    const layout=device.createPipelineLayout({bindGroupLayouts:[groupLayout]})
    const stages=await Promise.all(['momentum','limitFlux','continuity','evolve','pack'].map(entryPoint=>
      device.createComputePipelineAsync({label:label+entryPoint,layout,compute:{module,entryPoint}})))
    signal?.throwIfAborted()
    const targets=names.map(name=>{
      const t=new StorageTexture(nx,height)
      maps.push(t)
      t.name=label+name
      t.type=HalfFloatType
      t.minFilter=t.magFilter=LinearFilter
      t.generateMipmaps=t.flipY=false
      t.needsUpdate=true
      renderer.initTexture(t)
      bytes+=nx*height*8
      return renderer.backend.get(t).texture.createView()
    })
    const init=U.STORAGE|U.COPY_DST
    const terrain=buffer('terrain',16*n,init), drying=buffer('drying',8*n,init)
    const state=[0,1].map(i=>buffer('cells '+i,64*n,init|U.COPY_SRC))
    const snapshot=buffer('warm state',64*n,U.COPY_DST|U.COPY_SRC)
    const edge=buffer('boundary',incoming.byteLength,init), flux=buffer('flux',16*n)
    const limiter=buffer('limit',4*n), mid=buffer('intermediate',16*n)
    const info=buffer('time',stamps.byteLength,U.UNIFORM|U.COPY_DST)
    const groups=state.map((read,i)=>{
      const bindings=[terrain,drying,read,state[1-i],edge,flux,limiter,mid].map((buffer,binding)=>({binding,resource:{buffer}}))
      bindings.push({binding:8,resource:{buffer:info,size:16}})
      targets.forEach((resource,j)=>bindings.push({binding:9+j,resource}))
      return device.createBindGroup({layout:groupLayout,entries:bindings})
    })
    const base=new Float32Array(n*4), dry=new Float32Array(n*2), initial=new Float32Array(n*16)
    for(let k=0;k<n;k++){
      const bed=domain.b[k]-level, h=Math.max(0,-bed)
      base[4*k]=bed; base[4*k+1]=domain.sand[k]-level
      base[4*k+2]=domain.sink[k]; base[4*k+3]=domain.near[k]
      dry[2*k]=domain.damp[k]; dry[2*k+1]=domain.life[k]
      initial[16*k]=h
      initial[16*k+12]=initial[16*k+13]=h
      initial[16*k+4]=h>0?1:domain.damp[k]
      initial[16*k+6]=bed+h
      initial[16*k+7]=h>0?0:600
    }
    queue.writeBuffer(terrain,0,base); queue.writeBuffer(drying,0,dry)
    const gx=Math.ceil(nx/8),gz=Math.ceil(nz/8)
    function pack(pass) {
      pass.setBindGroup(0,groups[index],offsets,0,1)
      pass.setPipeline(stages[4]); pass.dispatchWorkgroups(gx,gz)
      revision++
    }

    function integrate(target, timestampWrites) {
      while(tick<target){
        const count=Math.min(batch,target-tick)
        for(let j=0;j<count;j++){
          const now=origin+(tick+j)*dt, s=j*stride/4
          // All clock predicates repeat at period (even, a multiple of
          // chartStride), including after a long, continuously running session.
          stamps[s]=(tick+j+1)%period; stamps[s+1]=j*nx; stamps[s+2]=period
          boundary(now,incoming,2*j*nx)
        }
        // Pack uses slot zero, after all simulation dispatches in the batch.
        stamps[3]=Math.round(65535*fraction)
        queue.writeBuffer(edge,0,incoming,0,2*count*nx)
        queue.writeBuffer(info,0,stamps,0,count*stride/4)
        const encoder=device.createCommandEncoder({label:label+'advance'})
        const pass=encoder.beginComputePass({label:label+'batch',timestampWrites:tick+count===target?timestampWrites:undefined})
        for(let j=0;j<count;j++){
          pass.setBindGroup(0,groups[index],offsets,j,1)
          for(let stage=0;stage<4;stage++){
            pass.setPipeline(stages[stage]);pass.dispatchWorkgroups(gx,gz)
          }
          index=1-index
        }
        tick+=count; steps+=count
        if(tick===target)pack(pass)
        pass.end()
        queue.submit([encoder.finish()])
      }
    }
    function refresh(encoder) {
      stamps[3]=Math.round(65535*fraction)
      queue.writeBuffer(info,12,stamps,3,1)
      const pass=encoder.beginComputePass({label:label+'publish'})
      pack(pass);pass.end()
    }
    function reset() {
      alive()
      origin=0; tick=warmTicks; index=0; fraction=1
      const encoder=device.createCommandEncoder()
      encoder.copyBufferToBuffer(snapshot,0,state[0],0,n*64)
      refresh(encoder)
      queue.submit([encoder.finish()])
    }
    function primeAt(t) {
      alive()
      origin=swashTick(t,rate)/rate
      tick=0; index=0; fraction=1
      queue.writeBuffer(state[0],0,initial)
      if(warmTicks)integrate(warmTicks)
      else{
        const encoder=device.createCommandEncoder()
        refresh(encoder)
        queue.submit([encoder.finish()])
      }
      return tick
    }
    function advance(t, timestampWrites) {
      alive()
      const goal=swashGoal(t,rate,origin,warmTicks,tick)
      if(goal.reset)reset()
      const last=fraction
      fraction=displayFraction(t,rate,origin,warmTicks,goal.target)
      if(goal.target!==tick)integrate(goal.target,timestampWrites)
      else if(last!==fraction){
        const encoder=device.createCommandEncoder()
        refresh(encoder)
        queue.submit([encoder.finish()])
      }
      return tick
    }
    primeAt(0)
    const save=device.createCommandEncoder()
    save.copyBufferToBuffer(state[index],0,snapshot,0,n*64)
    queue.submit([save.finish()])
    signal?.throwIfAborted()

    // Diagnostics are opt-in. The copy is submitted before the first
    // await, so advancing or resetting cannot change an in-flight sample.
    async function readState() {
      alive()
      const time=origin+tick*dt-warm
      const copy=device.createBuffer({size:64*n,usage:U.COPY_DST|U.MAP_READ})
      try{
        const encoder=device.createCommandEncoder()
        encoder.copyBufferToBuffer(state[index],0,copy,0,n*64)
        queue.submit([encoder.finish()])
        await copy.mapAsync(GPUMapMode.READ)
        const values=new Float32Array(copy.getMappedRange())
        const depth=new Float32Array(n), foam=new Float32Array(n)
        const u=new Float32Array((nx+1)*nz), w=new Float32Array(nx*(nz+1))
        const wet=new Float32Array(n), sheen=new Float32Array(n), crest=new Float32Array(n)
        const drawnDepth=new Float32Array(n), drawnFoam=new Float32Array(n)
        const offset=new Float32Array(n*2), secondOffset=new Float32Array(n*2)
        for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k++){
          const m=16*k
          depth[k]=values[m];u[k+j]=values[m+1];w[k]=values[m+2];foam[k]=values[m+3]
          wet[k]=values[m+4];sheen[k]=values[m+5];crest[k]=values[m+6]+level
          drawnDepth[k]=values[m+13];drawnFoam[k]=values[m+15]
          offset[2*k]=values[m+8];offset[2*k+1]=values[m+9]
          secondOffset[2*k]=values[m+10];secondOffset[2*k+1]=values[m+11]
        }
        return {depth,u,w,foam,wet,sheen,crest,offset,secondOffset,drawnDepth,drawnFoam,time}
      }finally{copy.destroy()}
    }
    async function measure(out) {
      const {depth,foam,u,w,time}=await readState()
      return domain.measure(depth,foam,u,w,time,out)
    }
    return {
      backend:'webgpu',renderer,maps,bytes,nx,nz,cell,minX,minZ,maxX,maxZ,rate,warm,level,shore,bed:domain.b,glide:domain.glide,
      advance,primeAt,reset,readState,measure,dispose,
      get revision(){return revision}, get disposed(){return disposed},
      get blend(){return .5-.5*Math.cos(2*Math.PI*(tick%period)/period)},
      get displayClock(){return origin+(tick-1+fraction)*dt},
      get displayBlend(){return .5-.5*Math.cos(2*Math.PI*((tick-1+fraction)%period)/period)},
      get time(){return origin+tick*dt-warm}, get clock(){return origin+tick*dt},
      get tick(){return tick}, get steps(){return steps}
    }
  } catch(error) { dispose(); throw error }
}
