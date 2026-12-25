import {
  HalfFloatType, LinearFilter, Mesh, PlaneGeometry, RenderTarget, Scene, ShaderMaterial, Vector4
} from 'three'
import { vertexShader } from './pass.js'
import { wakeLimit } from './shedding.js'
import { contactGLSL, contactLimit, contactUniforms } from './contact.js'

// Composite the moving cores once at current-map resolution. The result
// occupies the ordinary current slot in the interface, solver and optics.
// Moving contacts add their potential-flow blockage and the momentum and
// air they left behind, so every consumer sees one instantaneous current.
const slots=Array.from({length:wakeLimit},(_,i)=>i)
const zero=new Float32Array(4*contactLimit)
export const wakeInputs=Object.fromEntries(['wkArea','wkMap','wkFlow','wkBankRect','wkTouchArea',
  ...slots.flatMap(i=>['wkCore'+i,'wkMotion'+i,'wkStrain'+i]),...contactUniforms('wk')].map(k=>[k,'vec4']))
export const wakeImages={wkBase:'map',wkBank:'map',wkContact:'colour'}
export const wakeBody=/* glsl */`
vec3 wkAdd(vec3 sum,vec2 p,vec2 v,vec4 core,vec4 motion,vec4 strain){
  vec2 rel=p-core.xy;
  vec2 gradient=rel+vec2(rel.x*strain.x+rel.y*strain.y,rel.x*strain.y-rel.y*strain.x);
  float q=1.-dot(rel,gradient)*core.z;
  if(q<=.0||motion.z<=.0)return sum;
  float gain=q*q*motion.z;
  float spin=q*q*q*core.w;
  vec2 delta=(motion.xy-v)*(gain*strain.z)+vec2(-gradient.y,gradient.x)*spin;
  return vec3(sum.xy+delta,max(sum.z,gain));
}
${contactGLSL('wk')}
vec4 wkField(vec2 coord){
  vec2 uv=coord;
  if(wkMap.w>.5)uv=vec2(uv.x,1.-uv.y);
  vec4 base=read_wkBase(uv,.0);
  vec2 p=wkArea.xy+(uv-wkMap.xy)*wkArea.zw;
  float d=1.;
  if(wkBankRect.z>.0){
    vec2 bankUV=(p-wkBankRect.xy)*wkBankRect.zw;
    if(min(bankUV.x,bankUV.y)<.0||max(bankUV.x,bankUV.y)>1.)return base;
    if(wkTouch.w>.0)bankUV=vec2(bankUV.x,clamp(.5*bankUV.y,wkTouch.w,.5-wkTouch.w));
    d=(read_wkBank(bankUV,.0).x*255.-128.)/127.;
  }
  if(d<=.0)return base;
  vec2 v=wkFlow.xy+(base.xy*255.-vec2(128.))*wkFlow.z;
  vec3 sum=vec3(.0);
  ${slots.map(i=>'sum=wkAdd(sum,p,v,wkCore'+i+',wkMotion'+i+',wkStrain'+i+');').join('\n  ')}
  float shore=smoothstep(.0,.056,d);
  sum*=shore;
  vec2 velocity=base.xy+sum.xy*wkFlow.w;
  float energy=max(base.z,sum.z);
  if(wkTouch.x>.5){
    vec2 extra=${Array.from({length:contactLimit},(_,i)=>'wkAround(p,wkBody'+i+',wkMove'+i+')').join('+')};
    float air=.0;
    if(wkTouch.y>.5){
      vec4 left=read_wkContact((p-wkTouchArea.xy)/wkTouchArea.zw,.0);
      extra+=left.xy;
      air=left.z;
    }
    velocity+=extra*shore*wkFlow.w;
    energy=max(energy,air*shore);
  }
  return vec4(velocity,energy,base.w);
}
`

// clock: vortex schedule or null. touch: {contacts, field} or null.
// page: half a texel of a bank that carries a head below it, else 0.
export function createWakeField(native,base,bank,field,clock,cfg,touch=null,page=0){
  const {minX,minZ,maxX,maxZ,width,height,range}=field
  const mx=.5/width,mz=.5/height
  const scale=range*cfg.flow/127
  const refs={wkBase:{value:base},wkBank:bank,wkContact:{value:base}}
  for(const name of Object.keys(wakeInputs))refs[name]={value:new Vector4()}
  refs.wkArea.value.set(minX,minZ,(maxX-minX)/(1-2*mx),(maxZ-minZ)/(1-2*mz))
  refs.wkMap.value.set(mx,mz,clock?.used??0,Number(!!native))
  refs.wkFlow.value.set(...cfg.current,scale,1/(255*scale))
  refs.wkTouchArea.value.set(minX,minZ,maxX-minX,maxZ-minZ)
  const b=cfg.bank
  if(b){
    const dx=(b.maxX-b.minX)/(b.width-1),dz=(b.maxZ-b.minZ)/(b.height-1)
    refs.wkBankRect.value.set(b.minX-.5*dx,b.minZ-.5*dz,1/(dx*b.width),1/(dz*b.height))
  }
  const handles=slots.flatMap(i=>[refs['wkCore'+i].value,refs['wkMotion'+i].value,refs['wkStrain'+i].value])
  const bodies=Array.from({length:contactLimit},(_,i)=>[refs['wkBody'+i].value,refs['wkMove'+i].value])
  const target=new RenderTarget(width,height,{type:HalfFloatType,depthBuffer:false,
    minFilter:LinearFilter,magFilter:LinearFilter,generateMipmaps:false})
  target.texture.name='WateryJS instantaneous current'
  const material=native?native.createWakePass(refs):new ShaderMaterial({
    uniforms:refs,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,
    fragmentShader:['varying vec2 waCoord;',
      ...Object.keys(wakeInputs).map(k=>'uniform vec4 '+k+';'),
      ...Object.keys(wakeImages).map(k=>'uniform sampler2D '+k+'; vec4 read_'+k+'(vec2 p,float m){return textureLod('+k+',p,m);}'),
      wakeBody,'void main(){gl_FragColor=wkField(waCoord);}'].join('\n')
  })
  const scene=new Scene(),mesh=new Mesh(new PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  if(native)mesh.onBeforeRender=material.userData.sync
  scene.add(mesh)
  let last,lastFlow,touched=false
  return {
    // flowSeconds: the vortex clock, which stands still while a gated
    // stream is off. Contacts always use host seconds.
    project(renderer,camera,seconds,flowSeconds=seconds){
      // Contacts change between draws at an identical time only through
      // the host; their tick state is refreshed whenever any is live.
      const live=!!touch?.contacts.live,running=!!touch?.field?.running
      if(last!==seconds||lastFlow!==flowSeconds||live||running||touched){
        lastFlow=flowSeconds
        if(clock){
          const values=clock.state(flowSeconds)
          for(let i=0;i<3*clock.used;i++)handles[i].fromArray(values,i*4)
        }
        const any=live&&touch.contacts.state(seconds)>0
        refs.wkTouch.value.set(any||running?1:0,running?1:0,0,page)
        refs.wkContact.value=running?touch.field.texture:base
        for(let i=0;i<contactLimit;i++){
          bodies[i][0].fromArray(touch?.contacts.body??zero,any?4*i:0)
          bodies[i][1].fromArray(touch?.contacts.move??zero,any?4*i:0)
          if(!any)bodies[i][1].w=0
        }
        touched=any||running
        renderer.setRenderTarget(target)
        renderer.render(scene,camera)
        last=seconds
      }
      return target.texture
    },
    dispose(){target.dispose();mesh.geometry.dispose();material.dispose()}
  }
}
