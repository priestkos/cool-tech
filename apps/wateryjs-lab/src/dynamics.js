import { HalfFloatType, LinearFilter, Mesh, PlaneGeometry, RenderTarget, Scene, ShaderMaterial, Vector4 } from 'three'
import { vertexShader } from './pass.js'
import { contactGLSL, contactLimit, contactUniforms } from './contact.js'

// RG = surface deviation in metres and its velocity, BA = foam and sediment.
// Semi-Lagrangian transport plus a damped wave equation with reflecting
// solid boundaries. The shallow-water speed is limited by the CFL condition.
// Contacts add the change of their displaced column in the water frame:
// volume ahead of a hull, relief behind it, and only on wet cells.
export const stepInputs = Object.fromEntries(['dsBankRect','dsWetEdge','dsArea','dsGrid','dsFlow','dsClock',
  'dsA','dsB','dsC','dsD','dsE','dsF',...contactUniforms('ds'),
  ...Array.from({length:contactLimit},(_,i)=>'dsLast'+i)].map(k=>[k,'vec4']))
export const stepImages = {dsBank:'map',dsPast:'colour',dsField:'map',dsWet:'map',dsNoise:'map',dsContact:'colour'}
const each=f=>Array.from({length:contactLimit},(_,i)=>f('dsBody'+i,'dsMove'+i,'dsLast'+i)).join('')
export const stepBody = /* glsl */`
float dsImpulse(vec2 p,vec4 hit){
  if(hit.z<=0.)return 0.;
  vec2 d=p-hit.xy;
  float r=dot(d,d)/(.0023+.0017*hit.z);
  return hit.z*exp(-r)*(1.-r);
}
${contactGLSL('ds')}
float dsHeight(vec2 p,float middle){
  float wet=read_dsWet(p,0.).r;
  return mix(middle,read_dsPast(p,0.).r,smoothstep(.0,.017,wet));
}
vec4 dsStep(vec2 q){
  vec2 bottom=read_dsWet(q,0.).rg;
  float depth=bottom.r;
  if(depth<=0.)return vec4(0.);
  vec2 p=dsArea.xy+q*dsArea.zw;
  vec3 field=read_dsField(q,0.).xyz;
  vec2 velocity=dsFlow.xy+(field.xy*255.-vec2(128.))*dsFlow.z;
  // Waves travel in the undisturbed current. The flow around a hull and
  // the momentum it leaves are not divergence-free on this grid.
  if(dsTouch.x>.5){
    velocity-=${each((b,m)=>'dsAround(p,'+b+','+m+')+')}vec2(.0);
    if(dsTouch.z>.5)velocity-=read_dsContact(q,0.).xy;
  }
  float dt=dsClock.x;
  vec4 bank=vec4(0.);
  float coast=0.;
  float wash=0.;
  if(dsBankRect.z>.0){
    vec2 bankUV=(p-dsBankRect.xy)*dsBankRect.zw;
    vec2 sides=min(bankUV,vec2(1.)-bankUV);
    // dsTouch.w: the bank shares its texture with the head of the stones.
    if(dsTouch.w>.0)bankUV=vec2(bankUV.x,clamp(.5*bankUV.y,dsTouch.w,.5-dsTouch.w));
    vec4 code=read_dsBank(bankUV,0.);
    bank=vec4((code.xyz*255.-vec3(128.))/127.,code.w);
    coast=(1.-smoothstep(.04,.31,bank.x))*smoothstep(-.05,.006,bank.x)*smoothstep(.0,.018,min(sides.x,sides.y));
    float phase=3.51858377*dsClock.w+7.82*bank.x+p.x*1.76-p.y*.57;
    wash=cos(phase);
    vec2 tangent=vec2(bank.z,-bank.y);
    velocity+=coast*dsWetEdge.z*(bank.yz*(.09-.13*wash)+tangent*(.09*sin(phase+p.y*5.7)));
  }
  vec2 upstream=q-velocity*dt/dsArea.zw;
  float energy=field.z*dsFlow.w*(1.-dsWetEdge.w);
  vec2 dx=vec2(dsGrid.x,.0);
  vec2 dz=vec2(.0,dsGrid.y);
  vec4 past=vec4(0.);
  float laplace=0.;
  if(dsClock.y>.5){
    float wet=read_dsWet(upstream,0.).r;
    upstream=mix(q,upstream,smoothstep(.0,.013,wet));
    past=read_dsPast(upstream,0.);
    float xx=dsHeight(upstream+dx,past.x)+dsHeight(upstream-dx,past.x)-2.*past.x;
    float zz=dsHeight(upstream+dz,past.x)+dsHeight(upstream-dz,past.x)-2.*past.x;
    laplace=xx*dsGrid.z+zz*dsGrid.w;
  }
  float c2=min(dsClock.z,depth*9.81);
  vec3 abc=vec3(dsImpulse(p,dsA),dsImpulse(p,dsB),dsImpulse(p,dsC));
  vec3 def=vec3(dsImpulse(p,dsD),dsImpulse(p,dsE),dsImpulse(p,dsF));
  float kick=dot(abc+def,vec3(1.));
  float stir=dot(abs(abc),vec3(dsA.w,dsB.w,dsC.w))+dot(abs(def),vec3(dsD.w,dsE.w,dsF.w));
  vec2 edge=min(q,vec2(1.)-q)*dsArea.zw;
  float damping=mix(.69,.981,smoothstep(.0,.27,min(edge.x,edge.y)));
  float touch=.0;
  float hull=.0;
  float entrained=.0;
  // The steady hull pressure (bow bulge, flank drawdown) is drawn
  // analytically by the surface. On this grid its Laplacian is too stiff;
  // the solver only carries the displaced volume and the waves it sheds.
  float v=(past.y+dt*c2*laplace)*damping;
  if(dsTouch.x>.5){
    vec2 departure=dsArea.xy+upstream*dsArea.zw;
    touch=${each((b,m,l)=>'dsSource(p,departure,'+b+','+m+','+l+')+')}.0;
    hull=max(max(dsInside(p,dsBody0,dsMove0),dsInside(p,dsBody1,dsMove1)),max(dsInside(p,dsBody2,dsMove2),dsInside(p,dsBody3,dsMove3)));
    touch=max(touch*dsTouch.y,-.35*depth);
    if(dsTouch.z>.5)entrained=read_dsContact(q,0.).z;
  }
  float h=(past.x+v*dt-.043*kick+touch)*damping;
  float jet=read_dsNoise(p*.63-vec2(.0,dsClock.w*.19),0.).a;
  float air=clamp((energy-.14)*1.32,.0,1.)*smoothstep(.31,.77,jet);
  // Entrained air stays below saturation, so the surface shader breaks
  // it into lace and bubbles instead of an opaque white blanket.
  air=max(air,min(.7,entrained*(.62+.38*jet)));
  float foam=max(past.z*exp(-dt*1.67),air)+.48*abs(kick);
  if(coast>.0){
    float receive=smoothstep(.16,.88,jet+.19*bank.w);
    float swash=clamp(.11+bank.w*.62+dsWetEdge.y*.49+.2*max(.0,wash),.0,.91);
    float source=coast*swash*receive*min(1.,dsWetEdge.x);
    if(dsWetEdge.w>.5)source*=.48*(1.-smoothstep(.02,.086,bank.x));
    foam=max(foam,max(past.z*exp(-dt*(1.34-coast*.88)),source));
  }
  float settled=0.;
  if(dsClock.y>.5){
    // Near-bottom turbidity travels more slowly than surface foam.
    settled=read_dsPast(mix(q,upstream,.51),.0).w*exp(-dt*(.49+.049/max(.032,depth)));
  }
  float mud=settled+(.99*stir+2.*abs(touch)*bottom.g)*(1.-smoothstep(.23,.94,depth));
  foam*=1.-hull;
  return vec4(clamp(h,-.12,.12),clamp(v,-3.,3.),min(foam,1.),min(mud,1.));
}
`

// touch = {contacts, field}: optional moving contacts and their GPU map.
// The displaced volume is scaled by `gain` (dimensionless, 1 = full column).
export function createDynamics(native, u, wet, field, cells, touch = null, gain = .62) {
  const {minX,minZ,maxX,maxZ,range}=field
  const w=maxX-minX,h=maxZ-minZ
  const width=Math.max(8,Math.round(cells*w/Math.max(w,h)))
  const height=Math.max(8,Math.round(cells*h/Math.max(w,h)))
  const ix=(width/w)**2, iz=(height/h)**2
  const dt=1/60, speed2=Math.min(1.44,.85/(dt*dt*(ix+iz)))
  const buffers=[0,1].map(()=>new RenderTarget(width,height,{type:HalfFloatType,
    minFilter:LinearFilter,magFilter:LinearFilter,depthBuffer:false,generateMipmaps:false}))
  const refs={dsBank:u.waBank,dsPast:{value:buffers[0].texture},dsField:u.waField,dsWet:{value:wet},dsNoise:u.waNoise,
    dsContact:{value:wet}}
  for(const key of Object.keys(stepInputs)) refs[key]={value:new Vector4()}
  const bodies=Array.from({length:contactLimit},(_,i)=>[refs['dsBody'+i].value,refs['dsMove'+i].value,refs['dsLast'+i].value])
  refs.dsArea.value.set(minX,minZ,w,h)
  refs.dsGrid.value.set(1/width,1/height,ix,iz)
  const hits=['dsA','dsB','dsC','dsD','dsE','dsF'].map(k=>refs[k].value)
  const scene=new Scene()
  const material=native ? native.createStep(refs) : new ShaderMaterial({
    uniforms:refs,depthWrite:false,depthTest:false,vertexShader,
    fragmentShader:[
      'varying vec2 waCoord;',
      ...Object.keys(stepInputs).map(k=>'uniform vec4 '+k+';'),
      ...Object.keys(stepImages).map(k=>'uniform sampler2D '+k+'; vec4 read_'+k+'(vec2 q,float m){return textureLod('+k+',q,m);}'),
      stepBody,'void main(){gl_FragColor=dsStep(waCoord);}'
    ].join('\n')
  })
  const quad=new Mesh(new PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  if(native)quad.onBeforeRender=material.userData.sync
  scene.add(quad)
  let last, index=0, steps=0
  return {
    advance(renderer,camera,time,events,cfg) {
      const now=Math.floor(time*60+1e-6)
      const reset=last===undefined || now<last || now-last>6
      const start=reset ? now : Math.max(last+1,now-2)
      refs.dsBankRect.value.copy(u.waBankBounds.value)
      refs.dsWetEdge.value.set(cfg.bank ? cfg.shoreFoam : 0,cfg.wind,cfg.runup,Number((cfg.foamDrift>0||!!cfg.field?.stoneFlow)&&!cfg.sheet&&!!cfg.bank))
      refs.dsFlow.value.set(...cfg.current,range*cfg.flow/127,cfg.flow)
      const map=touch?.field?.running ? touch.field.texture : null
      refs.dsContact.value=map ?? wet
      for(let tick=start;tick<=now;tick++) {
        refs.dsClock.value.set(dt,reset?0:1,speed2,(tick%6000)/60)
        const live=touch?.contacts.live ? touch.contacts.state(tick/60,dt) : 0
        refs.dsTouch.value.set(live||map?1:0,gain,map?1:0,u.waRest?.value.x??0)
        for(let i=0;i<contactLimit;i++){
          if(live){
            bodies[i][0].fromArray(touch.contacts.body,4*i)
            bodies[i][1].fromArray(touch.contacts.move,4*i)
            bodies[i][2].fromArray(touch.contacts.past,4*i)
          }else bodies[i][1].w=0
        }
        for(let i=0;i<hits.length;i++){
          const hit=events[i], impulse=Math.ceil(hit.time*60-1e-6)
          const active=impulse<=tick && impulse>=(reset ? tick : last-1) && !hit.applied
          hits[i].set(hit.x,hit.z,active?hit.strength:0,active?hit.silt??1:0)
          if (active) hit.applied=true
        }
        refs.dsPast.value=buffers[index].texture
        index=1-index
        renderer.setRenderTarget(buffers[index])
        renderer.render(scene,camera)
        last=tick;steps++
      }
      u.waHistory.value=buffers[index].texture
      u.waDynamics.value.set(1/width,1/height,width/w,height/h)
    },
    clear(){last=undefined},
    get stats(){return {width,height,steps,bytes:width*height*16}},
    dispose(){for(const buffer of buffers)buffer.dispose();material.dispose();quad.geometry.dispose();wet.dispose()}
  }
}
