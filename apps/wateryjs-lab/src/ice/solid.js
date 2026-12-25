import {Color,CustomBlending,Data3DTexture,FrontSide,InstancedInterleavedBuffer,LinearFilter,OneFactor,OneMinusSrcAlphaFactor,MeshDepthMaterial,MeshDistanceMaterial,
  MeshStandardMaterial,RGBADepthPacking,RepeatWrapping,ShaderChunk,Vector3,Vector4} from 'three'
import {shaderPair,toGLSL} from '../offshore/dialect.js'
import {randomStream} from './fracture.js'
import {createRelief} from './relief.js'
import {runSliced,runThrough} from './slices.js'
import {seenSource,seenWGSL} from './view.js'

// Ice for arbitrary solid meshes. The body stays opaque: depth, shadows and
// the water pass see a plain surface. What looks translucent is a short walk
// along the refracted ray through one periodic volume of cracks, air and
// cloud, plus light that leaks in from the far side.

const N=64
const wrap=x=>x&(N-1)
// Smooth periodic value noise by cubic interpolation of a small lattice.
function* octave(out,cells,gain,rand){
  const n=cells,grid=Float32Array.from({length:n**3},()=>rand()-.5)
  const at=new Int32Array(N),next=new Int32Array(N),frac=new Float32Array(N)
  for(let i=0;i<N;i++){
    const u=i*n/N,k=Math.floor(u),f=u-k
    at[i]=k;next[i]=(k+1)%n;frac[i]=f*f*(3-2*f)
  }
  for(let z=0,o=0;z<N;z++){if(!(z&15))yield;for(let y=0;y<N;y++){
    const a=n*(at[y]+n*at[z]),b=n*(next[y]+n*at[z]),c=n*(at[y]+n*next[z]),d=n*(next[y]+n*next[z]),v=frac[y],w=frac[z]
    for(let x=0;x<N;x++,o++){
      const i=at[x],j=next[x],u=frac[x]
      const p=(grid[a+i]+(grid[a+j]-grid[a+i])*u)*(1-v)+(grid[b+i]+(grid[b+j]-grid[b+i])*u)*v
      const q=(grid[c+i]+(grid[c+j]-grid[c+i])*u)*(1-v)+(grid[d+i]+(grid[d+j]-grid[d+i])*u)*v
      out[o]+=gain*(p+(q-p)*w)
    }
  }}
}
/** Periodic ice volume. R cloud, G distance to the nearest fracture, B air, A fine grain. */
export const makeIceVolume=(seed=6138)=>runThrough(carve(seed))
function* carve(seed){
  const rand=randomStream(seed),count=N**3,out=new Uint8Array(count*4)
  const cloud=new Float32Array(count),grain=new Float32Array(count),dx=new Float32Array(count)
  for(const [c,g] of [[4,1],[8,.5],[16,.25],[32,.12]])yield* octave(cloud,c,g,rand)
  for(const [c,g] of [[8,.7],[16,1],[32,.8]])yield* octave(grain,c,g,rand)
  for(const [c,g] of [[5,1.5],[11,.8],[21,.3]])yield* octave(dx,c,g,rand)
  // Cell walls of jittered seeds: bent sheets that meet in edges, like real
  // fractures. The seeds lie flatter than deep, so most sheets lean.
  const n=4,size=N/n,seeds=[]
  for(let i=0;i<n**3;i++)seeds.push([(i%n+.1+.8*rand())*size,((i/n|0)%n+.1+.8*rand())*size,((i/(n*n)|0)+.1+.8*rand())*size])
  const air=new Float32Array(count)
  yield
  for(let i=0;i<420;i++){
    if(i%84===83)yield
    const cx=rand()*N,cy=rand()*N,cz=rand()*N,r=.7+1.5*rand()**4,e=Math.ceil(r+1)
    for(let z=-e;z<=e;z++)for(let y=-e;y<=e;y++)for(let x=-e;x<=e;x++){
      const px=Math.floor(cx)+x,py=Math.floor(cy)+y,pz=Math.floor(cz)+z
      const d=Math.hypot(px-cx,py-cy,pz-cz),k=wrap(px)+N*(wrap(py)+N*wrap(pz))
      air[k]=Math.max(air[k],Math.min(1,Math.max(0,r+.5-d)))
    }
  }
  const near=new Float64Array(81)
  for(let z=0,o=0;z<N;z++){yield;for(let y=0;y<N;y++)for(let x=0;x<N;x++,o++){
    if(!(x%size)){
      const a=x/size|0,b=y/size|0,c=z/size|0
      for(let i=0;i<27;i++){
        const p=a+i%3-1,q=b+(i/3|0)%3-1,r=c+(i/9|0)-1
        const s=seeds[(p+n)%n+n*((q+n)%n+n*((r+n)%n))]
        near[3*i]=s[0]+(p<0?-N:p>=n?N:0);near[3*i+1]=s[1]+(q<0?-N:q>=n?N:0);near[3*i+2]=s[2]+(r<0?-N:r>=n?N:0)
      }
    }
    const X=x+2.4*dx[o],Y=y+2.4*dx[(o+7919)%count],Z=z+2.4*dx[(o+104729)%count]
    let d1=1e9,d2=1e9,A=0,B=0
    for(let s=0;s<81;s+=3){
      const u=near[s]-X,v=near[s+1]-Y,w=near[s+2]-Z,d=u*u+v*v+w*w
      if(d<d1){d2=d1;B=A;d1=d;A=s}else if(d<d2){d2=d;B=s}
    }
    const wall=(d2-d1)/(2*Math.hypot(near[A]-near[B],near[A+1]-near[B+1],near[A+2]-near[B+2]))
    const k=4*o,byte=v=>Math.max(0,Math.min(255,Math.round(v)))
    out[k]=byte(127.5+190*cloud[o]);out[k+1]=byte(wall*42);out[k+2]=byte(255*air[o]);out[k+3]=byte(127.5+165*grain[o])
  }}
  return out
}
// All ice of one seed shares one megabyte.
const volumes=new Map()
async function volume(seed){
  let v=volumes.get(seed)
  if(!v)volumes.set(seed,v={map:null,users:0,job:runSliced(carve(seed)).then(data=>{
    const map=new Data3DTexture(data,N,N,N)
    map.wrapS=map.wrapT=map.wrapR=RepeatWrapping
    map.minFilter=map.magFilter=LinearFilter;map.generateMipmaps=false
    map.name='Ice · cracks, air and cloud';map.needsUpdate=true
    return v.map=map
  })})
  v.users++
  return v.job
}
function release(seed){
  const v=volumes.get(seed)
  if(v&&!--v.users){v.map.dispose();volumes.delete(seed)}
}

// WebGPU has no mip chain for volumes here, so detail fades to the mean of
// the field once a texel gets smaller than a pixel.
const read=`
fn iceRead(q:vec3f,lod:f32,TEX(field))->vec4f{
  return mix(SAMPLE(field,q,0.),vec4f(.5,.36,.03,.5),smoothstep(-.4,1.7,lod));
}`
const pair=entry=>{
  const s=shaderPair(entry.replace(/READ\(/g,'iceRead(').replace(/@/g,'TEXARG(field)'))
  return {wgsl:s.wgsl.replaceAll('texture_2d<f32>','texture_3d<f32>'),glsl:s.glsl.replaceAll('sampler2D','sampler3D')}
}
const flat=(helper,entry)=>({...shaderPair(entry,helper),helper:shaderPair(helper).wgsl})
// p in metres of the body, foot the pixel footprint there. body: thickness,
// crack, snow, wetness. amount: snow, frost, bubbles, default thickness.
// shape: pattern size, crack amount.
const shaders={
  mask:pair(`
fn iceMask(body:vec4f,up:f32,face:f32,p:vec3f,foot:f32,amount:vec4f,shape:vec4f,TEX(field))->vec4f{
  let q:vec3f=p/shape.x;
  let lod:f32=log2(max(.0001,64.*foot/shape.x));
  let a:vec4f=READ(q*1.7,lod+.77,@);
  let b:vec4f=READ(q*6.3,lod+2.65,@);
  let n:f32=.62*a.r+.38*b.a-.5;
  let given:f32=step(.00001,body.x);
  let settled:f32=amount.x*smoothstep(.3,.72,up+.5*n);
  let snow:f32=smoothstep(.36,.6,clamp(max(body.z*given,settled),0.,1.)*1.36-.2+.62*n);
  let wet:f32=clamp(body.w,0.,1.)*given*(1.-snow);
  let rime:f32=smoothstep(.0,.75,amount.y*(.72+.4*up)+1.15*n*step(.001,amount.y)-.12);
  let frost:f32=clamp(rime*min(1.,amount.y*2.5),0.,1.)*(1.-.9*wet);
  let thick:f32=mix(amount.w,body.x,given);
  return vec4f(snow,frost,wet,thick*(.45+.55*clamp(face,0.,1.)));
}`),
  // Wind-worked snow: long eroded ridges, ripples on them, hard crust in the
  // hollows and a few crystals that face the sun. Returns the slope along the
  // body axes x and z, the height from 0 to 1 and the share of a crystal.
  // crust: wind direction, strength.
  pack:pair(`
fn icePack(mask:vec4f,up:f32,p:vec3f,foot:f32,crust:vec4f,TEX(field))->vec4f{
  let on:f32=crust.z*mask.x*smoothstep(.35,.75,up);
  if(on<.004){return vec4f(0.,0.,.5,0.);}
  let w:vec2f=vec2f(dot(p.xz,crust.xy),dot(p.xz,vec2f(-crust.y,crust.x)));
  // A view along the surface stretches the footprint one way only.
  let lod:f32=log2(max(.0001,64.*.4*foot));
  let q:vec3f=vec3f(w.x*.085,w.y*.31,.37);
  let r:vec3f=vec3f(w.x*1.05,w.y*.36,.71);
  let e:f32=.035;
  let a:f32=READ(q,lod-1.69,@).r;
  let ax:f32=READ(q+vec3f(e,0.,0.),lod-1.69,@).r;
  let ay:f32=READ(q+vec3f(0.,e,0.),lod-1.69,@).r;
  let b:f32=READ(r,lod+.07,@).r;
  let bx:f32=READ(r+vec3f(e,0.,0.),lod+.07,@).r;
  let by:f32=READ(r+vec3f(0.,e,0.),lod+.07,@).r;
  // Ripples come in fields, between them the crust lies smooth.
  let calm:f32=smoothstep(.40,.62,READ(vec3f(w.x*.047,w.y*.061,.13),0.,@).a);
  // Scarps: the ridges are flat on top and break off at their edge.
  let h:f32=smoothstep(.38,.60,a);
  let g:vec2f=vec2f((smoothstep(.38,.60,ax)-h)*.085,(smoothstep(.38,.60,ay)-h)*.31)*(.085/e)
    +vec2f((bx-b)*1.05,(by-b)*.36)*(.062*calm*(1.1-.7*h)/e);
  let cell:vec2f=floor(p.xz*44.);
  let dice:vec2f=fract(sin(vec2f(dot(cell,vec2f(12.9898,78.233)),dot(cell,vec2f(39.346,11.135))))*vec2f(43758.5,24634.6));
  let spot:f32=step(.965,dice.x)*(1.-smoothstep(.2,.45,length(fract(p.xz*44.)-vec2f(.5))))*(1.-smoothstep(.006,.016,foot));
  let tilt:vec2f=(vec2f(dice.y,fract(dice.x*91.7))-vec2f(.5))*1.5*spot;
  let s:vec2f=(tilt-g)*on;
  return vec4f(s.x*crust.x-s.y*crust.y,s.x*crust.y+s.y*crust.x,mix(.5,clamp(.72*h+.5*b,0.,1.),on),spot*on);
}`),
  // Weathered, broken glacier ice. A tile of blocks and splinters is laid
  // over the body from three sides in two sizes. Returns the slope in body
  // axes and how open the place is, from 0 to 1. Tops hold snow instead.
  crag:flat(`
fn iceTile(uv:vec2f,foot:f32,TEX(relief))->vec3f{
  let big:vec4f=SAMPLE(relief,uv,log2(max(1.,512.*foot)));
  let small:vec4f=SAMPLE(relief,uv*3.7+vec2f(.31,.67),log2(max(1.,1894.*foot)));
  let near:f32=1.-smoothstep(.0012,.006,foot);
  return vec3f((big.xy-vec2f(.5))*4.2+(small.xy-vec2f(.5))*(2.4*near),clamp(big.w+(small.w-.72)*.6*near,0.,1.));
}`,`
fn iceCrag(mask:vec4f,n:vec3f,p:vec3f,foot:f32,clear:f32,crust:vec4f,TEX(relief))->vec4f{
  let on:f32=1.-.85*mask.x;
  var w:vec3f=abs(n);
  w=max(w*w*w-vec3f(.06),vec3f(0.));
  w=w/max(.0001,w.x+w.y+w.z);
  let q:vec3f=p/crust.w;
  let f:f32=foot/crust.w;
  var s:vec4f=vec4f(0.);
  if(w.z>.01){let a:vec3f=iceTile(q.xy,f,TEXARG(relief));s=s+w.z*vec4f(-a.x,-a.y,0.,a.z);}
  if(w.x>.01){let a:vec3f=iceTile(q.zy+vec2f(.37,.21),f,TEXARG(relief));s=s+w.x*vec4f(0.,-a.y,-a.x,a.z);}
  if(w.y>.01){let a:vec3f=iceTile(q.xz+vec2f(.71,.53),f,TEXARG(relief));s=s+w.y*vec4f(-a.x,0.,-a.y,a.z);}
  // Clear ice lies in smoother windows than the crust round it.
  let t:vec3f=s.xyz-n*dot(s.xyz,n);
  return vec4f(t*(on*(1.-.6*smoothstep(.6,1.6,clear))),mix(.72,s.w,on));
}`),
  // Old ice has a white, crumbled skin. Blue comes out of depth only: fresh
  // breaks and the bottom of cracks. body.x above a metre is clear old ice.
  cragBody:pair(`
fn iceCragBody(ice:vec3f,body:vec4f,mask:vec4f,crag:vec4f)->vec3f{
  let clear:f32=smoothstep(.4,1.45,body.x+.5*(crag.w-.7));
  let hollow:f32=1.-smoothstep(.12,.72,crag.w);
  let edge:f32=smoothstep(.78,1.,crag.w);
  var skin:vec3f=mix(vec3f(.70,.82,.90),vec3f(.90,.935,.955),smoothstep(.3,.85,crag.w));
  skin=mix(skin,vec3f(.26,.54,.74),.8*hollow);
  var old:vec3f=mix(vec3f(.30,.56,.74),vec3f(.56,.79,.89),smoothstep(.4,.95,crag.w));
  old=mix(old,max(ice,vec3f(.10,.40,.62)),.8);
  old=mix(old,vec3f(.08,.31,.54),.4*hollow);
  var col:vec3f=mix(skin,old,clear);
  col=mix(col,vec3f(.90,.95,.97),edge*(.5-.4*clear));
  return mix(col*(1.-.22*mask.z),ice,mask.x);
}`),
  inside:pair(`
fn iceInside(body:vec4f,mask:vec4f,p:vec3f,ray:vec3f,up:f32,foot:f32,amount:vec4f,shape:vec4f,TEX(field))->vec4f{
  let q:vec3f=p/shape.x;
  let lod:f32=log2(max(.0001,64.*foot/shape.x));
  let reach:f32=min(mask.w/shape.x,.46);
  let crack:f32=clamp(body.y,0.,1.)*step(.00001,body.x);
  let own:f32=min(1.4,shape.y+.9*crack);
  var walls:f32=0.;
  var air:f32=0.;
  var haze:f32=0.;
  var left:f32=1.;
  for(var i:i32=0;i<6;i=i+1){
    let h:f32=(f32(i)+.12)/5.2;
    let s:vec4f=READ((q+ray*(reach*h*h))*1.31,max(lod+.39,.5*h),@);
    let width:f32=.15+.13*h+.08*max(0.,lod);
    let patchy:f32=smoothstep(.56-.22*own,.74-.24*own,s.a*.45+s.r*.55);
    // A crisp line where the sheet is cut, and its pale face behind it.
    walls=walls+left*patchy*((1.-smoothstep(.06,width,s.g))+.22*(1.-smoothstep(.05,.62,s.g)));
    air=air+left*smoothstep(.28,.8,s.b);
    haze=haze+left*(.5+.62*(s.r-.5)+.25*(s.a-.5))*.265;
    left=left*.74;
  }
  let skin:vec4f=READ(q*3.1+vec3f(.37),lod+1.63,@);
  let fine:f32=(1.-smoothstep(.05,.17,skin.g))*smoothstep(.6-.3*crack,.8-.3*crack,skin.r);
  // Light enters from above: a ray bent upward ends bright, one bent down
  // ends in the dark of the body. Each facet bends it differently.
  let deep:f32=1.-exp(-9.*mask.w);
  let lens:f32=mix(1.02,haze*1.1+smoothstep(-.95,.75,up+1.3*(haze-.5)),.25+.75*deep);
  return vec4f(clamp(own*(.62*walls+.8*fine),0.,1.),clamp(air*amount.z*.5,0.,1.),lens,skin.a);
}`),
  bend:pair(`
fn iceBend(mask:vec4f,p:vec3f,foot:f32,shape:vec4f,ribs:vec4f,TEX(field))->vec3f{
  let q:vec3f=p/shape.x;
  let lod:f32=log2(max(.0001,64.*foot/shape.x));
  let a:vec4f=READ(q*2.3+vec3f(.17,.61,.43),lod+1.2,@);
  let b:vec4f=READ(q*9.1,lod+3.2,@);
  let c:vec4f=READ(q*9.1+vec3f(.41,.23,.77),lod+3.2,@);
  let broad:vec3f=vec3f(a.r,a.a,1.-a.r*.5-a.a*.5)-vec3f(.5);
  let fine:vec3f=vec3f(b.a,c.a,b.r)-vec3f(.5);
  let rough:f32=max(mask.x,.7*mask.y);
  // Growth rings of dripping water, about a centimetre apart.
  let w:f32=6.2832/ribs.y;
  let ring:f32=sin(p.y*w+7.*(a.r-.5)+2.*sin(p.y*w*.31))*ribs.x*smoothstep(.35,.7,.6*a.a+.4*b.r)*(1.-smoothstep(.12,.42,foot/ribs.y));
  return (broad*(.3-.12*mask.x)+fine*(.09+.32*rough))*(1.-.6*mask.z)+vec3f(0.,.34*ring*(1.-mask.x),0.);
}`),
  body:pair(`
fn iceBody(body:vec4f,mask:vec4f,inner:vec4f,pack:vec4f,absorb:vec3f,ribs:vec4f,face:f32)->vec3f{
  let path:f32=mask.w*(1.7-.75*inner.z);
  let clear:vec3f=vec3f(.8,.93,.985)*exp(-absorb*(path+.045))+vec3f(.004,.07,.15)*(1.-exp(-absorb.g*path));
  let pale:vec3f=mix(vec3f(.88,.955,1.),exp(-absorb*.06),.5);
  let white:f32=clamp(body.y,0.,1.)*step(.00001,body.x);
  let core:f32=clamp(face,0.,1.);
  // Clear, thin ice mostly shows what lies behind it: dark in the middle,
  // with light gathered along the outline.
  let see:f32=ribs.z*(1.-.7*white)*exp(-1.5*path);
  var col:vec3f=clear*(.3+.72*inner.z)*(1.-see*(.3+.6*core*core));
  col=mix(col,pale,clamp(inner.x*.82+inner.y*.5,0.,.94));
  col=mix(col,vec3f(.83,.925,.97),white*(.3+.55*inner.w)*mix(1.,.3+.7*core,ribs.z));
  col=mix(col,vec3f(.76,.885,.96),mask.y*(.4+.36*inner.w));
  col=col*(1.-.16*mask.z);
  // Hollows hold blue light, the ridges are fresh and white.
  let snow:vec3f=vec3f(.885,.925,.965)*(.93+.12*inner.w)*mix(vec3f(.70,.84,.97),vec3f(1.3,1.16,1.03),pack.z);
  return mix(col,snow,mask.x);
}`),
  glow:pair(`
fn iceGlow(mask:vec4f,inner:vec4f,absorb:vec3f,ribs:vec4f,face:f32)->vec3f{
  // A clear rod is a lens: the light behind it gathers near the outline.
  let core:f32=clamp(face,0.,1.);
  let lens:f32=mix(1.,.16+.95*pow(1.-core,1.5)+.5*inner.x,ribs.z);
  let open:f32=(1.-.86*mask.x)*(1.-.35*mask.y);
  return exp(-absorb*(mask.w*.8+.02))*(open*lens*(.4+.6*inner.z)*(1.-.3*inner.x)*(.35+.65*exp(-mask.w*1.6)));
}`),
  rough:pair(`
fn iceRough(mask:vec4f,inner:vec4f,pack:vec4f,foot:f32)->f32{
  let bare:f32=.1+.12*inner.w+.36*mask.y+.18*inner.x+min(.12,foot*2.);
  let snow:f32=mix(.94-.5*max(0.,.5-pack.z),.22,pack.w);
  return clamp(mix(mix(bare,.05,mask.z),snow,mask.x),.04,1.);
}`),
  // A film on stone. body.x is the level above its edge, interpolated over
  // the triangle, so the contour is cut per pixel. Returns cover, the share
  // that has pooled, thickness and blend weight. coat: thickness, slope, snow.
  coat:pair(`
fn iceCoat(body:vec4f,p:vec3f,foot:f32,coat:vec4f,shape:vec4f,TEX(field))->vec4f{
  let q:vec3f=p/shape.x;
  let lod:f32=log2(max(.0001,64.*foot/shape.x));
  let a:vec4f=READ(q*1.9,lod+.93,@);
  let b:vec4f=READ(q*5.3,lod+2.4,@);
  let e:f32=body.x-.07+.16*(.62*a.r+.38*b.r-.5)*(1.-.45*coat.z);
  let k:f32=clamp(e*coat.y,0.,1.);
  let thick:f32=coat.x*mix(.05*min(1.,6.*k)+.95*k*k,1.,coat.z);
  let cover:f32=mix(smoothstep(0.,.3,k),smoothstep(0.,.1+min(.3,foot*coat.y),k),coat.z);
  let pool:f32=mix(smoothstep(.15,1.,k)*(1.-exp(-60.*thick)),1.,coat.z);
  return vec4f(cover,pool,max(.0002,thick),cover*mix(.4+.52*pool,1.,coat.z));
}`),
  // Light through the body: a soft wrap past the terminator and a lobe
  // around the source seen through the ice.
  leak:pair(`
fn iceLeak(n:vec3f,v:vec3f,l:vec3f)->f32{
  let wrap:f32=clamp(.42-.58*dot(n,l),0.,1.);
  let through:f32=clamp(-dot(v,normalize(l+n*.28)),0.,1.);
  return .34*wrap*wrap+.18*wrap+.95*pow(through,5.);
}`),
  // Without an environment map the ambient light stands in for the sky, so a
  // glancing view still gives ice its bright, cold rim.
  sheen:pair(`
fn iceSheen(n:vec3f,v:vec3f,up:vec3f,rough:f32)->f32{
  let r:vec3f=reflect(-v,n);
  let f:f32=.035+.965*pow(1.-clamp(dot(n,v),0.,1.),5.);
  return f*(1.-.85*rough)*(.5+.9*smoothstep(-.25,.35,dot(r,up)));
}`)
}
const order=Object.keys(shaders),base=order.filter(k=>!k.startsWith('crag')),read3=pair(read),needs={mask:1,pack:1,inside:1,bend:1,coat:1}
const finite=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi

/**
 * Solid ice for any mesh. Optional vertex attribute `ice`: thickness in
 * metres (above zero), crack whiteness, snow, wetness. `deform` displaces
 * vertices in the same small WGSL subset for both backends, see src/ice/icicles.js.
 * `wind` [x, z] works the snow into ridges and crust along that direction of
 * the body. Its length, at most 1, is the strength. `crag` makes the body old,
 * broken glacier ice with a white skin: the width in metres of one tile of blocks.
 * `within` takes a view from createIceView(): objects inside the ice show through.
 */
export async function createIceMaterial({renderer,seed=6138,tint=[.1,.5,.8],snow=0,frost=.15,bubbles=.5,cracks=.5,
  thickness=.35,depth=.35,scale=1,sky=1,leak=.5,ribs=0,ribSpacing=.01,clarity=0,stretch=1,wind=null,crag=0,within=null,side=FrontSide,deform=null,film=null}={}){
  if(!Number.isFinite(seed))throw RangeError('Invalid ice seed')
  if(![snow,frost,bubbles,cracks].every(v=>finite(v,0,1)))throw RangeError('Ice amounts run from 0 to 1')
  if(![thickness,depth,scale].every(v=>finite(v,1e-4,1e4))||!finite(sky,0,10)||!finite(leak,0,1)||!finite(ribs,0,1)||!finite(clarity,0,1)||!finite(ribSpacing,1e-4,1e3)||!finite(stretch,.05,20)||!finite(crag,0,1e4))throw RangeError('Invalid ice measure')
  if(wind&&!(wind.length===2&&wind.every(v=>finite(v,-1,1))))throw RangeError('Expected a wind over the snow')
  if(within&&!within.uniforms?.seenWay)throw TypeError('Expected a view from createIceView()')
  const blow=Math.min(1,Math.hypot(...wind??[0,0]))
  const color=tint?.isColor||typeof tint==='string'||typeof tint==='number'?new Color(tint).toArray():tint
  if(!Array.isArray(color)||color.length!==3||!color.every(v=>finite(v,0,1)))throw RangeError('Expected an ice tint')
  const gpu=!!renderer?.isWebGPURenderer,field=await volume(seed),relief=crag?await createRelief(seed):null
  // tint is what remains of white light after `depth` metres.
  const u={
    amount:{value:new Vector4(snow,frost,bubbles,thickness)},
    shape:{value:new Vector4(scale,cracks,sky,leak)},
    ribs:{value:new Vector4(ribs,ribSpacing,clarity,0)},
    crust:{value:blow?new Vector4(wind[0]/Math.hypot(...wind),wind[1]/Math.hypot(...wind),blow,crag):new Vector4(1,0,0,crag)},
    absorb:{value:new Vector3(...color.map(v=>-Math.log(Math.max(.002,v))/depth))},
    field:{value:field},...(relief?{relief:{value:relief}}:null),...(film?{coat:{value:film}}:null),...within?.uniforms,...deform?.uniforms
  }
  const material=gpu?await nodes(u,deform,film,stretch,within):classic(u,deform,film,stretch)
  material.name='Solid ice';material.side=side
  if(film){
    // Premultiplied: a thin film darkens the stone and only adds its gloss.
    Object.assign(material,{transparent:true,depthWrite:false,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor,
      fog:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  }
  material.userData.uniforms=u
  let live=true
  material.addEventListener('dispose',()=>{
    if(!live)return
    live=false;release(seed);relief?.dispose()
    material.userData.depth?.dispose();material.userData.distance?.dispose()
  })
  return material
}
/** Displaced ice needs the same displacement in the shadow pass. No-op on WebGPU. */
export function dressIce(mesh,material=mesh.material){
  mesh.material=material
  if(material.userData.depth){
    mesh.customDepthMaterial=material.userData.depth
    mesh.customDistanceMaterial=material.userData.distance
  }
  return mesh
}

// deform: {code, attributes:{name:type}, uniforms:{name:{value}}, types:{name:type}}.
// code holds icePlace(p,n,..attributes,..uniforms) -> position, iceFacing(..)
// -> normal and iceMatter(..) -> the `ice` vector.
const deformArgs=d=>[...Object.keys(d.attributes??{}),...Object.keys(d.uniforms??{})]
export function deformSource(d){
  const list=[...Object.entries(d.attributes??{}),...Object.entries(d.types??{})].map(([k,t])=>','+k+':'+t).join('')
  return d.code.replaceAll('$ARGS','p:vec3f,n:vec3f'+list).replaceAll('$PASS','p,n'+deformArgs(d).map(k=>','+k).join(''))
}
function classic(u,deform,film,stretch){
  const size={f32:'float',vec2f:'vec2',vec3f:'vec3',vec4f:'vec4'}
  let head='',args=''
  if(deform){
    for(const [k,t] of Object.entries(deform.attributes??{}))head+=`attribute ${size[t]} ${k};\n`
    for(const [k,t] of Object.entries(deform.types??{}))head+=`uniform ${size[t]} ${k};\n`
    head+=shaderPair(deformSource(deform)).glsl+'\n'
    args='(position,normal'+deformArgs(deform).map(k=>','+k).join('')+')'
  }
  const place=deform?`vec3 transformed=icePlace${args};`:'#include <begin_vertex>'
  const link='varying vec3 iceP;varying vec3 iceX;varying vec3 iceY;varying vec4 iceD;\n'
  const material=new MeshStandardMaterial({color:0xffffff,roughness:.2,metalness:0})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u)
    shader.vertexShader=link+(deform?'':'attribute vec4 ice;\n')+head+shader.vertexShader
      .replace('#include <beginnormal_vertex>',deform?`vec3 objectNormal=iceFacing${args};`:'#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>',place)
      .replace('#include <project_vertex>',`#include <project_vertex>
  mat3 iceLocal=mat3(1.);
  #ifdef USE_INSTANCING
  iceLocal=mat3(instanceMatrix);
  #endif
  #ifdef USE_BATCHING
  iceLocal=mat3(batchingMatrix);
  #endif
  iceLocal=mat3(modelViewMatrix)*iceLocal;
  vec3 iceSize=vec3(length(iceLocal[0]),length(iceLocal[1]),length(iceLocal[2]));
  iceX=iceLocal[0]/iceSize.x;iceY=iceLocal[1]/iceSize.y;
  iceP=transformed*iceSize;`+(stretch===1?'':`iceP.y*=${(1/stretch).toFixed(5)};`)+`
  #ifdef USE_INSTANCING
  iceP+=fract(float(gl_InstanceID)*vec3(.618,.755,.57))*7.;
  #endif
  `+(deform?`iceD=iceMatter${args};`:'iceD=ice==vec4(0.,0.,0.,1.)?vec4(0.):ice;'))
    shader.fragmentShader=link+(film?'uniform vec4 coat;':'')+'uniform vec4 amount,shape,ribs,crust;uniform vec3 absorb;uniform highp sampler3D field;\n'+(u.relief?'uniform sampler2D relief;\n':'')+(u.seenWay?'uniform vec4 seenLens,seenRange,seenWay;uniform sampler2D seenColor;uniform highp sampler2D seenDepth;\n':'')+shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+[read3.glsl,...(u.relief?order:base).map(k=>shaders[k].glsl)].join('\n')+(u.seenWay?toGLSL(seenSource):'')+`
vec3 iceThrough,iceOpen;
void iceDirect(const in IncidentLight light,const in vec3 at,const in vec3 n,const in vec3 v,const in vec3 c,const in PhysicalMaterial m,inout ReflectedLight sum){
  RE_Direct_Physical(light,at,n,v,c,m,sum);
  sum.directDiffuse+=mix(light.color,iceOpen,shape.w)*iceThrough*iceLeak(n,v,light.direction)*RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct iceDirect
`)
      .replace('#include <normal_fragment_maps>',(u.seenWay?'\n  if(seenWay.y<-.5)discard;':'')+`
  vec3 iceXn=normalize(iceX),iceYn=normalize(iceY),iceZn=cross(iceXn,iceYn);
  vec3 iceV=normalize(vViewPosition),iceUp=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;
  float iceFoot=max(length(dFdx(iceP)),length(dFdy(iceP)));
  `+(film?'vec4 iceC=iceCoat(iceD,iceP,iceFoot,coat,shape,field);vec4 iceS=vec4(iceC.z,iceD.yzw);':'vec4 iceS=iceD;')+`
  vec4 iceM=iceMask(iceS,dot(normal,iceUp),dot(normal,iceV),iceP,iceFoot,amount,shape,field);
  vec3 iceB=iceBend(iceM,iceP,iceFoot,shape,ribs,field);
  vec4 iceW=icePack(iceM,dot(normal,iceUp),iceP,iceFoot,crust,field);iceB.xz+=iceW.xy;
  `+(u.relief?'vec4 iceL=iceCrag(iceM,vec3(dot(normal,iceXn),dot(normal,iceYn),dot(normal,iceZn)),iceP,iceFoot,iceS.x,crust,relief);iceB=iceB*.35+iceL.xyz;':'')+`
  vec3 iceN=normalize(normal+iceXn*iceB.x+iceYn*iceB.y+iceZn*iceB.z);
  vec3 iceR=refract(-iceV,normalize(mix(normal,iceN,.45)),.763);
  vec4 iceI=iceInside(iceS,iceM,iceP,vec3(dot(iceR,iceXn),dot(iceR,iceYn),dot(iceR,iceZn)),dot(iceR,iceUp),iceFoot,amount,shape,field);
  normal=iceN;
  vec3 iceCol=iceBody(iceS,iceM,iceI,iceW,absorb,ribs,dot(normal,iceV));
  roughnessFactor=iceRough(iceM,iceI,iceW,iceFoot);
  iceThrough=iceGlow(iceM,iceI,absorb,ribs,dot(normal,iceV));
  `+(u.relief?'iceCol=iceCragBody(iceCol,iceS,iceM,iceL);roughnessFactor=max(roughnessFactor,mix(.82,.42,smoothstep(.6,1.9,iceS.x)));iceThrough*=mix(.35,1.9,iceS.y);':'')+`
  diffuseColor.rgb*=iceCol;`+(film?'\n  diffuseColor.rgb*=iceC.y;iceThrough*=iceC.y;diffuseColor.a=iceC.w;':''))
      .replace('#include <opaque_fragment>','#include <opaque_fragment>'+(film?'\n  gl_FragColor.rgb*=iceC.x;':''))
      .replace('#include <lights_fragment_begin>',ShaderChunk.lights_fragment_begin
        .replace(/(get(Point|Spot|Directional)LightInfo\([^;]*;)/g,'$1\n\t\ticeOpen = directLight.color;')
        // Only a sun reaches through its own shadow. Lamps keep theirs.
        .replace(/(get(?:Point|Spot)LightInfo[\s\S]*?)(RE_Direct\()/g,'$1iceOpen = directLight.color;\n\t\t$2'))
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  #ifndef USE_ENVMAP
  reflectedLight.indirectSpecular+=irradiance*RECIPROCAL_PI*shape.z*iceSheen(normal,iceV,iceUp,roughnessFactor);
  #endif`+(u.seenWay?`
  vec4 iceE=iceSeen(-vViewPosition,iceR,iceM,iceI,absorb,seenLens,seenRange,seenWay,seenColor,seenDepth);
  reflectedLight.directDiffuse*=1.-iceE.a;
  reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*(1.-iceE.a)+iceE.rgb;`:''))
  }
  const key='wateryjs-ice'+(film?'-film':'')+(u.relief?'-crag':'')+(u.seenWay?'-within':'')+(stretch===1?'':'-'+stretch)+(deform?deformSource(deform):'')
  material.customProgramCacheKey=()=>key
  if(deform){
    const shade=m=>{
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,u)
        shader.vertexShader=head+shader.vertexShader.replace('#include <begin_vertex>',place)
      }
      m.customProgramCacheKey=()=>key
      return m
    }
    material.userData.depth=shade(new MeshDepthMaterial({depthPacking:RGBADepthPacking}))
    material.userData.distance=shade(new MeshDistanceMaterial())
  }
  return material
}

// Beyond the uniform limit the matrices come as a vertex buffer. The nodes are
// shared: a shader has room for 16 vertex inputs.
const rows=new WeakMap()
function matrixRows(matrix,input,mat3){
  let axes=rows.get(matrix)
  if(!axes){
    const row=new InstancedInterleavedBuffer(matrix.array,16,1)
    Object.defineProperty(row,'version',{get:()=>matrix.version})
    rows.set(matrix,axes=[0,4,8].map(i=>input(row,'vec4',16,i)))
  }
  return mat3(...axes.map(a=>a.xyz))
}
async function nodes(u,deform,film,stretch,within){
  const t=await import('three/tsl'),{MeshStandardNodeMaterial,PhysicalLightingModel}=await import('three/webgpu')
  const {Discard,Fn,attribute,buffer,drawIndex,instancedBufferAttribute,int,ivec2,textureLoad,textureSize,cameraViewMatrix,dFdx,dFdy,fract,float,instanceIndex,mat3,mix,modelViewMatrix,normalLocal,normalView,normalViewGeometry,
    positionGeometry,positionLocal,positionView,positionViewDirection,normalGeometry,output,refract,roughness,sampler,smoothstep,texture,texture3D,transformNormalToView,uniform,varying,vec3,vec4,wgslFn}=t
  const helper=wgslFn(read3.wgsl)
  const call=Object.fromEntries((u.relief?order:base).map(k=>[k,wgslFn(shaders[k].wgsl,needs[k]?[helper]:[])]))
  const [amount,shape,ribs,crust,absorb]=['amount','shape','ribs','crust','absorb'].map(k=>uniform(u[k].value))
  const map=texture3D(u.field.value),tex=[map,sampler(map)]
  let place=null,facing=null,matter=null
  if(deform){
    const inputs=[positionGeometry,normalGeometry,...Object.entries(deform.attributes??{}).map(([k,type])=>attribute(k,type.replace('f32','float').replace(/f$/,''))),
      ...Object.keys(deform.uniforms??{}).map(k=>{
        const entry=u[k],n=uniform(entry.value)
        return typeof entry.value==='number'?n.onObjectUpdate(()=>entry.value):n
      })]
    // Three entries share the helpers, so those are includes and appear once.
    const parts=deformSource(deform).split(/(?=\bfn\s)/).filter(s=>/^fn\s/.test(s)),named=s=>s.match(/^fn\s+(\w+)/)[1]
    const own=parts.filter(s=>!['icePlace','iceFacing','iceMatter'].includes(named(s))).map(s=>wgslFn(shaderPair(s).wgsl))
    const entry=name=>wgslFn(shaderPair(parts.find(s=>named(s)===name)).wgsl,own)(...inputs)
    place=entry('icePlace');facing=entry('iceFacing');matter=entry('iceMatter')
  }
  // Body axes in view space, as the WebGL 2 side reads them from the matrix of
  // an instance or of a batched piece. Every one carries its own pattern.
  const frame=Fn(builder=>{
    const {object}=builder,m=mat3(modelViewMatrix)
    if(object.isBatchedMesh){
      const at=(map,i)=>{const w=int(textureSize(textureLoad(map),0).x);return textureLoad(map,ivec2(i.mod(w),i.div(w)))}
      const id=int(at(object._indirectTexture,int(builder.getDrawIndex()===null?instanceIndex:drawIndex)).x).mul(4)
      return m.mul(mat3(...[0,1,2].map(i=>at(object._matricesTexture,id.add(i)).xyz)))
    }
    if(object.isInstancedMesh){
      const {instanceMatrix}=object
      if(instanceMatrix.count*64<=builder.getUniformBufferLimit())
        return m.mul(mat3(buffer(instanceMatrix.array,'mat4',instanceMatrix.count).element(instanceIndex)))
      return m.mul(matrixRows(instanceMatrix,instancedBufferAttribute,mat3))
    }
    return m
  })
  const axis=i=>frame().element(i)
  const X=varying(axis(0).normalize(),'iceX').normalize(),Y=varying(axis(1).normalize(),'iceY').normalize(),Z=X.cross(Y)
  const P=varying(Fn(({object})=>{
    const own=object.isBatchedMesh||object.isInstancedMesh
    const p=(deform?place:own?positionGeometry:positionLocal).mul(vec3(axis(0).length(),axis(1).length().div(stretch),axis(2).length()))
    return object.isInstancedMesh?p.add(fract(float(instanceIndex).mul(vec3(.618,.755,.57))).mul(7)):p
  })(),'iceP')
  const given=deform?varying(matter,'iceD'):Fn(({geometry})=>geometry.hasAttribute('ice')?attribute('ice','vec4'):vec4(0))()
  const up=cameraViewMatrix.mul(vec4(0,1,0,0)).xyz,V=positionViewDirection
  const N0=deform?varying(transformNormalToView(facing),'iceN').normalize():normalViewGeometry
  const foot=dFdx(P).length().max(dFdy(P).length())
  const coat=film?call.coat(given,P,foot,uniform(u.coat.value),shape,...tex):null
  const D=coat?vec4(coat.z,given.yzw):given
  const mask=call.mask(D,N0.dot(up),N0.dot(V),P,foot,amount,shape,...tex)
  const pack=call.pack(mask,N0.dot(up),P,foot,crust,...tex)
  const tile=u.relief&&texture(u.relief.value),crag=tile?call.crag(mask,vec3(N0.dot(X),N0.dot(Y),N0.dot(Z)),P,foot,D.x,crust,tile,sampler(tile)):null
  const fine=call.bend(mask,P,foot,shape,ribs,...tex).add(vec3(pack.x,0,pack.y)),bend=crag?fine.mul(.35).add(crag.xyz):fine
  const normal=N0.add(X.mul(bend.x),Y.mul(bend.y),Z.mul(bend.z)).normalize()
  const R=refract(V.negate(),mix(N0,normal,.45).normalize(),.763)
  const inner=call.inside(D,mask,P,vec3(R.dot(X),R.dot(Y),R.dot(Z)),R.dot(up),foot,amount,shape,...tex)
  const pooled=coat?coat.y:float(1),glow=call.glow(mask,inner,absorb,ribs,normal.dot(V)).mul(pooled).mul(crag?mix(.35,1.9,D.y):1)
  let seen=null
  if(within){
    const color=texture(u.seenColor.value),deep=texture(u.seenDepth.value),[gap,aim,main]=seenWGSL
    within.link(color,deep)
    seen=wgslFn(main,[wgslFn(gap),wgslFn(aim)])(positionView,R,mask,inner,absorb,...['seenLens','seenRange','seenWay'].map(k=>uniform(u[k].value)),color,sampler(color),deep)
  }
  class IceLight extends PhysicalLightingModel{
    direct(input,builder){
      super.direct(input,builder)
      const {lightNode,lightDirection,lightColor,reflectedLight}=input
      const open=lightNode?.light?.isDirectionalLight&&lightNode.baseColorNode||lightColor
      reflectedLight.directDiffuse.addAssign(mix(lightColor,open,shape.w).mul(glow,call.leak(normalView,V,lightDirection),1/Math.PI))
    }
    indirect(builder){
      super.indirect(builder)
      if(seen){
        const {directDiffuse,indirectDiffuse}=builder.context.reflectedLight,kept=seen.toVar()
        directDiffuse.mulAssign(kept.a.oneMinus())
        indirectDiffuse.assign(indirectDiffuse.mul(kept.a.oneMinus()).add(kept.rgb))
      }
      if(builder.environmentNode||builder.material.envNode||builder.material.envMap)return
      const {irradiance,reflectedLight}=builder.context
      reflectedLight.indirectSpecular.addAssign(irradiance.mul(shape.z,call.sheen(normalView,V,up,roughness),1/Math.PI))
    }
  }
  class IceNodeMaterial extends MeshStandardNodeMaterial{
    static get type(){return 'IceNodeMaterial'}
    setupLightingModel(){return new IceLight()}
  }
  const material=new IceNodeMaterial()
  if(deform)material.positionNode=place
  material.normalNode=within?Fn(()=>{Discard(uniform(u.seenWay.value).y.lessThan(-.5));return normal})():normal
  const body=call.body(D,mask,inner,pack,absorb,ribs,normal.dot(V)),rough=call.rough(mask,inner,pack,foot)
  material.colorNode=(crag?call.cragBody(body,D,mask,crag):body).mul(pooled)
  if(coat){material.opacityNode=coat.w;material.outputNode=vec4(output.rgb.mul(coat.x),output.a)}
  material.roughnessNode=crag?rough.max(mix(.82,.42,smoothstep(.6,1.9,D.x))):rough
  material.metalnessNode=float(0)
  return material
}
