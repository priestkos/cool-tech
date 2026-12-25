import { HalfFloatType, LinearFilter, Mesh, PlaneGeometry, RenderTarget, Scene, ShaderMaterial } from 'three'
import { interfaceBody, interfaceInputs, interfaceImages, sunInputs, sunWaves } from './interface.js'
import { vertexShader } from './pass.js'

// At entry point p a transmitted ray hits p + depth * B(p). A 2D
// differential therefore suffices at every receiver depth. Store B relative
// to still water and the trace and determinant of dB/dp once per wave tick.
export const lightInputs={...interfaceInputs,...sunInputs,waSun:'vec4',waBandC:'vec4',waPool:'vec4'}
export const lightImages=interfaceImages
export const lightBody=interfaceBody+sunWaves+/* glsl */`
vec2 waBend(vec2 p,vec2 flow){
  vec4 weather=waLocalWeather(p);
  float wind=weather.x;
  float agitation=weather.y+weather.z*.34+.47*smoothstep(.22,1.14,length(flow));
  vec2 slope=waWindBand(p-waSolar.zw,waLightA,waTiles.x,.0,waTurnA).xy*(.26+.57*wind);
  slope+=waLightRipples(p,flow,.21).xy*(.49+.76*agitation);
  if(waTiles.z>.0)slope+=waSample(p+waSolar.zw*.13+waGrain.xy,waLightC,waTiles.z,.72).xy*(.086+.12*agitation);
  if(waDynamics.x>.0){
    vec2 uv=(p-waBounds.xy)*waBounds.zw;
    vec2 edge=min(uv,vec2(1.)-uv);
    vec2 dx=vec2(waDynamics.x,.0);
    vec2 dz=vec2(.0,waDynamics.y);
    float x=read_waHistory(uv+dx,.0).x-read_waHistory(uv-dx,.0).x;
    float z=read_waHistory(uv+dz,.0).x-read_waHistory(uv-dz,.0).x;
    slope+=vec2(x,z)*(.5*waDynamics.zw)*smoothstep(.0,.04,min(edge.x,edge.y));
  }
  vec3 n=normalize(vec3(-slope.x*waOpt.y,1.,-slope.y*waOpt.y));
  vec3 ray=refract(-waSun.xyz,n,.7501875);
  return ray.xz/max(.38,-ray.y);
}
vec4 waLightField(vec2 uv){
  vec2 p=waPool.xy+uv/waPool.z;
  float h=max(.016,.85*waPool.w);
  vec2 flow=waSite(p).xy;
  vec2 ax=waBend(p+vec2(h,.0),flow);
  vec2 bx=waBend(p-vec2(h,.0),flow);
  vec2 az=waBend(p+vec2(.0,h),flow);
  vec2 bz=waBend(p-vec2(.0,h),flow);
  vec2 x=(ax-bx)*(.5/h);
  vec2 z=(az-bz)*(.5/h);
  vec3 base=refract(-waSun.xyz,vec3(.0,1.,.0),.7501875);
  vec2 offset=(ax+bx+az+bz)*.25-base.xz/max(.38,-base.y);
  return vec4(offset,x.x+z.y,x.x*z.y-x.y*z.x);
}
`
export function createLightField(native,refs) {
  const target=new RenderTarget(1,1,{type:HalfFloatType,minFilter:LinearFilter,magFilter:LinearFilter,depthBuffer:false})
  target.texture.name='WateryJS refracted sun rays'
  const material=native ? native.createLightPass(refs) : new ShaderMaterial({
    uniforms:refs,depthWrite:false,depthTest:false,vertexShader,toneMapped:false,
    fragmentShader:[
      'varying vec2 waCoord;',
      ...Object.keys(lightInputs).map(k=>'uniform vec4 '+k+';'),
      ...Object.entries(lightImages).map(([k,kind])=>kind==='array' ?
        'uniform highp sampler2DArray '+k+'; vec4 read_'+k+'(vec2 q,float i,float m){return textureLod('+k+',vec3(q,i),m);}' :
        'uniform highp sampler2D '+k+'; vec4 read_'+k+'(vec2 q,float m){return textureLod('+k+',q,m);}'),
      lightBody,'void main(){gl_FragColor=waLightField(waCoord);}'
    ].join('\n')
  })
  const scene=new Scene()
  const mesh=new Mesh(new PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  if(native)mesh.onBeforeRender=material.userData.sync
  scene.add(mesh)
  let lastTime, lastX, lastZ
  return {
    invalidate(){lastTime=undefined},
    project(renderer,camera,seconds,n) {
      // Quantise translation to a texel. Rotating, inspecting and pausing
      // the camera must keep the same sunlight attached to a submerged rock.
      const metres=5.76/n
      const eye=refs.waEye.value
      const x=(Math.round(eye.x/metres)-n*.5)*metres
      const z=(Math.round(eye.z/metres)-n*.5)*metres
      refs.waPool.value.set(x,z,1/5.76,metres)
      if(seconds!==lastTime || lastX!==x || lastZ!==z || target.width!==n){
        target.setSize(n,n)
        renderer.setRenderTarget(target)
        renderer.render(scene,camera)
        lastTime=seconds
        lastX=x
        lastZ=z
      }
      return target.texture
    },
    dispose(){mesh.geometry.dispose();material.dispose();target.dispose()}
  }
}
