import {
  CustomBlending, OneFactor, AddEquation, Color, DataTexture, DataUtils, DoubleSide, HalfFloatType,
  InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter,
  LinearMipmapLinearFilter, Mesh, PlaneGeometry, RenderTarget, RGFormat,
  Scene, ShaderMaterial, Vector4
} from 'three'
import { foamPaths, pathSteps } from './foam-paths.js'
import { contactLimit, contactUniforms } from './contact.js'

// x is time along the strip. Its width follows the perpendicular of the
// current at that time, so individual packets also bend in a tight turn.
// A hull parts the baked packets with an area-preserving push out of its
// waterline. The momentum it left lags the packets, then lets them return.
export const driftInputs=Object.fromEntries(['drSeed','drClock','drArea',...contactUniforms('dr')].map(k=>[k,'vec4']))
export const driftImages={drPaths:'map',drContact:'colour'}
export const driftVertex=/* glsl */`
vec2 drPart(vec2 w,vec4 body,vec4 pace){
  if(pace.w<=.0)return w;
  vec2 d=w-body.xy;
  float r=max(length(d),.0001);
  float radius=body.z*clamp(body.w/(.3*body.z),.0,1.)*pace.w;
  float pushed=sqrt(r*r+1.12*radius*radius);
  float fade=1.-smoothstep(2.5*body.z,4.*body.z,r);
  return body.xy+d*mix(1.,pushed/r,fade);
}
vec4 drPosition(vec2 coord){
  float t=drClock.x*drSeed.y+drSeed.x;
  float age=fract(t);
  float spinSeed=.5+.5*sin(93.7*drSeed.x);
  float old=smoothstep(.22,.91,age)*step(1.5,drClock.w);
  float span=(.166+drSeed.w*6.2+.102*spinSeed)*(1.-old*(.26+.54*spinSeed));
  float phase=clamp(age+(coord.x-.5)*span*drSeed.y,.0,1.);
  float lane=fract(floor(t)/drClock.w);
  vec2 texel=vec2(lane+(.5+phase*64.)/(65.*drClock.w),drSeed.z);
  vec4 point=read_drPaths(texel,0.);
  float speed=length(point.zw);
  vec2 perp=vec2(-point.w,point.z)/max(.032,speed);
  float size=drSeed.w*(.51+.49*smoothstep(.0,.23,phase))*(1.-.33*old);
  vec2 pos=point.xy+perp*drClock.yz*((coord.y*2.-1.)*size);
  float life=smoothstep(.0,.092,age)*(1.-smoothstep(.42,.99,age));
  // Release several neighbouring trails together. A cluster retains
  // its source strength as it separates, travels and curls back.
  float born=drClock.x-age/drSeed.y;
  vec2 origin=read_drPaths(vec2(lane+.5/(65.*drClock.w),drSeed.z),0.).xy;
  float release=sin(2.984513021*born+origin.x*31.+origin.y*24.);
  float beat=sin(1.462585913*born+origin.y*49.-origin.x*13.);
  float pulse=.39+.61*smoothstep(-1.08,.87,release+.77*beat);
  float sway=sin(1.790707812*drClock.x+point.y*39.+point.x*28.);
  pos+=perp*drClock.yz*(.009*life*sway*age);
  float breakup=1.-old*(.17+.59*(.5+.5*sin(drSeed.x*136.1+born*.41887902)));
  float opacity=life*pulse*breakup*smoothstep(.028,.102,speed);
  if(drTouch.x>.5){
    vec2 world=drArea.xy+(pos*.5+vec2(.5))*drArea.zw;
    if(drTouch.z>.5){
      vec4 left=read_drContact(pos*.5+vec2(.5),0.);
      world+=left.xy*drTouch.y;
      opacity*=1.-.82*left.w;
    }
    ${Array.from({length:contactLimit},(_,i)=>'world=drPart(world,drBody'+i+',drMove'+i+');').join('\n    ')}
    pos=(world-drArea.xy)/drArea.zw*2.-vec2(1.);
  }
  return vec4(pos,opacity,drSeed.x);
}
`
export const inkInputs={drMask:'vec4'}
export const inkImages={drNoise:'map',drCells:'map'}
export const driftFragment=/* glsl */`
vec4 drInk(vec2 coord){
  vec2 q=coord*2.-vec2(1.);
  float seed=drMask.w;
  vec2 offset=vec2(seed*1.7,seed*25.1);
  vec2 uv=coord*vec2(.389,.153)+offset;
  float tuft=read_drNoise(uv,.72).a;
  float grain=read_drNoise(uv*2.56,1.2).a;
  float taper=1.-q.x*q.x;
  float lateral=q.y+(tuft-.5)*.57;
  float body=taper-lateral*lateral*1.56;
  float rough=body*.60+1.02*(tuft-.5)+.57*(grain-.5);
  float soft=smoothstep(-.07,.83,body)*smoothstep(.0,.35,taper);
  float fringe=smoothstep(.18,.66,rough)*soft;
  vec4 cells=read_drCells(uv*.82,1.32);
  float flecks=1.-cells.r*1.35+cells.g*.86+(cells.b-.5)*.33;
  return vec4(drMask.z*vec2(fringe*flecks, .37*soft),.0,1.);
}
`
function glMaterial(uniforms){
  const read=k=>'uniform sampler2D '+k+'; vec4 read_'+k+'(vec2 p,float m){return textureLod('+k+',p,m);}'
  return new ShaderMaterial({uniforms,
    vertexShader:['attribute vec4 drSeed; varying vec4 drMask;',
      ...Object.keys(driftInputs).filter(k=>k!=='drSeed').map(k=>'uniform vec4 '+k+';'),
      read('drPaths'),read('drContact'),driftVertex,
      'void main(){vec4 pose=drPosition(uv);drMask=vec4(uv,pose.zw);gl_Position=vec4(pose.xy,0.,1.);}'].join('\n'),
    fragmentShader:['varying vec4 drMask;',read('drNoise'),read('drCells'),driftFragment,
      'void main(){gl_FragColor=drInk(drMask.xy);}'].join('\n')})
}

// touch = {contacts, field} or null. lag: seconds of contact momentum
// applied as a displacement of the baked packets.
export function createFoamDrift(native,refs,cfg,seed,wake,touch=null,lag=.55){
  const {field,bank,flow,current}=cfg
  const baked=foamPaths({field,bank,flow,current,wake,count:cfg.foamDrift,seed})
  if(!baked)return null
  const {paths,seeds,count,cycles}=baked
  const w=field.maxX-field.minX,h=field.maxZ-field.minZ
  const size=cfg.foamDrift<=1024?1024:2048
  const width=Math.max(16,Math.round(size*w/Math.max(w,h)))
  const height=Math.max(16,Math.round(size*h/Math.max(w,h)))
  const pixels=new Uint16Array(paths.length)
  for(let k=0;k<paths.length;k+=4){
    pixels[k]=DataUtils.toHalfFloat((paths[k]-field.minX)*2/w-1)
    pixels[k+1]=DataUtils.toHalfFloat((paths[k+1]-field.minZ)*2/h-1)
    pixels[k+2]=DataUtils.toHalfFloat(paths[k+2])
    pixels[k+3]=DataUtils.toHalfFloat(paths[k+3])
  }
  for(let k=1;k<seeds.length;k+=4)seeds[k]=1/seeds[k]
  const atlas=new DataTexture(pixels,(pathSteps+1)*cycles,count)
  atlas.type=HalfFloatType
  atlas.minFilter=atlas.magFilter=LinearFilter
  atlas.needsUpdate=true
  atlas.name='WateryJS foam paths'
  const fieldTarget=new RenderTarget(width,height,{format:RGFormat,depthBuffer:false,
    minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,generateMipmaps:true})
  fieldTarget.texture.name='WateryJS foam density and wake'
  const clock=new Vector4(0,2/w,2/h,cycles)
  const uniforms={drClock:{value:clock},drPaths:{value:atlas},drNoise:refs.waNoise,drCells:refs.waBubbles,drContact:{value:atlas}}
  for(const key of Object.keys(driftInputs))if(key!=='drSeed'&&key!=='drClock')uniforms[key]={value:new Vector4()}
  uniforms.drArea.value.set(field.minX,field.minZ,w,h)
  const bodies=Array.from({length:contactLimit},(_,i)=>[uniforms['drBody'+i].value,uniforms['drMove'+i].value])
  let touched=false
  const strip=new PlaneGeometry(1,1,6,1)
  const geometry=new InstancedBufferGeometry()
  geometry.setIndex(strip.index)
  geometry.setAttribute('position',strip.attributes.position)
  geometry.setAttribute('uv',strip.attributes.uv)
  geometry.setAttribute('drSeed',new InstancedBufferAttribute(seeds,4))
  geometry.instanceCount=count
  const material=native?native.driftMaterial(uniforms):glMaterial(uniforms)
  Object.assign(material,{transparent:true,blending:CustomBlending,blendSrc:OneFactor,blendDst:OneFactor,blendEquation:AddEquation,depthWrite:false,depthTest:false,
    side:DoubleSide,forceSinglePass:true,toneMapped:false})
  const mesh=new Mesh(geometry,material)
  mesh.frustumCulled=false
  if(native)mesh.onBeforeRender=material.userData.sync
  const scene=new Scene()
  scene.background=new Color(0)
  scene.add(mesh)
  let last,lastFlow
  return {
    density:width/w,count,
    // flowSeconds: the parcel clock (stands still with a gated stream).
    project(renderer,camera,seconds,flowSeconds=seconds){
      const live=!!touch?.contacts.live,running=!!touch?.field?.running
      if(seconds!==last||flowSeconds!==lastFlow||live||running||touched){
        lastFlow=flowSeconds
        const any=live&&touch.contacts.state(seconds)>0
        uniforms.drTouch.value.set(any||running?1:0,lag,running?1:0,0)
        uniforms.drContact.value=running?touch.field.texture:atlas
        for(let i=0;i<contactLimit;i++){
          if(any){
            bodies[i][0].fromArray(touch.contacts.body,4*i)
            bodies[i][1].fromArray(touch.contacts.move,4*i)
          }else bodies[i][1].w=0
        }
        touched=any||running
        clock.x=flowSeconds%1800
        renderer.setRenderTarget(fieldTarget)
        renderer.render(scene,camera)
        last=seconds
      }
      return fieldTarget.texture
    },
    dispose(){fieldTarget.dispose();atlas.dispose();geometry.dispose();material.dispose()}
  }
}
