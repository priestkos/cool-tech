// Dynamic inverse synthesis for the open ocean. A workgroup owns a full
// row/column and packs two Hermitian signals in each complex transform.
// Dispatch boundaries, never cross-workgroup barriers, separate the axes.
function transforms(n){
  return /* wgsl */`
const N=${n}u;
const NN=N*N;
struct Mode { seed:vec4f, wave:vec4f }
struct Line { a:vec4f, b:vec4f }
struct Clock { time:vec4f, drift:vec4f, length:vec4f }
@group(0) @binding(0) var<storage,read> modes:array<Mode>;
@group(0) @binding(1) var<storage,read> roots:array<vec2f>;
@group(0) @binding(2) var<storage,read_write> rows:array<Line>;
@group(0) @binding(3) var<uniform> clock:Clock;
@group(0) @binding(4) var<storage,read> history:array<vec2f>;
@group(0) @binding(5) var<storage,read_write> stock:array<vec2f>;
@group(0) @binding(6) var bank:texture_storage_2d_array<rgba16float,write>;
var<workgroup> data:array<Line,${n}>;
fn turn4(v:vec4f,r:vec2f)->vec4f{
  return r.x*v+r.y*vec4f(-v.y,v.x,-v.w,v.z);
}
fn butterfly(i:u32,v:Line)->Line{
  data[reverseBits(i)>>${32-Math.log2(n)}u]=v;
  workgroupBarrier();
  for(var span=1u;span<N;span*=2u){
    if(i<N/2u){
      let j=i%span;
      let a=(i/span)*(2u*span)+j;
      let l=data[a];
      let r=data[a+span];
      let rotation=roots[j*N/(2u*span)];
      let c=turn4(r.a,rotation);
      let d=turn4(r.b,rotation);
      data[a]=Line(l.a+c,l.b+d);
      data[a+span]=Line(l.a-c,l.b-d);
    }
    workgroupBarrier();
  }
  return data[i];
}
fn rotate(m:Mode)->vec2f{
  let a=m.seed.xy*clock.time.w+m.seed.zw*clock.time.z;
  let phi=clock.time.x*m.wave.x;
  return cos(phi)*a+sin(phi)*vec2f(a.y,-a.x);
}
@compute @workgroup_size(${n})
fn east(@builtin(local_invocation_index) x:u32,@builtin(workgroup_id) g:vec3u){
  let origin=g.y*NN;
  let p=origin+x+N*g.x;
  let q=origin+((N-x)&(N-1u))+N*((N-g.x)&(N-1u));
  let a=modes[p];
  let h=rotate(a)+rotate(modes[q])*vec2f(1.,-1.);
  let k=a.wave.w;
  let ux=a.wave.y;
  let uz=a.wave.z;
  let chop=clock.drift.z;
  let s=vec2f(-h.y,h.x);
  let u=vec4f(chop*(ux*s-uz*h),h*(1.-k*ux));
  let v=vec4f(k*(uz-chop*ux*ux)*s,-chop*k*uz*(uz*h+ux*s));
  rows[p]=butterfly(x,Line(u,v));
}
fn at(p:vec2i,origin:u32)->vec2f{
  let id=vec2u(p)&vec2u(N-1u);
  return history[origin+id.x+N*id.y];
}
fn advect(p:vec2f,origin:u32)->vec2f{
  let cell=vec2i(floor(p));
  let u=fract(p);
  return mix(mix(at(cell,origin),at(cell+vec2i(1,0),origin),u.x),
    mix(at(cell+vec2i(0,1),origin),at(cell+vec2i(1),origin),u.x),u.y);
}
@compute @workgroup_size(${n})
fn north(@builtin(local_invocation_index) z:u32,@builtin(workgroup_id) g:vec3u){
  let band=g.y;
  let index=g.x+N*z+NN*band;
  let p=vec2i(i32(g.x),i32(z));
  let v=butterfly(z,rows[index]);
  let slope=vec2f(v.a.w,v.b.x);
  let J=(1.+v.b.y)*(1.+v.b.z)-v.b.w*v.b.w;
  let birth=smoothstep(.21,.47,1.-J)*smoothstep(-.02,.16,v.a.z*vec3f(1.,3.,12.)[band]);
  let dt=clock.time.y;
  var old=vec2f(0.);
  if(dt>0.){
    let delta=dt*f32(N)/clock.length[band]*(clock.drift.xy+vec2f(.084,-.041));
    old=advect(vec2f(p)-delta,NN*band)*exp(-dt/vec3f(2.5,1.42,.64)[band]);
  }
  let coverage=max(birth,old.x);
  let age=select(0.,old.y+dt*old.x,old.x>birth && old.x>.0004);
  stock[index]=vec2f(coverage,age);
  textureStore(bank,p,i32(band),vec4f(v.a.x,v.a.z,v.a.y,v.b.w));
  textureStore(bank,p,i32(band+3u),vec4f(slope,v.b.y,v.b.z));
  textureStore(bank,p,i32(band+6u),vec4f(coverage,age,dot(slope,slope),J));
}
`
}

const downsample=/*wgsl*/`
@group(0) @binding(0) var source:texture_2d_array<f32>;
@group(0) @binding(1) var dest:texture_storage_2d_array<rgba16float,write>;
@compute @workgroup_size(8,8,1)
fn filterLevel(@builtin(global_invocation_id) id:vec3u){
  if(any(id.xy>=textureDimensions(dest))){return;}
  let p=vec2i(id.xy)*2;
  let j=i32(id.z);
  let s=textureLoad(source,p,j,0)+textureLoad(source,p+vec2i(1,0),j,0)
    +textureLoad(source,p+vec2i(0,1),j,0)+textureLoad(source,p+vec2i(1),j,0);
  textureStore(dest,vec2i(id.xy),j,s*.25);
}`

/** Write nine layers of a host-owned RGBA16F array, including its mips.
 * No per-frame mapAsync or device-side readback. Renderer-independent. */
export async function createOceanTransform(device,spectrum,texture,{signal}={}){
  const n=spectrum.n,count=n*n*3
  if(!device||!texture||texture.format!=='rgba16float'||texture.width!==n||texture.height!==n||texture.depthOrArrayLayers!==9)
    throw TypeError('Expected an ocean storage array')
  if(!(texture.usage&GPUTextureUsage.STORAGE_BINDING)||!(texture.usage&GPUTextureUsage.TEXTURE_BINDING))throw TypeError('Missing ocean texture usage')
  if(n>device.limits.maxComputeInvocationsPerWorkgroup||n>device.limits.maxComputeWorkgroupSizeX||32*n>device.limits.maxComputeWorkgroupStorageSize)
    throw RangeError('Ocean workgroup does not fit')
  signal?.throwIfAborted()
  const owned=[]
  let bytes=0,disposed=false
  const buffer=(label,size,usage=GPUBufferUsage.STORAGE)=>{
    const b=device.createBuffer({label:'WateryJS sea '+label,size,usage})
    owned.push(b);bytes+=size
    return b
  }
  function dispose(){
    if(disposed)return
    disposed=true
    for(const b of owned)b.destroy()
  }
  const compile=(module,entryPoint)=>device.createComputePipelineAsync({label:'WateryJS '+entryPoint,
    layout:'auto',compute:{module,entryPoint}})
  try{
    const code=device.createShaderModule({label:'WateryJS dynamic ocean',code:transforms(n)})
    const mipCode=device.createShaderModule({label:'WateryJS sea variance filter',code:downsample})
    const [east,north,mip]=await Promise.all([compile(code,'east'),compile(code,'north'),compile(mipCode,'filterLevel')])
    signal?.throwIfAborted()
    const U=GPUBufferUsage,upload=U.STORAGE|U.COPY_DST
    const modes=buffer('spectrum',32*count,upload),rows=buffer('rows',32*count)
    const stock=[buffer('foam A',8*count),buffer('foam B',8*count)]
    const clock=buffer('time',48,U.UNIFORM|U.COPY_DST),roots=buffer('twiddle',4*n,upload)
    const twiddle=new Float32Array(n)
    for(let i=0;i<n/2;i++){twiddle[2*i]=Math.cos(2*Math.PI*i/n);twiddle[2*i+1]=Math.sin(2*Math.PI*i/n)}
    device.queue.writeBuffer(roots,0,twiddle)
    const view=baseMipLevel=>texture.createView({dimension:'2d-array',baseMipLevel,mipLevelCount:1,arrayLayerCount:9})
    const images=Array.from({length:texture.mipLevelCount},(_,i)=>view(i))
    const bind=(pipeline,entries)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries})
    const slot=(binding,buffer)=>({binding,resource:{buffer}})
    const first=bind(east,[slot(0,modes),slot(1,roots),slot(2,rows),slot(3,clock)])
    const second=stock.map((s,i)=>bind(north,[slot(1,roots),slot(2,rows),slot(3,clock),slot(4,s),slot(5,stock[1-i]),{binding:6,resource:images[0]}]))
    const levels=images.slice(1).map((next,i)=>bind(mip,[{binding:0,resource:images[i]},{binding:1,resource:next}]))
    const state=Float32Array.of(0,0,1,1,...spectrum.flow,spectrum.stats.compression,0,...spectrum.lengths,0)
    const staging=new Float32Array(count*8)
    let epoch,index=0,last,version=0,wind=1,swell=1
    function update(t,windGain=1,swellGain=1,timestampWrites){
      if(disposed)throw Error('Ocean transform disposed')
      if(![t,windGain,swellGain].every(Number.isFinite)||windGain<0||swellGain<0)throw RangeError('Invalid sea time or energy')
      if(last===t&&wind===windGain&&swell===swellGain)return
      const dt=t-last
      if(epoch===undefined||Math.abs(t-epoch)>128){
        epoch=Math.floor(t/128)*128
        device.queue.writeBuffer(modes,0,spectrum.encode(epoch,staging))
      }
      wind=windGain;swell=swellGain
      state[0]=t-epoch;state[1]=dt>0&&dt<=.26?dt:0;state[2]=wind;state[3]=swell
      device.queue.writeBuffer(clock,0,state)
      const encoder=device.createCommandEncoder({label:'WateryJS ocean fields'})
      const pass=encoder.beginComputePass(timestampWrites?{timestampWrites}:{})
      pass.setPipeline(east);pass.setBindGroup(0,first);pass.dispatchWorkgroups(n,3)
      pass.setPipeline(north);pass.setBindGroup(0,second[index]);pass.dispatchWorkgroups(n,3)
      if(levels.length){
        pass.setPipeline(mip)
        for(let i=0;i<levels.length;i++){
          const side=Math.ceil((n>>(i+1))/8)
          pass.setBindGroup(0,levels[i]);pass.dispatchWorkgroups(side,side,9)
        }
      }
      pass.end()
      device.queue.submit([encoder.finish()])
      index=1-index;last=t;version++
    }
    return {update,dispose,bytes,get version(){return version},get time(){return last},step:.1}
  }catch(error){dispose();throw error}
}
