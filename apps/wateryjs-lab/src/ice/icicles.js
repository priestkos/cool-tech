import {Box3,BufferAttribute,BufferGeometry,InstancedBufferAttribute,InstancedBufferGeometry,Mesh,Sphere,Vector3,Vector4} from 'three'
import {createIceMaterial,dressIce} from './solid.js'
import {randomStream} from './fracture.js'

// One draw call: a unit spike and its drop, shaped per instance in the vertex
// stage. Every length is a function of `freeze` and every drop of `seconds`.
// root: position and a random phase. form: length, root radius and the range
// of freeze over which it grows. lean: lip direction, reach to the
// neighbours, share of drip water. cut: blunt end (broken above zero, rounded
// below), half width of a blade in metres, blade and cloud 0..1. state: freeze, seconds, fall, drop size.
const spike=`
fn icicleGrowth(form:vec4f,state:vec4f)->f32{
  return clamp((state.x-form.z)/max(.02,form.w-form.z),0.,1.);
}
fn icicleLength(form:vec4f,g:f32)->f32{
  return form.x*(1.-pow(1.-clamp(g/.8,0.,1.),1.7));
}
fn iciclePoint(a:f32,t:f32,root:vec4f,form:vec4f,lean:vec4f,cut:vec4f,state:vec4f)->vec3f{
  let g:f32=icicleGrowth(form,state);
  let l:f32=icicleLength(form,g);
  // Length comes first. The thin spike then thickens from the root.
  let r:f32=form.y*(.13*min(1.,g*9.)+.87*pow(smoothstep(.1,1.,g),.8));
  let d:f32=t*l;
  let s:f32=root.w*6.2832;
  let lobes:f32=1.+.13*cos(2.*a+s)+.08*cos(3.*a-1.7*s+4.*t)+(.075*sin(d*88.+3.*s+.6*cos(a))+.05*sin(d*171.-s+cos(a+s)))*(1.-.6*t)*(1.-.7*cut.z)*(1.-.9*max(0.,-cut.x));
  // A broken spike stops while it is still thick. A blade keeps its width
  // down to a scalloped edge and only closes in depth.
  let keep:f32=1.-t*(1.-.62*max(abs(cut.x),cut.z));
  // How much of the length the end needs to close: a break is abrupt.
  let close:f32=mix(clamp(mix(1.6,.5,step(0.,cut.x))*r/max(.001,l),.03,.6),.1,cut.z);
  let shut:f32=sqrt(max(0.,1.-pow(clamp((t-1.+close)/close,0.,1.),2.)));
  let taper:f32=mix(.7*pow(max(0.,1.-t),.7)+.3*(1.-t)*(1.-t),(.7*pow(keep,.7)+.3*keep*keep)*shut,step(.001,max(abs(cut.x),cut.z)));
  let body:f32=r*lobes*taper;
  let broad:f32=cut.y*smoothstep(0.,.5,g)*(1.-.4*t*t)*(1.+.12*sin(d*31.+s));
  // The foot widens along the lip. Late in the growth it runs down between
  // neighbours and closes the gaps into a curtain.
  let run:f32=.008+.3*r+.24*form.x*lean.w*lean.w*smoothstep(.3,1.,g);
  let foot:f32=exp(-d/run)*smoothstep(0.,.3,g);
  // The last bit flares into the stone instead of ending in a cut.
  let flare:f32=(.004+.8*r)*exp(-d/(.006+.45*r))*smoothstep(0.,.3,g);
  let wide:f32=cos(a)*(body+broad+flare+foot*lean.z);
  let deep:f32=sin(a)*(body*(1.-.4*cut.z)*(1.+.3*cut.z*cos(5.*cos(a)+s))+flare+foot*(.006+.75*r));
  let end:f32=d*cut.z*t*(.1+.34*pow(sin(2.7*cos(a)+s),2.))+max(0.,cut.x)*r*cos(a+s)*smoothstep(1.-3.*close,1.-close,t)*shut;
  let bend:vec2f=l*(1.-.7*cut.z)*vec2f(.035*t*sin(3.4*t+s)+.06*t*t*cos(2.3*s),.028*t*cos(2.7*t+4.*s)+.04*t*t*sin(5.1*s));
  let along:vec2f=lean.xy*(wide+bend.x)+vec2f(-lean.y,lean.x)*(deep+bend.y);
  return root.xyz+vec3f(along.x,(.05+.6*r)*pow(max(0.,1.-3.*t),2.)*min(1.,g*9.)-d+end,along.y);
}
fn icicleDrop(q:vec3f,root:vec4f,form:vec4f,lean:vec4f,cut:vec4f,state:vec4f)->vec3f{
  let g:f32=icicleGrowth(form,state);
  let period:f32=1.3+2.6*fract(root.w*7.31);
  let u:f32=fract(state.y/period+fract(root.w*13.7));
  let swell:f32=smoothstep(0.,.66,u);
  let free:f32=max(0.,u-.68)*period;
  let fall:f32=4.905*free*free;
  let size:f32=state.w*pow(swell,.4)*smoothstep(.01,.08,g)*(1.-smoothstep(.86,.97,g))*step(fall,state.z);
  // It hangs as a stretched bead, snaps free and rounds off.
  let bead:f32=1.+.55*smoothstep(.45,.68,u)*exp(-free*16.);
  let tip:vec3f=iciclePoint(1.5708,1.,root,form,lean,cut,state);
  return tip+vec3f(q.x,q.y*bead-.55*bead,q.z)*size-vec3f(0.,fall,0.);
}
fn icePlace($ARGS)->vec3f{
  if(p.y>1.5){return icicleDrop(p-vec3f(0.,3.,0.),icRoot,icForm,icLean,icCut,icState);}
  return iciclePoint(atan2(p.z,p.x),p.y,icRoot,icForm,icLean,icCut,icState);
}
fn iceFacing($ARGS)->vec3f{
  if(p.y>1.5){return n;}
  let a:f32=atan2(p.z,p.x);
  let t:f32=min(p.y,.985);
  let du:vec3f=iciclePoint(a+.12,t,icRoot,icForm,icLean,icCut,icState)-iciclePoint(a-.12,t,icRoot,icForm,icLean,icCut,icState);
  let dv:vec3f=iciclePoint(a,t+.008,icRoot,icForm,icLean,icCut,icState)-iciclePoint(a,max(0.,t-.008),icRoot,icForm,icLean,icCut,icState);
  let c:vec3f=cross(du,dv);
  let size:f32=length(c);
  if(size<1e-12){return vec3f(p.x,0.,p.z);}
  return normalize(mix(c/size,vec3f(0.,-1.,0.),smoothstep(.97,1.,p.y)));
}
fn iceMatter($ARGS)->vec4f{
  let g:f32=icicleGrowth(icForm,icState);
  let wet:f32=smoothstep(0.,.05,g)*(1.-smoothstep(.8,1.,g));
  if(p.y>1.5){return vec4f(.015,.08,0.,1.);}
  let t:f32=p.y;
  // Air freezes into the core near the root. The tip stays clear.
  return vec4f(.012+5.*icForm.y*(1.-t)*(.25+.75*g),(.46*pow(1.-t,1.8)+.03+.5*icCut.w*(1.-.5*t))*(1.-.5*wet)*smoothstep(0.,.5,g),0.,wet);
}`
const deform=state=>({code:spike,attributes:{icRoot:'vec4f',icForm:'vec4f',icLean:'vec4f',icCut:'vec4f'},types:{icState:'vec4f'},uniforms:{icState:{value:state}}})

function unitSpike(rows,cols){
  const at=[],tri=[]
  for(let i=0;i<=rows;i++){
    const s=i/rows,t=.35*s+.65*(1-(1-s)**1.5)*(.45+.55*s)
    for(let j=0;j<cols;j++){const a=2*Math.PI*j/cols;at.push(Math.cos(a),t,Math.sin(a))}
  }
  const weave=(from,rows,cols)=>{
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const a=from+i*cols+j,b=from+i*cols+(j+1)%cols
      tri.push(a,b,a+cols,b,b+cols,a+cols)
    }
  }
  weave(0,rows,cols)
  const from=at.length/3,normal=at.slice()
  for(let i=0;i<=6;i++)for(let j=0;j<10;j++){
    const v=Math.PI*i/6,a=Math.PI*j/5,r=Math.sin(v)
    const n=[r*Math.cos(a),Math.cos(v),r*Math.sin(a)]
    normal.push(...n);at.push(n[0],n[1]+3,n[2])
  }
  weave(from,6,10)
  const geo=new InstancedBufferGeometry()
  geo.setAttribute('position',new BufferAttribute(new Float32Array(at),3))
  geo.setAttribute('normal',new BufferAttribute(new Float32Array(normal),3))
  geo.setIndex(tri)
  return geo
}
const vec=(v,what)=>{
  const a=v?.isVector3?v.toArray():Array.isArray(v)?v:null
  if(a?.length!==3||!a.every(Number.isFinite))throw RangeError('Expected '+what)
  return a
}
const anchorOf=a=>{
  const plain=Array.isArray(a)||a?.isVector3
  const position=vec(plain?a:a?.position,'an icicle anchor'),normal=vec(plain||!a.normal?[0,0,1]:a.normal,'an anchor normal')
  const share=plain?1:a.share??1
  if(!Number.isFinite(share)||share<0)throw RangeError('Expected a share of drip water')
  return {position,normal,share:Math.min(1,share)}
}
const range=(v,what)=>{
  const r=Array.isArray(v)?v:[.22*v,v]
  if(r.length!==2||!r.every(Number.isFinite)||r[0]<=0||r[1]<r[0])throw RangeError('Expected a positive icicle '+what)
  return r
}
/** Places icicles on exact points, or `count` of them along {line:[..]}. Pure and seeded. */
export function planIcicles({anchors,seed=6138,count,length=.6,radius,blunt=0}={}){
  const line=anchors?.line,source=(line??anchors)
  if(!Array.isArray(source)||!source.length||line&&line.length<2)throw RangeError('Expected icicle anchors')
  if(!Number.isFinite(seed))throw RangeError('Invalid icicle seed')
  if(!(blunt>=0&&blunt<=1))throw RangeError('Expected a blunt share from 0 to 1')
  const nodes=source.map(anchorOf),rand=randomStream(seed^0x51c3),[short,long]=range(length,'length'),[thin,thick]=range(radius??[.006,Math.max(.006,.048*long)],'radius')
  const n=count??(line?24:nodes.length)
  if(!Number.isInteger(n)||n<1||n>4096)throw RangeError('Expected 1 to 4096 icicles')
  const spots=[]
  if(line){
    const run=[0]
    for(let i=1;i<nodes.length;i++)run.push(run[i-1]+Math.hypot(...nodes[i].position.map((v,k)=>v-nodes[i-1].position[k])))
    const total=run.at(-1)
    if(!(total>0))throw RangeError('Expected a lip with some length')
    // Water gathers at a few places of the lip. Icicles crowd there, grow long
    // and fuse at the root. Between them hang a few short stragglers.
    const groups=Math.max(1,Math.round(n/24)),wells=[]
    for(let i=0;i<groups;i++)wells.push({at:(i+.2+.6*rand())/groups,wide:.26*(.6+.7*rand())/groups,weight:i%2?.35+.3*rand():.8+.4*rand()})
    const whole=wells.reduce((s,w)=>s+w.weight,0)
    for(let i=0;i<n;i++){
      let u=(i+.5)/n,pool=.05+.2*rand()**2,reach=.12*total/n
      if(rand()<.86){
        let pick=rand()*whole,k=0
        while(k<groups-1&&(pick-=wells[k].weight)>0)k++
        const w=wells[k],off=rand()+rand()-1
        u=w.at+off*w.wide
        pool=Math.min(1,w.weight)*(1-.75*Math.abs(off)**1.3)*(rand()<.35?.35+.3*rand():1)
        // Twice the mean spacing here, so feet overlap into a curtain.
        reach=Math.min(.09*long,2.4*w.wide*total/Math.max(2,n*.86*w.weight/whole))
      }
      const s=Math.max(0,Math.min(1,u))*total
      let k=1;while(k<run.length-1&&run[k]<s)k++
      const f=(s-run[k-1])/Math.max(1e-9,run[k]-run[k-1]),a=nodes[k-1],b=nodes[k],mix=(x,y)=>x.map((v,j)=>v+(y[j]-v)*f)
      spots.push({position:mix(a.position,b.position),normal:mix(a.normal,b.normal),share:(a.share+(b.share-a.share)*f)*pool,reach})
    }
  }else for(let i=0;i<n;i++){const a=nodes[i%nodes.length];spots.push({...a,reach:.35*thick})}
  const root=new Float32Array(4*n),form=new Float32Array(4*n),lean=new Float32Array(4*n),cut=new Float32Array(4*n)
  // Shapes draw from their own stream, so the places stay as they were.
  const vary=randomStream(seed^0x2b7d)
  spots.forEach((s,i)=>{
    const size=Math.min(1,s.share*(line?.8+.35*rand():(.55+.65*rand())*(rand()<.3?.45:1)))
    let l=short+(long-short)*size**1.25
    let r=(thin+(thick-thin)*(l-short)/Math.max(1e-9,long-short))*(.85+.3*rand()),flat=Math.hypot(s.normal[0],s.normal[2])||1
    const nx=s.normal[0]/flat,nz=Math.hypot(s.normal[0],s.normal[2])<1e-6?1:s.normal[2]/flat
    root.set([s.position[0]+nx*(rand()-.5)*r,s.position[1],s.position[2]+nz*(rand()-.5)*r,rand()],4*i)
    // Most are whole spikes. Some lost their tip, a few froze into cloudy
    // blades, and one in twenty is only a stump.
    const kind=vary(),more=vary(),wide=vary()
    if(kind<.05){l*=.2+.12*more;r*=1.25;cut.set([.8+.2*more,0,0,.5],4*i)}
    else if(kind<.17){l*=.6+.25*more;cut.set([.45+.5*more,0,0,.15],4*i)}
    else if(kind<.27&&size>.2){l*=.55+.3*more;cut.set([0,l*(.1+.1*wide),1,.45+.4*more],4*i)}
    else if(kind<.45&&i&&line){
      // Two from one root: the twin starts inside its neighbour and leans off.
      const j=4*(i-1),side=(more<.5?-1:1)*(.8*r+.5*form[j+1])
      root.set([root[j]+nz*side,root[j+1],root[j+2]-nx*side],4*i)
    }
    l=Math.max(short,l)
    if(blunt&&!cut[4*i+2])cut.set([-blunt,0,0,.35],4*i)
    // Wet spots start first. All are complete at freeze 1.
    const start=.02+.5*(1-s.share)*(.4+.6*rand())+.06*rand()
    form.set([l,r,start,start+(1-start)*(.8+.2*rand())],4*i)
    // Right-handed with the outward normal, so the winding faces out.
    lean.set([nz,-nx,s.reach*(.3+.7*Math.sqrt(size)),s.share],4*i)
  })
  return {count:n,root,form,lean,cut}
}

export async function createIcicles({renderer,material=null,anchors,seed=6138,count,length=.6,radius,blunt=0,fall=1.5,drop=.0045,rows=44,columns=12,...look}={}){
  if(![fall,drop].every(v=>Number.isFinite(v)&&v>=0))throw RangeError('Invalid drip size')
  if(!Number.isInteger(rows)||rows<6||rows>256||!Number.isInteger(columns)||columns<5||columns>64)throw RangeError('Invalid icicle mesh')
  const plan=planIcicles({anchors,seed,count,length,radius,blunt}),state=new Vector4(1,0,fall,drop)
  const given=material?.userData?.uniforms,icicle=deform(state)
  // A shared ice material lends its colour. The shape needs its own program.
  const ice=await createIceMaterial({renderer:renderer??(material?.isNodeMaterial?{isWebGPURenderer:true}:null),seed,frost:0,bubbles:.6,cracks:.2,scale:.4,depth:.09,ribs:.4,clarity:.9,...look,deform:icicle})
  if(given)ice.userData.uniforms.absorb.value.copy(given.absorb.value)
  const geo=unitSpike(rows,columns)
  for(const [name,key] of [['icRoot','root'],['icForm','form'],['icLean','lean'],['icCut','cut']])geo.setAttribute(name,new InstancedBufferAttribute(plan[key],4))
  geo.instanceCount=plan.count
  const box=new Box3(),p=new Vector3()
  for(let i=0;i<plan.count;i++){
    const [x,y,z]=plan.root.subarray(4*i),[l,r]=plan.form.subarray(4*i),w=r*3+.01+.12*l+plan.lean[4*i+2]+1.2*plan.cut[4*i+1]
    box.expandByPoint(p.set(x-w,y-l-fall,z-w)).expandByPoint(p.set(x+w,y+.03+r,z+w))
  }
  geo.boundingBox=box;geo.boundingSphere=box.getBoundingSphere(new Sphere())
  const mesh=dressIce(new Mesh(geo,ice));mesh.name='Icicles';mesh.castShadow=mesh.receiveShadow=true
  let live=true
  function set({freeze=state.x,seconds=state.y}={}){
    if(!live)throw Error('Icicles disposed')
    if(!Number.isFinite(freeze)||!Number.isFinite(seconds))throw RangeError('Invalid icicle state')
    state.x=Math.max(0,Math.min(1,freeze));state.y=Math.max(0,seconds)
    mesh.visible=state.x>0
  }
  function dispose(){if(!live)return;live=false;mesh.removeFromParent();geo.dispose();ice.dispose()}
  return {object:mesh,mesh,material:ice,plan,set,dispose,count:plan.count}
}

// Glaze over a stone or ledge, or a snow cap on it. The shell follows the
// stone and its edge is cut per pixel where the level falls to zero.
const glaze=`
fn glazeHeight(level:f32,state:vec4f)->vec2f{
  let k:f32=clamp((level-.07)*state.z,0.,1.);
  let round:f32=sqrt(k*(2.-k));
  return mix(vec2f(k*k,2.*k*state.z),vec2f(round,state.z*(1.-k)/max(.2,round)*step(.0001,k)),state.w)*state.y;
}
fn icePlace($ARGS)->vec3f{
  return p+n*(.0015+glazeHeight(icState.x-1.+icGlaze.w,icState).x);
}
fn iceFacing($ARGS)->vec3f{
  let bend:vec3f=icGlaze.xyz*glazeHeight(icState.x-1.+icGlaze.w,icState).y;
  // A steep cover stays a soft shoulder, not a glinting wire.
  return normalize(n-bend/(1.+1.1*length(bend)));
}
fn iceMatter($ARGS)->vec4f{
  return vec4f(icState.x-1.+icGlaze.w,0.,icState.w,.5*(1.-smoothstep(.85,1.,icState.x)));
}`
// Stone behind it stops the sun, so nothing leaks through.
/**
 * Glaze on an indexed mesh with smooth normals. `cover(position,normal)` in 0..1 says
 * where it freezes first, 0 stays bare. Thin parts only wet the stone. `snow: 1` makes
 * a soft cap instead. Both blend over the stone and need it drawn as opaque geometry.
 */
export async function iceCrust({renderer,geometry,thickness=.012,rim=7,cover=(p,n)=>n.y*.75+.25,seed=6138,snow=0,...look}={}){
  const at=geometry?.attributes?.position,normal=geometry?.attributes?.normal,index=geometry?.index
  if(!at||!normal||!index)throw RangeError('Expected an indexed geometry with normals')
  if(![thickness,rim].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(snow)||snow<0||snow>1)throw RangeError('Invalid glaze')
  const data=new Float32Array(4*at.count),weight=new Float32Array(at.count),p=new Vector3(),n=new Vector3(),v=[new Vector3(),new Vector3(),new Vector3()]
  for(let i=0;i<at.count;i++)data[4*i+3]=Math.max(-1,Math.min(1,cover(p.fromBufferAttribute(at,i),n.fromBufferAttribute(normal,i))))
  const e=[new Vector3(),new Vector3()],g=new Vector3()
  for(let i=0;i<index.count;i+=3){
    const id=[0,1,2].map(k=>index.getX(i+k))
    id.forEach((k,j)=>v[j].fromBufferAttribute(at,k))
    n.crossVectors(e[0].subVectors(v[1],v[0]),e[1].subVectors(v[2],v[0]))
    const area=n.lengthSq()
    if(area<1e-20)continue
    g.set(0,0,0)
    for(let j=0;j<3;j++)g.addScaledVector(p.crossVectors(n,e[0].subVectors(v[(j+2)%3],v[(j+1)%3])),data[4*id[j]+3]/area)
    for(const k of id){const w=Math.sqrt(area);weight[k]+=w;data[4*k]+=g.x*w;data[4*k+1]+=g.y*w;data[4*k+2]+=g.z*w}
  }
  for(let i=0;i<at.count;i++)if(weight[i])for(let k=0;k<3;k++)data[4*i+k]/=weight[i]
  const state=new Vector4(1,thickness,rim,snow),geo=new BufferGeometry()
  geo.setAttribute('position',at.clone());geo.setAttribute('normal',normal.clone());geo.setIndex(index.clone())
  geo.setAttribute('icGlaze',new BufferAttribute(data,4))
  geo.computeBoundingBox();geo.boundingBox.expandByScalar(thickness+.002)
  geo.boundingSphere=geo.boundingBox.getBoundingSphere(new Sphere())
  const ice=await createIceMaterial({renderer,seed,frost:0,cracks:.3,depth:.06,scale:.5,clarity:.3,leak:0,...look,film:new Vector4(thickness,rim,snow,0),
    deform:{code:glaze,attributes:{icGlaze:'vec4f'},types:{icState:'vec4f'},uniforms:{icState:{value:state}}}})
  const mesh=dressIce(new Mesh(geo,ice));mesh.name='Ice glaze';mesh.receiveShadow=true
  let live=true
  return {object:mesh,mesh,material:ice,
    set({freeze=state.x}={}){
      if(!live)throw Error('Ice glaze disposed')
      if(!Number.isFinite(freeze))throw RangeError('Invalid glaze state')
      state.x=Math.max(0,Math.min(1,freeze));mesh.visible=state.x>0
    },
    dispose(){if(!live)return;live=false;mesh.removeFromParent();geo.dispose();ice.dispose()}}
}
