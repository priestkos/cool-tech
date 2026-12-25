import { DoubleSide, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial } from 'three'
import { waveEncoding } from './spectrum.js'

// A metric surface sampled by the lens, the submerged light pass and a
// camera-centred raster grid. All three use the same phase and units.
export const interfaceInputs=Object.fromEntries(['waEye','waMotion','waClock','waBounds','waMap','waFetch','waTurnA','waTurnB','waOrigin','waGrain',
  'waDrift','waPhase','waTiles','waBandA','waBandB','waDynamics','waOpt','waPort','waBankBounds','waRest'].map(k=>[k,'vec4']))
export const interfaceImages={waAtlas:'array',waField:'map',waHistory:'colour',waBank:'map',waSheet:'colour'}
export const interfaceBody=/* glsl */`
// Periodic, C1-continuous quadratic B-spline through three atlas slices.
vec4 waSample(vec2 p,vec4 frames,float scale,float lod){
  vec2 q=p*scale;
  vec4 a=read_waAtlas(q,frames.x,lod);
  vec4 b=read_waAtlas(q,frames.y,lod);
  vec4 c=read_waAtlas(q,frames.z,lod);
  float u=.5-frames.w;
  float v=.5+frames.w;
  vec4 rays=b+(a-b)*(.5*u*u)+(c-b)*(.5*v*v);
  return (rays*255.-vec4(128.,128.,128.,.0))/vec4(${waveEncoding.slope}.,${waveEncoding.slope}.,1.,${waveEncoding.light}.);
}
vec4 waLocalWeather(vec2 p){
  if(waFetch.z<=.0)return vec4(waMotion.z,waMotion.z,waMotion.w,1.);
  vec2 q=(p-waFetch.xy)*abs(waFetch.zw);
  vec4 w=vec4(.0);
  if(waFetch.w<.0)w=read_waBank(q,.0);
  else w=read_waSheet(q,.0);
  return vec4(w.xy*2.,w.zw);
}
vec4 waWindBand(vec2 p,vec4 frames,float scale,float lod,vec4 turn){
  vec2 anchor=waOrigin.xy;
  if(scale==waTiles.y)anchor=waOrigin.zw;
  if(waFetch.z<=.0)return waSample(p+anchor,frames,scale,lod);
  vec2 q=vec2(turn.x*p.x-turn.y*p.y,turn.y*p.x+turn.x*p.y)+anchor;
  vec4 a=waSample(q,frames,scale,lod);
  vec4 b=waSample(vec2(-q.y,q.x),frames,scale,lod);
  vec2 g=a.xy*turn.z+vec2(b.y,-b.x)*turn.w;
  return vec4(turn.x*g.x+turn.y*g.y,turn.x*g.y-turn.y*g.x,a.zw*turn.z+b.zw*turn.w);
}
vec4 waMoving(vec2 p,vec2 flow,float lod){
  if(dot(flow,flow)<.00001)return waWindBand(p,waBandB,waTiles.y,lod,waTurnB);
  float a=fract(waPhase.y);
  float b=fract(a+.5);
  vec4 u=waWindBand(p-flow*((a-.5)*.81),waBandB,waTiles.y,lod,waTurnB);
  vec4 v=waWindBand(p-flow*((b-.5)*.81),waBandB,waTiles.y,lod,waTurnB);
  float w=abs(2.*a-1.);
  return mix(u,v,w*w*(3.-2.*w));
}
vec4 waSite(vec2 p){
  vec2 q=(p-waBounds.xy)*waBounds.zw;
  vec4 a=read_waField(waMap.xy+clamp(q,vec2(0.),vec2(1.))*(vec2(1.)-2.*waMap.xy),0.);
  return vec4(waMotion.xy+(a.xy*255.-vec2(128.))*(waMap.w*waMap.z/127.),a.z*waMap.w,a.w);
}
// A bank with stones in a current carries a second page below the first:
// static head, its slope and the share of contact foam (stone-head.js).
vec2 waBankPage(vec2 uv,float page){
  if(waRest.x<=.0)return uv;
  return vec2(uv.x,.5*page+clamp(.5*uv.y,waRest.x,.5-waRest.x));
}
vec4 waRestAt(vec2 p){
  if(waRest.x<=.0)return vec4(.0,.0,.0,1.);
  vec2 uv=(p-waBankBounds.xy)*waBankBounds.zw;
  vec2 edges=min(uv,vec2(1.)-uv);
  float cover=smoothstep(.0,.022,min(edges.x,edges.y));
  if(cover<=.0)return vec4(.0,.0,.0,1.);
  vec4 q=read_waBank(waBankPage(uv,1.),0.);
  float t=waClock.x;
  float breath=1.+waRest.w*(.17*sin(2.07345115*t+9.1*p.x-6.3*p.y)+.13*sin(1.31946891*t-5.2*p.x-11.7*p.y)+.08*sin(3.20442451*t+17.3*p.x+4.9*p.y));
  vec3 lift=(q.xyz*255.-vec3(128.))*(breath/127.)*waRest.yzz;
  return mix(vec4(.0,.0,.0,1.),vec4(lift,q.w),cover);
}
vec4 waBeach(vec2 p){
  if(waBankBounds.z<=0.)return vec4(1.,0.,0.,0.);
  vec2 uv=(p-waBankBounds.xy)*waBankBounds.zw;
  vec2 edges=min(uv,vec2(1.)-uv);
  float cover=smoothstep(.0,.022,min(edges.x,edges.y));
  vec4 q=read_waBank(waBankPage(uv,.0),0.);
  return mix(vec4(1.,0.,0.,0.),vec4((q.xyz*255.-vec3(128.))/127.,q.w),cover);
}
float waWash(vec2 p,float d){
  float t=waClock.x;
  float f=sin(3.51858377*t+7.82*d+p.x*1.76-p.y*.57);
  float g=sin(4.71238898*t+11.7*d-p.x*2.15+p.y*1.61);
  return (.66*f+.34*g)*(.005+.019*waLocalWeather(p).x)*waPort.w;
}
// A small speed-dependent drawdown joins the bulge immediately
// upstream of a stone. The surface sampler uses the same metres.
float waHead(vec2 v){
  return .0032-.022*min(.66,dot(v,v));
}
float waWaterY(vec2 p){
  vec2 q=(p-waBounds.xy)*waBounds.zw;
  vec2 edges=min(q,vec2(1.)-q);
  float history=0.;
  if(waDynamics.x>.0)history=read_waHistory(q,0.).x*smoothstep(.0,.04,min(edges.x,edges.y));
  float d=waBeach(p).x;
  vec4 weather=waLocalWeather(p);
  float swell=waWindBand(p-waPhase.zw,waBandA,waTiles.x,0.,waTurnA).z;
  vec4 site=waSite(p);
  vec2 velocity=site.xy;
  float ripple=waMoving(p,velocity,0.).z;
  float gain=1.;
  if(waFetch.z>.0)gain=.19+.9*min(1.47,weather.y);
  float h=(swell*(.00032+.00038*weather.x)+ripple*.00012*gain)*mix(.43,1.,smoothstep(.0,.53,d));
  float wake=waDrift.w*clamp(site.z,.0,1.);
  // The baked head knows bow from lee. The local speed does not, so it
  // only keeps the passing vortices once a head is available.
  float contour=.0;
  if(waRest.x<=.0)contour=1.-smoothstep(.19,.62,d);
  h+=waDrift.z*waHead(velocity)*max(wake,contour)-.0042*wake+waRestAt(p).x;
  float lip=.0036*waPort.w*exp(-abs(d)/.021);
  return waEye.w+history+waOpt.y*(h+lip+waWash(p,d)*(1.-smoothstep(.09,.89,d)));
}
vec4 waGridPoint(vec2 coord){
  vec2 s=coord*2.-vec2(1.);
  vec2 q=s*s;
  vec2 p=waEye.xz+s*(vec2(.21)+q*(vec2(2.4)+q*(vec2(8.)+q*56.)));
  return vec4(p.x,waWaterY(p),p.y,1.);
}
`

// Sunlight follows its own clock. Surface advection and caustics share
// quadratic interpolation without slowing down the local wave solver.
export const sunInputs={waSolar:'vec4',waLightA:'vec4',waLightB:'vec4',waLightC:'vec4'}
export const sunWaves=/* glsl */`
vec4 waLightRipples(vec2 p,vec2 flow,float lod){
  float a=fract(waSolar.y);
  float b=fract(a+.5);
  vec4 u=waWindBand(p-flow*((a-.5)*.81),waLightB,waTiles.y,lod,waTurnB);
  vec4 v=waWindBand(p-flow*((b-.5)*.81),waLightB,waTiles.y,lod,waTurnB);
  float w=abs(2.*a-1.);
  return mix(u,v,w*w*(3.-2.*w));
}
`

// A separate clipped view puts the front glass in world units. The host
// camera, its near distance and the opaque Z buffer remain unchanged.
export function createInterface(native,refs) {
  const view=new PerspectiveCamera()
  const scene=new Scene()
  const material=native ? native.createInterfacePass(refs) : new ShaderMaterial({
    side:DoubleSide, uniforms:refs, toneMapped:false,
    vertexShader:[
      ...Object.keys(interfaceInputs).map(k=>'uniform vec4 '+k+';'),
      ...Object.entries(interfaceImages).map(([k,kind])=>kind==='array' ?
        'uniform highp sampler2DArray '+k+'; vec4 read_'+k+'(vec2 q,float i,float m){return textureLod('+k+',vec3(q,i),m);}' :
        'uniform highp sampler2D '+k+'; vec4 read_'+k+'(vec2 q,float m){return textureLod('+k+',q,m);}'),
      interfaceBody,
      'void main(){gl_Position=projectionMatrix*modelViewMatrix*waGridPoint(uv);}'
    ].join('\n'),fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
  })
  const mesh=new Mesh(new PlaneGeometry(2,2,192,192),material)
  mesh.frustumCulled=false
  if(native)mesh.onBeforeRender=material.userData.sync
  scene.add(mesh)
  return {
    render(renderer,camera,target,port) {
      view.copy(camera,false)
      view._reversedDepth=camera.reversedDepth
      view.matrixAutoUpdate=false
      view.matrixWorldAutoUpdate=true
      view.matrix.copy(camera.matrixWorld)
      view.near=port
      view.updateProjectionMatrix()
      // Preserve custom principal point, jitter, off-axis frustum and zoom.
      for(const i of [0,5,8,9])view.projectionMatrix.elements[i]=camera.projectionMatrix.elements[i]
      view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
      renderer.setRenderTarget(target)
      renderer.render(scene,view)
    },
    dispose(){mesh.geometry.dispose();material.dispose()}
  }
}
