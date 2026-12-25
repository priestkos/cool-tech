import {waves,waterBands,waveEncoding,waveLayout,prepareSpectra,bakeWaveAtlasCPU} from './spectrum.js';

// A row and then a column transform, each in one workgroup. All butterfly
// exchanges stay in shared memory. Only the eight packed frames in flight
// and one row/height scratch set are ever resident on the compute device.
const packSize=8;

// Append both tables to the existing spectrum buffer. Reusing these small
// roots avoids implementation-dependent sin/cos accuracy at every butterfly
// and keeps identical phases at equivalent integer harmonics.
function roots(n,frames){
 const result=new Float32Array(4*Math.max(n/2,frames));
 for(let i=0;i<n/2;i++){
   const a=2*Math.PI*i/n;
   result[i*4]=Math.cos(a);result[i*4+1]=Math.sin(a);
 }
 for(let i=0;i<frames;i++){
   const a=-2*Math.PI*i/frames;
   result[i*4+2]=Math.cos(a);result[i*4+3]=Math.sin(a);
 }
 return result;
}

function shader(n){
 return /*wgsl*/`
const N=${n}u;
const COUNT=N*N;
@group(0) @binding(0) var<storage,read> spectrum:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> rows:array<vec2f>;
@group(0) @binding(2) var<storage,read_write> surface:array<f32>;
@group(0) @binding(3) var<storage,read_write> photons:array<atomic<u32>>;
@group(0) @binding(4) var<storage,read_write> result:array<u32>;
struct Window { first:u32, rate:f32, focus:f32, heightScale:f32, frames:u32 }
@group(0) @binding(5) var<uniform> band:Window;
var<workgroup> data:array<vec2f,${n}>;

fn turn(a:vec2f,r:vec2f)->vec2f{
 return vec2f(r.x*a.x-r.y*a.y,r.y*a.x+r.x*a.y);
}

fn ifft(i:u32,w:vec2f)->vec2f{
 data[reverseBits(i)>>${32-Math.log2(n)}u]=w;
 workgroupBarrier();
 for(var span=1u;span<N;span*=2u){
   if(i<N/2u){
     let j=i%span;
     let a=(i/span)*(2u*span)+j;
     let l=data[a];
     let r=turn(data[a+span],spectrum[COUNT+j*N/(2u*span)].xy);
     data[a]=l+r;
     data[a+span]=l-r;
   }
   workgroupBarrier();
 }
 return data[i];
}

@compute @workgroup_size(${n})
fn east(@builtin(local_invocation_index) x:u32,@builtin(workgroup_id) g:vec3u){
 let k=x+N*g.x;
 let a=spectrum[k];
 let cycle=(i32(a.z)*i32(band.first+g.y))%i32(band.frames);
 let phase=spectrum[COUNT+u32(select(cycle,cycle+i32(band.frames),cycle<0))].zw;
 rows[k+COUNT*g.y]=ifft(x,turn(a.xy,phase));
}
@compute @workgroup_size(${n})
fn north(@builtin(local_invocation_index) y:u32,@builtin(workgroup_id) g:vec3u){
 let k=g.x+N*y+COUNT*g.y;
 surface[k]=ifft(y,rows[k]).x;
 atomicStore(&photons[k],0u);
}

fn slot(p:vec2i,slice:u32)->u32{
 let c=vec2u(p)&vec2u(N-1u);
 return c.x+N*c.y+COUNT*slice;
}

fn gradient(p:vec2i,slice:u32)->vec2f{
 let x=vec2i(1,0);
 let z=vec2i(0,1);
 return (band.rate*.5)*vec2f(surface[slot(p+x,slice)]-surface[slot(p-x,slice)],
   surface[slot(p+z,slice)]-surface[slot(p-z,slice)]);
}

// Conservative tent splats. Fixed-point atomics keep the answer independent
// of the order in which the refracted rays land on a patch of sand.
fn deposit(p:vec2i,slice:u32,w:f32){
 atomicAdd(&photons[slot(p,slice)],u32(round(w*16384.)));
}
@compute @workgroup_size(8,8)
fn focusRays(@builtin(global_invocation_id) id:vec3u){
 let p=vec2i(id.xy);
 let f=id.z;
 let slope=gradient(p,f);
 for(var j=-1;j<=1;j+=2){
   let dz=vec2i(0,j);
   let south=gradient(p+dz,f);
   for(var i=-1;i<=1;i+=2){
     let dx=vec2i(i,0);
     let normal=(slope*9.+gradient(p+dx,f)*3.+south*3.+gradient(p+dx+dz,f))*.0625;
     let bed=vec2f(p)+.25*vec2f(vec2i(i,j))+normal*band.focus;
     let q=vec2i(floor(bed));
     let t=fract(bed);
     deposit(q,f,(1.-t.x)*(1.-t.y));
     deposit(q+vec2i(1,0),f,t.x*(1.-t.y));
     deposit(q+vec2i(0,1),f,(1.-t.x)*t.y);
     deposit(q+vec2i(1),f,t.x*t.y);
   }
 }
}
@compute @workgroup_size(8,8)
fn finish(@builtin(global_invocation_id) id:vec3u){
 let q=vec2i(id.xy);
 let k=slot(q,id.z);
 let slope=gradient(q,id.z);
 let beam=f32(atomicLoad(&photons[k]))/65536.;
 let packed=vec4f(128.+slope*${waveEncoding.slope}.,128.+surface[k]*band.heightScale,beam*${waveEncoding.light}.);
 result[k]=pack4x8unorm(packed/255.);
}
`;
}

// Pop scopes before yielding. A device supplied by the host may also be
// rendering unrelated frames, with its own validation and loss handlers.
async function checked(device,submit){
 device.pushErrorScope('validation');
 device.pushErrorScope('out-of-memory');
 device.pushErrorScope('internal');
 let result;
 try{result=submit()}catch(error){result=Promise.reject(error)}
 const [value,...errors]=await Promise.all([result,device.popErrorScope(),device.popErrorScope(),device.popErrorScope()]);
 const problem=errors.find(Boolean);
 if(problem)throw new Error(problem.message);
 return value;
}

export function bakeWaterGPU(field,spec=waves,onProgress=null,options={}){
 return bakeWaveAtlasGPU([field],[spec],onProgress,0,options);
}

// The atlas shares one device, four pipelines and at most eight frames of
// scratch space, even with different periods and frame counts per band.
export async function bakeWaveAtlasGPU(fields,bands=waterBands,onProgress=null,extraLayers=0,options={}){
 const {signal,device:borrowed,gpu=globalThis.navigator?.gpu,allowFallback=false}=options;
 signal?.throwIfAborted();
 const {n,bytes,layerBytes,starts}=waveLayout(bands,extraLayers,fields);
 if(!fields)throw new TypeError('Expected wave spectra');
 const label='Inland waves';
 let adapter;
 if(!borrowed){
   adapter=await gpu?.requestAdapter();
   signal?.throwIfAborted();
   if(!adapter||(!allowFallback&&(adapter.info?.isFallbackAdapter||adapter.isFallbackAdapter)))return null;
 }
 const resources=[];
 const device=borrowed??await adapter.requestDevice({label});
 try{
   signal?.throwIfAborted();
   const longest=bands.reduce((m,s)=>Math.max(m,s.frames),0);
   const batch=Math.min(packSize,longest);
   const spectrumBytes=fields[0].byteLength;
   const scratch=batch*layerBytes,U=GPUBufferUsage;
   const buffer=(size,usage)=>{
     const item=device.createBuffer({label,size,usage});
     resources.push(item);
     return item;
   };
   let bindings,target,group;
   const stages=await checked(device,()=>{
     const module=device.createShaderModule({label,code:shader(n)});
     const entries=Array.from({length:6},(_,binding)=>({binding,visibility:GPUShaderStage.COMPUTE,
       buffer:{type:binding===5?'uniform':binding===0?'read-only-storage':'storage'}}));
     const groupLayout=device.createBindGroupLayout({entries,label});
     const layout=device.createPipelineLayout({label,bindGroupLayouts:[groupLayout]});
     bindings=[buffer(spectrumBytes+16*Math.max(n/2,longest),U.STORAGE|U.COPY_DST),buffer(scratch*2,U.STORAGE),
       buffer(scratch,U.STORAGE),buffer(scratch,U.STORAGE),buffer(scratch,U.STORAGE|U.COPY_SRC),buffer(32,U.UNIFORM|U.COPY_DST)];
     target=buffer(scratch,U.COPY_DST|U.MAP_READ);
     group=device.createBindGroup({label,layout:groupLayout,
       entries:bindings.map((buffer,binding)=>({binding,resource:{buffer}}))});
     return Promise.all(['east','north','focusRays','finish'].map(entryPoint=>
       device.createComputePipelineAsync({label:label+' '+entryPoint,layout,compute:{module,entryPoint}})));
   });
   const data=new Uint8Array(bytes);
   const config=new ArrayBuffer(32),params=new Uint32Array(config),band=new Float32Array(config,4,3);
   for(const [index,{length,focus,heightScale,frames}] of bands.entries()){
     band.set([n/length,(1-1/1.333)*focus*n/length,heightScale??waveEncoding.height]);
     params[4]=frames;
     for(let frame=0;frame<frames;frame+=batch){
       signal?.throwIfAborted();
       const count=Math.min(batch,frames-frame),size=count*layerBytes;
       await checked(device,()=>{
         if(!frame){
           device.queue.writeBuffer(bindings[0],0,fields[index]);
           if(!index||frames!==bands[index-1].frames)
             device.queue.writeBuffer(bindings[0],spectrumBytes,roots(n,frames));
         }
         params[0]=frame;
         device.queue.writeBuffer(bindings[5],0,config);
         const encoder=device.createCommandEncoder({label});
         const pass=encoder.beginComputePass({label});
         pass.setBindGroup(0,group);
         for(const [stage,pipeline]of stages.entries()){
           pass.setPipeline(pipeline);
           if(stage<2)pass.dispatchWorkgroups(n,count);
           else pass.dispatchWorkgroups(n/8,n/8,count);
         }
         pass.end();
         encoder.copyBufferToBuffer(bindings[4],0,target,0,size);
         device.queue.submit([encoder.finish()]);
         return target.mapAsync(GPUMapMode.READ,0,size);
       });
       try{data.set(new Uint8Array(target.getMappedRange(0,size)),(starts[index]+frame)*layerBytes)}
       finally{target.unmap()}
       signal?.throwIfAborted();
       onProgress?.(starts[index]+frame+count);
       signal?.throwIfAborted();
     }
   }
   const info=adapter?.info??device.adapterInfo;
   return {data,device:{vendor:info?.vendor,architecture:info?.architecture}};
 }finally{
   for(const buffer of resources)buffer.destroy();
   if(!borrowed)device.destroy();
 }
}

// One engine entry for browsers, workers and CPU-only processes. Progress
// is monotonic even if a failed GPU batch must be recomputed on the CPU.
export async function bakeWaveAtlas({bands=waterBands,spectra,seed=0,reverseWind=false,extraLayers=0,
 backend='auto',device,gpu,signal,onProgress}={}){
 signal?.throwIfAborted();
 if(!['auto','webgpu','cpu'].includes(backend))throw new RangeError('Unknown wave backend');
 const layout=waveLayout(bands,extraLayers,spectra);
 bands=bands.map(b=>({...b}));
 const fields=spectra??prepareSpectra(bands,{seed,reverseWind});
 let issue,failedCallback=false,progress=0;
 const report=onProgress&&((frame)=>{
   if(frame<=progress)return;
   progress=frame;
   try{onProgress(frame,layout.frames)}catch(error){failedCallback=true;throw error}
 });
 if(backend!=='cpu'){
   try{
     const result=await bakeWaveAtlasGPU(fields,bands,report,extraLayers,{device,gpu,signal,allowFallback:backend==='webgpu'});
     if(result)return {data:result.data,bands,layout,backend:'webgpu',adapter:result.device};
     if(backend==='webgpu')throw new Error('WebGPU unavailable');
   }catch(error){
     if(backend==='webgpu'||failedCallback||signal?.aborted)throw error;
     issue=error?.message??String(error);
   }
 }
 const data=bakeWaveAtlasCPU(fields,extraLayers,bands,{signal,onProgress:report});
 return {data,bands,layout,backend:'cpu',issue};
}
