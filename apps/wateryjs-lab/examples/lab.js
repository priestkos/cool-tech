import * as T from 'three'
import {dock,setPlay} from '../demo/dock.js'
import {qualityControl} from '../demo/quality.js'
import {grade} from '../demo/grade.js'
import {createWaterUniforms,getWaterPreset,createSplashPool,createBuoyancySolver,
  createWetnessTracker,sampleWaveHeight} from '../src/index.js'
import {createHullForm} from '../src/skiff/hull.js'
import {buildBoat} from '../demo/skiff/boat.js'
import {landscape,grain,bed} from './cove.js'
import {bowSpray} from './spray.js'
import {createOpening} from './opening.js'
import {createRipples} from './ripples.js'
import {vertex,surface,screen,scenePlate,finish} from './light.js'

export function mountLab(){
const params=new URLSearchParams(location.search),capture=params.has('capture')
const canvas=document.querySelector('canvas'),seed=Number(params.get('seed')||6138)
const renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:capture,powerPreference:'high-performance'})
grade(renderer)
renderer.toneMappingExposure=1.09
renderer.info.autoReset=false
const camera=new T.PerspectiveCamera(54,1,.032,660),reflectCam=camera.clone(),flat=new T.Camera()
const scene=new T.Scene(),fx=new T.Scene(),v=(...x)=>new T.Vector3(...x)
const light=new T.DirectionalLight(0xffdfb8,2.38)
scene.add(light,new T.HemisphereLight(0xf6faff,0x709aab,1.67))
const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
const opaque=target(),reflected=target(),final=target()
opaque.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
const ripple=createRipples(renderer,bed)
const u=createWaterUniforms({preset:'lagoon',windDir:[.6,-.8]},T)
for(const [key,value] of Object.entries({craft:new T.Vector4(),res:new T.Vector2(),waves:ripple.texture,ahead:0,
  absorb:v(),silt:0,wet:1,glacier:0,below:0,dusk:0,lightTint:v(1,.74,.46),grain:grain(seed),reflected:reflected.texture,
  reflectionVP:new T.Matrix4(),invView:new T.Matrix4(),mirror:0,substrate:opaque.texture,depthMap:opaque.depthTexture,hdr:final.texture}))u[key]={value}
const sunCam=new T.OrthographicCamera(-51,51,49,-49,.25,210)
sunCam.position.set(36,42,-99);sunCam.lookAt(0,0,-12);sunCam.updateMatrixWorld()
u.shadowVP={value:new T.Matrix4().multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse)}
const shadow=new T.WebGLRenderTarget(3072,3072)
shadow.depthTexture=new T.DepthTexture(3072,3072,T.UnsignedIntType)
u.occlusion={value:null}
u.uSunDir.value.set(.31,.38,-1).normalize()
const panel=dock('cove',{cove:true}),trees=landscape(scene,u,seed)
trees.visible=params.get('env')!=='plain'
// Static coastal occlusion is reused across the flight. The moving hull
// casts a local shadow in the surface pass.
function captureShadow(){
 // Never sample the depth attachment while it is being refreshed.
 u.occlusion.value=null
 renderer.setRenderTarget(shadow)
 try{renderer.render(scene,sunCam)}
 finally{renderer.setRenderTarget(null);u.occlusion.value=shadow.depthTexture}
}
captureShadow()
const hull=createHullForm({draft:.20}),boat=buildBoat(hull)
u.hullInverse={value:new T.Matrix4()}
scene.add(boat.group)
boat.group.traverse(o=>{
 if(!o.material)return
 // This hull is narrower than the benches and frames were cut for.
 if(o.material.roughness===.8)o.scale.x=.86;else if(o.material.roughness===.62)o.scale.x=.955
 const c=o.material.color
 if(o.material.roughness===.8)c.setHex(0xa16235)
 else if(o.material.roughness===.86)c.setHex(0x543a2a)
 else if(o.material.roughness===.48)c.setHex(0x1d5158)
 else if(o.material.roughness===.32)c.setHex(0x203944)
})
const grid=new T.PlaneGeometry(1,1,434,596).rotateX(-Math.PI/2)
const p=grid.attributes.position
for(let i=0;i<p.count;i++){
 const x=p.getX(i),z=p.getZ(i)
 p.setXYZ(i,x*(47+1430*x*x),0,z*(106+1350*z*z)-18)
}
const sheet=new T.Mesh(grid,new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:surface.replace('void main()','float select(float a,float b,bool c){return c?b:a;}\n'+hull.shader()+'void main()'),side:T.DoubleSide}))
const quad=frag=>{const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,vertexShader:screen,fragmentShader:frag,depthWrite:false,depthTest:false}));mesh.frustumCulled=false;return mesh}
const copy=quad(scenePlate),output=quad(finish)
// The passage is 15 s long. Dissolve from its last picture into the next
// round, as the channel would otherwise change under the boat in one frame.
const held=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{plate:{value:null},amount:{value:0}},
 vertexShader:screen,fragmentShader:'uniform sampler2D plate;uniform float amount;varying vec2 vUv;void main(){gl_FragColor=vec4(texture2D(plate,vUv).rgb,amount);}',
 transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
held.frustumCulled=false
let plate=null,dissolve=0
function hold(){
 renderer.setRenderTarget(null);renderer.render(output,flat)
 const {x,y}=u.res.value
 if(!plate||plate.image.width!==x||plate.image.height!==y){plate?.dispose();plate=new T.FramebufferTexture(x,y)}
 renderer.copyFramebufferToTexture(plate)
 held.material.uniforms.plate.value=plate;dissolve=1
}

// Pool for splashes under the pointer. The bow has its own few.
const spray=createSplashPool({maxParticles:256}),g=new T.BufferGeometry()
for(const [k,src,n] of [['position',spray.positions,3],['aScale',spray.scales,1],['opacity',spray.alphas,1],['speed',spray.velocities,3]])
 g.setAttribute(k,new T.BufferAttribute(src,n).setUsage(T.DynamicDrawUsage))
const drops=new T.Points(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
 vertexShader:`attribute float opacity,aScale;attribute vec3 speed;varying float strength;uniform vec2 res;uniform float ahead;void main(){vec4 eye=modelViewMatrix*vec4(position+speed*ahead,1.);gl_Position=projectionMatrix*eye;
 gl_PointSize=clamp(res.y*aScale*.05/-eye.z,1.,11.);strength=opacity*smoothstep(-.03,.13,position.y);}`,
 fragmentShader:`uniform sampler2D depthMap;uniform vec2 res;varying float strength;void main(){if(texture2D(depthMap,gl_FragCoord.xy/res).r<gl_FragCoord.z)discard;float a=1.-smoothstep(.0,.51,length(gl_PointCoord-.5));gl_FragColor=vec4(1.15,1.04,.86,a*strength*.6);}`}))
drops.frustumCulled=false
const bow=bowSpray(u,hull)
// After the water, which would otherwise paint over them.
fx.add(drops,bow.drops)
const {sin,cos,min,max}=Math,clamp=x=>max(0,min(1,x)),S=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
const body={points:[[-.66,-1.28],[.66,-1.28],[-.66,1.28],[.66,1.28]],stiffness:173,draft:-.006}
const hydro=createBuoyancySolver({windSpeed:2.5,windDir:[.6,-.8],damping:.79}),wet=createWetnessTracker()
let tick=-1,still={y:0,pitch:0,roll:0},active='lagoon',dive=0,altitude=0,manual=false,orbit=0
let from='lagoon',start=0,clock=0,freeze=false
const presets=['lagoon','river','ocean','glacier']
// The library presets describe water under a neutral sky. This is what each of
// them looks like in a golden inlet: its own scatter colour, loss per metre
// (red, green, blue) and share of suspended matter.
const place={
 lagoon:{shallowColor:0x6fc9b0,deepColor:0x17646e,absorb:[.5,.2,.165],silt:.14},
 river:{shallowColor:0x85895a,deepColor:0x2a4030,absorb:[.42,.36,.52],silt:.3},
 ocean:{shallowColor:0x2c84a4,deepColor:0x072b55,absorb:[.8,.31,.13],silt:.04},
 glacier:{shallowColor:0xb5d6d2,deepColor:0x5c98a0,absorb:[.66,.4,.36],silt:.85},
}
const palette=Object.fromEntries(presets.map(key=>{
 const o={...getWaterPreset(key),...place[key]}
 return [key,{...o,shallow:new T.Color(o.shallowColor),deep:new T.Color(o.deepColor),absorb:v(...o.absorb)}]
}))
function style(t){
 let a=from,b=active,h=S(0,1.04,t-start)
 if(!manual){
   if(t<4){a=b='lagoon'}
   else if(t<5.55){a='lagoon';b='ocean';h=S(4,4.95,t)}
   else if(t<6.55){a='ocean';b='glacier';h=S(5.55,6.21,t)}
   else {a='glacier';b='lagoon';h=S(6.55,7.53,t)}
 }
 document.querySelectorAll('[data-p]').forEach(x=>{const on=String(x.dataset.p===(h>.5?b:a));if(x.getAttribute('aria-pressed')!==on)x.setAttribute('aria-pressed',on)})
 const A=palette[a],B=palette[b],lerp=(x,y)=>x+(y-x)*h
 u.uShallowColor.value.lerpColors(A.shallow,B.shallow,h);u.uDeepColor.value.lerpColors(A.deep,B.deep,h)
 for(const k of ['clarity','shaftStrength','causticsStrength','foamStrength'])u['u'+k[0].toUpperCase()+k.slice(1)].value=lerp(A[k],B[k])
 u.absorb.value.lerpVectors(A.absorb,B.absorb,h);u.silt.value=lerp(A.silt,B.silt)
 u.glacier.value=lerp(Number(a==='glacier'),Number(b==='glacier'))
 u.uWindSpeed.value=2.5+lerp(Number(a==='ocean'),Number(b==='ocean'))*2.7
 u.uFlowDir.value.set(0,1);u.uFlowSpeed.value=.63*lerp(Number(a==='river'),Number(b==='river'))
}
function run(t){
 const end=Math.round(t*60)
 if(end<tick){tick=-1;body.vy=body.y=body.pitch=body.roll=0;still={y:0,pitch:0,roll:0};wet.reset();ripple.reset();spray.clear()}
 while(tick<end){
  const sec=++tick/60
  still={y:body.y,pitch:body.pitch,roll:body.roll}
  body.z=14-sec*4.05;body.x=1.2*sin(sec*.36)
  hydro.stepBody(body,1/60,sec)
  const h=sampleWaveHeight(-7,1,sec,{windDir:[.6,-.8],windSpeed:2.5}).height
  u.wet.value=wet.update(1/60,h>.031)
  ripple.step(body.x,body.z+1.85,.432*cos(.36*sec),-4.05,tick,u.uFlowSpeed.value)
  spray.step(1/60)
 }
 u.waves.value=ripple.texture
 for(const a of Object.values(g.attributes))a.needsUpdate=true
 g.setDrawRange(0,spray.activeCount)
 // The path is known at any time. Carry heave, trim, roll and the drops on
 // from the nearest tick, or the hull jerks against a smooth camera.
 const f=clamp(t*60-tick+.5)-.5,at=k=>body[k]+(body[k]-(still[k]??body[k]))*f
 const x=1.2*sin(t*.36),z=14-t*4.05
 boat.group.position.set(x,at('y'),z)
 boat.group.rotation.set(at('pitch')+.036,-.104*cos(t*.36),at('roll'),'YXZ')
 u.ahead.value=f/60
 bow.update(t,sampleWaveHeight(x,z-1,t,{windDir:[.6,-.8],windSpeed:2.5}).height+.1)
 boat.prop.rotation.z=t*31
 boat.frame.updateWorldMatrix(true,false);u.hullInverse.value.copy(boat.frame.matrixWorld).invert()
 u.craft.value.set(x,z,.432*cos(.36*t),-4.05)
}
const opening=params.has('opening')?createOpening(scene,u,light,renderer):null
const up=v(0,1,0),look=v(),eye=v()
function direct(t){
 const pos=boat.group.position
 let fov=53
 if(manual){
   const f=altitude
   eye.set(4.3-2.6*f,2.3-4.3*f,6.51-5.3*f).applyAxisAngle(up,orbit)
   look.set(0,.29+.64*f,-1.42+f)
 }else if(t<2){
   eye.set(5.32-t*1.25,1.04+t*1.15,4.04+t*1.14);look.set(-.7,.15,-1.)
   fov=47+t*2
 }else if(t<4){
   const j=t-2
   eye.set(-2.28+.58*j,.59+j*.59,4.18+.65*j);look.set(-.52,.05,.09)
   fov=62
 }else if(t<7.5){
   const j=(t-4)/3.5
   eye.set(-4.7+6.85*j,6.29-3.85*j,6.34);look.set(.03,0.,-.23)
 }else if(t<10.5){
   const a=t-7.5
   eye.set(2.18-1.77*a+.46*(1.-S(.29,.98,a)),1.01*(1.-S(0,.524,a))-.20*S(.33,.79,a)-2.28*S(.61,1.39,a)+.66*S(2.16,2.96,a),3.16-1.31*a)
   look.set(-1.53+1.93*S(1.38,2.88,a),-2.23+3.5*S(.72,2.25,a),-1.55+.28*a)
   fov=69+10*S(0,2,a)
 }else{
   const a=t-10.5
   eye.set(-3.25+.64*a,.37+1.51*a,5.08+2.34*a)
   look.set(0.,.48+.38*a,-1.5)
   fov=54-1.53*a
 }
 if(opening)fov=opening.camera(t-start,eye,look)
 eye.add(pos);look.add(pos)
 if(camera.aspect<1){
   // Stay in the channel on narrow screens. Pulling back along the full
   // viewing ray placed the camera among the trees on the right bank.
   const portrait=1-camera.aspect
   fov+=portrait*42
   if(!manual&&t<2){
     eye.x=pos.x+(eye.x-pos.x)*(1-.69*portrait)
     eye.z+=portrait*1.6
   }
 }
 eye.y=Math.max(eye.y,bed(eye.x,eye.z)+.49)
 // Nothing comes closer, and a nearer plane lets the floor boards flicker
 // against the hull.
 camera.near=.14
 camera.fov=fov;camera.updateProjectionMatrix();camera.position.copy(eye);camera.lookAt(look);camera.updateMatrixWorld()
 u.invView.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
 const depth=sampleWaveHeight(eye.x,eye.z,t,{windDir:[.6,-.8],windSpeed:2.5}).height-eye.y
 u.below.value=S(-.089,.091,depth)
 const high=manual?altitude:S(7.5,8.48,t)*(1.-S(9.92,10.5,t))
 u.uSunDir.value.set(.235-.012*t,.136+1.47*high,-1.).normalize()
 u.lightTint.value.set(1.,.67+.27*high,.325+.5*high)
 light.position.copy(u.uSunDir.value);light.color.copy(new T.Color().setRGB(...u.lightTint.value.toArray()))
 opening?.light(t-start,pos)
 // A wider view than the eye's, or the mirror ends in pale bands at the sides.
 reflectCam.copy(camera);reflectCam.fov=2*Math.atan(1.16*Math.tan(camera.fov*Math.PI/360))*180/Math.PI;reflectCam.updateProjectionMatrix();reflectCam.position.y=-eye.y;reflectCam.up.set(0,-1,0)
 reflectCam.lookAt(look.x,-look.y,look.z);reflectCam.updateMatrixWorld()
 u.reflectionVP.value.multiplyMatrices(reflectCam.projectionMatrix,reflectCam.matrixWorldInverse)
}
function renderAt(t){
 renderer.info.reset()
 u.uTime.value=t;style(t);run(t);direct(t)
 const under=u.below.value>.5
 u.mirror.value=under?-1:1;boat.group.visible=!under
 renderer.setRenderTarget(reflected);renderer.render(scene,reflectCam)
 boat.group.visible=true
 u.mirror.value=0;renderer.setRenderTarget(opaque);renderer.render(scene,camera)
 renderer.setRenderTarget(final);renderer.render(copy,flat)
 renderer.autoClear=false;renderer.render(sheet,camera);if(!under)renderer.render(fx,camera);renderer.autoClear=true
 renderer.setRenderTarget(null);renderer.render(output,flat)
}
let repaint
const quality=qualityControl(renderer,params,()=>{resize();repaint?.()})
function resize(){
 const w=innerWidth,h=innerHeight,ratio=capture?1:quality.ratio(min(devicePixelRatio,1.5,1920/w))
 camera.aspect=w/h;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)
 renderer.getDrawingBufferSize(u.res.value)
 const {x,y}=u.res.value
 for(const f of [opaque,final])f.setSize(x,y)
 const scale=quality.level===2?.86:quality.level?.58:.36
 reflected.setSize(Math.ceil(x*scale),Math.ceil(y*scale))
 dissolve=0
}
function stats(){return [renderer.info.render.calls,renderer.info.render.triangles,spray.activeCount]}
resize()
if(capture||params.has('clean'))document.body.classList.add('clean')
document.querySelector('#load').remove()
renderAt(0)
window.cinema={canvas,renderAt,stats}
// A capture can hold one water and the orbit view: ?capture&water=river&orbit=.8
if(capture){
 if(presets.includes(params.get('water'))){from=active=params.get('water');manual=true;start=-9}
 if(params.has('orbit')){manual=true;orbit=Number(params.get('orbit'))}
 Object.assign(window,{renderAt,ready:true})
}
if(!capture){
 panel.hidden=false
 const pause=document.querySelector('#play'),toggle=document.querySelector('#dive'),plants=document.querySelector('#plants')
 const vegetation=()=>{plants.setAttribute('aria-pressed',String(trees.visible));plants.title=trees.visible?'Hide vegetation':'Show vegetation'}
 vegetation()
 setPlay(true)
 plants.onclick=()=>{
  trees.visible=!trees.visible
  const url=new URL(location.href)
  url.searchParams.set('env',trees.visible?'original':'plain')
  history.replaceState(null,'',url)
  vegetation()
  boat.group.visible=false
  captureShadow()
  boat.group.visible=true
  schedule()
 }
 let last=0,id=0,drag=null
 function schedule(){if(!document.hidden&&!id)id=requestAnimationFrame(loop)}
 repaint=schedule
 function loop(now){
   id=0
   if(!freeze&&last&&now-last<1000/quality.fps-.4){schedule();return}
   const d=last?min(.066,(now-last)/1000):0;last=now
   if(!freeze){clock+=d;if(clock>=15){hold();clock-=15;start-=15}}
   const dest=Number(dive)
   if(Math.abs(dest-altitude)>.001)altitude+=(dest-altitude)*(1-Math.exp(-max(.016,d)*3.2))
   else altitude=dest
   renderAt(clock)
   if(dissolve>0){
     if(!freeze)dissolve=max(0,dissolve-d/1.3)
     held.material.uniforms.amount.value=dissolve*dissolve
     renderer.autoClear=false;renderer.render(held,flat);renderer.autoClear=true
   }
   if(!freeze||dest!==altitude)schedule()
 }
 function togglePause(){freeze=!freeze;setPlay(!freeze);last=0;schedule()}
 function select(key){
   from=freeze?key:active;active=key;manual=true;start=clock;schedule()
 }
 for(const b of document.querySelectorAll('[data-p]'))b.onclick=()=>select(b.dataset.p)
 toggle.onclick=()=>{dive=!dive;manual=true;toggle.textContent=dive?'Rise ↑':'Dive ↓';schedule()}
 pause.onclick=togglePause
 canvas.onpointerdown=e=>{drag={x:e.clientX,angle:orbit};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(drag&&Math.abs(e.clientX-drag.x)>3){manual=true;orbit=drag.angle+(e.clientX-drag.x)*.007;schedule()}}
 canvas.onpointerup=e=>{
   if(drag&&Math.abs(e.clientX-drag.x)<4){
     const rc=new T.Raycaster();rc.setFromCamera(new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),camera)
     const p=rc.ray.intersectPlane(new T.Plane(up,0),v())
     if(p){ripple.hit(p.x,p.z);spray.emitSplash(p.x,0,p.z,.8,26)}
   }
   drag=null;schedule()
 }
 canvas.onpointercancel=()=>{drag=null}
 document.querySelector('#reset').onclick=()=>{manual=false;clock=start=orbit=altitude=dive=dissolve=0;toggle.textContent='Dive ↓';schedule()}
 addEventListener('keydown',e=>{if(e.code==='KeyD'&&!e.repeat&&!e.target.closest('input,select,textarea'))toggle.click()})
 document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(id);id=0}else schedule()})
 addEventListener('resize',()=>{resize();schedule()})
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)togglePause()
 schedule()
}
}
