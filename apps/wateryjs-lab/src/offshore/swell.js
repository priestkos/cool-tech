import {
  BackSide,Color,DepthTexture,DoubleSide,Group,HalfFloatType,LinearFilter,Matrix4,Mesh,RenderTarget,ShaderMaterial,
  SphereGeometry,Vector2,Vector3,Vector4
} from 'three'
import {createWaterGrain} from '../microstructure.js'
import {oceanGrid,oceanOptics} from './ocean.js'
import {createOceanSpectrum,foamRunup} from './spectrum.js'
import {createOceanFields} from './fields.js'
import {createOceanProbes} from './probes.js'
import {createWaterMirror} from '../mirror.js'
import {burstKeys,burstSlots,createBursts} from './burst.js'
import {sceneKeys,seaShaders} from './swell-shader.js'
import {createPackField} from '../ice/pack-field.js'

const displays=['final','bands','compression','mip','foam','normal']
const transfer='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const declarations=list=>list.map(n=>'uniform vec4 u_'+n+';').join('\n')
const args=list=>list.map(n=>'u_'+n).join(',')
function glMaterials(uniforms,code,scene){
  const {surface:surfaceKeys,line:lineKeys,shade:shadeKeys,sky:skyKeys}=code.keys
  const u=Object.fromEntries(Object.entries(uniforms).map(([k,value])=>['u_'+k,{value}]))
  const water=new ShaderMaterial({name:'WateryJS sea',uniforms:u,side:DoubleSide,
    vertexShader:`
varying vec3 worldPoint;
varying vec2 worldLabel;
uniform highp sampler2DArray u_tiles;
${declarations(surfaceKeys)}
${code.vertex.glsl}
void main(){
  worldPoint=oceanVertex(position,${args(surfaceKeys)},u_tiles).xyz;
  worldLabel=position.xz+u_gauge.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
}`,fragmentShader:`
varying vec3 worldPoint;
varying vec2 worldLabel;
uniform highp sampler2DArray u_tiles;
uniform sampler2D u_grain;
${scene?'uniform sampler2D u_mirrorMap,u_behind;uniform highp sampler2D u_behindZ;':''}
${uniforms.packMap?'uniform sampler2D u_packMap;':''}
${declarations(shadeKeys)}
${code.shade.glsl}
void main(){
  gl_FragColor=oceanPixel(worldPoint,worldLabel,gl_FrontFacing?1.:-1.,${args(shadeKeys)},u_tiles,u_grain${scene?',u_mirrorMap,u_behind,u_behindZ':''}${uniforms.packMap?',u_packMap':''});
  ${transfer}
}`})
  const sky=new ShaderMaterial({name:'WateryJS sea horizon',uniforms:u,depthWrite:false,side:BackSide,
    vertexShader:`varying vec3 dir;
varying float clearance;
uniform highp sampler2DArray u_tiles;
${declarations(lineKeys)}
${code.line.glsl}
void main(){
  dir=position;
  clearance=seaSensor(dir,${args(lineKeys)},u_tiles);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,
    fragmentShader:`varying vec3 dir;
varying float clearance;
${declarations(skyKeys)}
${code.sky.glsl}
void main(){gl_FragColor=openSky(dir,clearance,${args(skyKeys)});${transfer}}`})
  return {water,sky}
}
async function gpuMaterials(u,code,scene){
  const {surface:surfaceKeys,line:lineKeys,shade:shadeKeys,sky:skyKeys}=code.keys
  const [{NodeMaterial},{positionGeometry,texture,sampler,varying,uniform,wgslFn,frontFacing}]=await Promise.all([import('three/webgpu'),import('three/tsl')])
  const vars=Object.fromEntries([...new Set([...shadeKeys,...lineKeys])].map(k=>[k,uniform(u[k])]))
  const args=keys=>keys.map(k=>vars[k])
  const pair=t=>{const tex=texture(t);return [tex,sampler(tex)]}
  const water=new NodeMaterial()
  water.name='WateryJS sea'
  water.side=DoubleSide;water.fog=false;water.lights=false
  const p=wgslFn(code.vertex.wgsl)(positionGeometry,...args(surfaceKeys),...pair(u.tiles)).toVar()
  water.positionNode=p.xyz
  const label=varying(positionGeometry.xz.add(vars.gauge.xy),'vSwellLabel')
  water.fragmentNode=wgslFn(code.shade.wgsl)(varying(p.xyz,'vSwellPoint'),label,frontFacing.select(1,-1),
    ...args(shadeKeys),...pair(u.tiles),...pair(u.grain),
    ...(scene?[...pair(u.mirrorMap),...pair(u.behind),texture(u.behindZ)]:[]),...(u.packMap?pair(u.packMap):[]))
  const sky=new NodeMaterial()
  sky.side=BackSide;sky.depthWrite=false;sky.fog=false;sky.lights=false
  sky.name='WateryJS sea horizon'
  const clearance=wgslFn(code.line.wgsl)(positionGeometry,...args(lineKeys),...pair(u.tiles))
  sky.fragmentNode=wgslFn(code.sky.wgsl)(varying(positionGeometry,'vSeaDirection'),
    varying(clearance,'vSeaClearance'),...args(skyKeys))
  return {water,sky}
}
/** Camera-centred sea. Add object to a Y-up scene, call update(camera,t)
 * before each draw. The host owns the camera, renderer and lights. */
export async function createOpenSea({renderer,seed=6138,n,backend='auto',spectrum,level=0,optics={},grid={},
  windGain=1,swellGain=1,physicsModes=1536,physicsGrid=0,originXZ=[0,0],debug='final',scene=false,ice=false,signal}={}){
  const gpu=!!renderer?.isWebGPURenderer
  if(!gpu&&!renderer?.isWebGLRenderer)throw TypeError('Expected a Three.js renderer')
  if(!['auto','webgpu','cpu'].includes(backend)||!gpu&&backend==='webgpu')throw RangeError('Unsupported ocean backend')
  if(!Number.isFinite(level)||!Number.isInteger(physicsModes)||physicsModes<1||!Number.isInteger(physicsGrid)||
    ![windGain,swellGain].every(v=>Number.isFinite(v)&&v>=0&&v<=2.5)||!displays.includes(debug)||typeof scene!=='boolean'||typeof ice!=='boolean')
    throw RangeError('Invalid open sea')
  signal?.throwIfAborted()
  if(gpu){
    await renderer.init()
    if(!renderer.backend.isWebGPUBackend)throw TypeError('Use WebGLRenderer for WebGL 2')
  }
  let ox=0,oz=0
  function rebase(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z))throw RangeError('Expected a finite world origin')
    ox=x;oz=z
  }
  rebase(...originXZ)
  const compute=gpu&&backend!=='cpu'
  const s=spectrum?.modes?spectrum:createOceanSpectrum({seed,n:n??(compute?256:64),...spectrum})
  if(typeof s.sample!=='function'||typeof s.rmsError!=='function'||typeof s.encode!=='function')throw TypeError('Expected createOceanSpectrum output')
  // For a few points the harmonic path avoids any CPU grid. A host with
  // hundreds of buoyancy probes can opt into a shared, cropped first band.
  const probes=physicsGrid?createOceanProbes(s,{n:physicsGrid,windGain,swellGain}):null
  const o={...oceanOptics,horizon:[.58,.72,.83,4.7],zenith:[.16,.33,.57,.27],
    volume:[.009,.064,.089],density:1.04,sun:[-.31,.36,-.87],intensity:1.67,fog:.00084,...optics}
  const sun=new Vector3(...o.sun).normalize(),span=s.lengths
  const step=grid.step??.135
  const geometry=oceanGrid({fine:11.5,growth:.052,extent:5800,...grid,step})
  const grain=createWaterGrain(seed^513)
  const object=new Group()
  object.name='WateryJS ocean'
  const v=(...x)=>new Vector4(...x)
  const size=new Vector2(),point=new Vector3(),forward=new Vector3()
  let disposed=false,time=0,tiles,sim,materials,sky,mesh,mirror,target
  const alive=()=>{if(disposed)throw Error('Sea has been disposed')}
  function dispose(){
    if(disposed)return
    disposed=true;object.removeFromParent();object.clear()
    mirror?.dispose();target?.dispose()
    sim?.dispose();tiles?.dispose();grain.dispose();pack?.dispose()
    geometry.dispose();sky?.geometry.dispose();materials?.sky.dispose();materials?.water.dispose()
  }
  const u={gauge:v(0,0,level,s.n),eye:v(),span:v(...span.map(v=>1/v),1/Math.max(.14,s.stats.significantHeight*.4)),
    anchor:v(),fine:v(),sun:v(sun.x,sun.y,sun.z,o.intensity),light:v(...o.sunlight,windGain),
    horizon:v(...o.horizon),zenith:v(...o.zenith),volume:v(...o.volume,o.density),
    time:v(0,displays.indexOf(debug),0,o.fog),lens:v(),cell:v(step,0,0,0),look:v(o.calm,0,0,0),grain}
  const pack=ice?createPackField(level):null
  if(pack)Object.assign(u,pack.uniforms)
  if(scene)for(const k of [...burstKeys,...sceneKeys])u[k]=v()
  const bursts=scene?createBursts(Array.from({length:burstSlots},(_,i)=>[u['burstA'+i],u['burstB'+i]])):null
  try{
    ;({tiles,sim}=await createOceanFields(renderer,s,compute,signal))
    u.tiles=tiles
    signal?.throwIfAborted()
    if(scene){
      target=new RenderTarget(4,4,{type:HalfFloatType,minFilter:LinearFilter,magFilter:LinearFilter,depthTexture:new DepthTexture(4,4)})
      target.texture.name='WateryJS below the sea'
      mirror=createWaterMirror(renderer)
      u.mirrorMap=mirror.texture;u.behind=target.texture;u.behindZ=target.depthTexture
    }
    const code=seaShaders(scene,ice)
    materials=gpu?await gpuMaterials(u,code,scene):glMaterials(u,code,scene)
    mesh=new Mesh(geometry,materials.water)
    sky=new Mesh(new SphereGeometry(1,64,32),materials.sky)
    mesh.frustumCulled=sky.frustumCulled=false;sky.renderOrder=100
    object.add(mesh,sky)
    signal?.throwIfAborted()
  }catch(e){dispose();throw e}
  const sample={},ring={},view=new Matrix4(),clear=new Color()
  function budget(){
    u.cell.y=8*s.rmsError(0,windGain,swellGain)+.12
    return probes?probes.stats().omittedRms:s.rmsError(physicsModes,windGain,swellGain)
  }
  let error=budget()
  function set({wind=windGain,swell=swellGain,debug=displays[u.time.y]}){
    alive()
    if(![wind,swell].every(v=>Number.isFinite(v)&&v>=0&&v<=2.5)||!displays.includes(debug))
      throw RangeError('Invalid sea energy or display')
    windGain=wind;swellGain=swell;u.light.w=wind;u.time.y=displays.indexOf(debug)
    probes?.set({wind,swell})
    error=budget()
  }
  function advance(t){
    alive()
    if(!Number.isFinite(t))throw RangeError('Expected finite elapsed seconds')
    // Foam outlives its crest by a few seconds. After a jump those seconds are
    // run through once, so a sought picture shows the same white water.
    for(const s of foamRunup(sim.time,t,sim.step))sim.update(s,windGain,swellGain)
    sim.update(t,windGain,swellGain)
    bursts?.update(t,ox,oz)
    time=t
  }
  function query(x,z,out={},seconds=time){
    alive()
    if(probes){
      probes.sample(x+ox,z+oz,seconds,out)
      out.x-=ox;out.z-=oz;out.x0-=ox;out.z0-=oz
    }else s.sample(x+ox,z+oz,seconds,out,physicsModes,windGain,swellGain)
    if(bursts){
      if(seconds!==time)bursts.update(seconds,ox,oz)
      bursts.sample(x,z,ring)
      if(seconds!==time)bursts.update(time,ox,oz)
      out.height+=ring.height
    }
    out.body=0;out.bodyId='ocean';out.material='water';out.level=level;out.wet=out.valid=true
    out.surface=level+out.height;out.depth=s.depth+out.height;out.accuracy=probes?'grid':'spectral'
    out.labelX-=ox;out.labelZ-=oz
    return out
  }
  /** Share of the bursts alone in the height, for distant or small bodies. */
  function ringAt(x,z,t=time){
    alive()
    if(!bursts)return 0
    if(t!==time)bursts.update(t,ox,oz)
    bursts.sample(x,z,ring)
    if(t!==time)bursts.update(time,ox,oz)
    return ring.height
  }
  function heightAt(x,z,t=time){
    if(!probes)return query(x,z,sample,t).surface
    alive()
    // The same height without the slopes: a third of the transforms.
    const y=level+probes.heightAt(x+ox,z+oz,t)
    return bursts?y+ringAt(x,z,t):y
  }
  function columnAt(x,y,z,t=time,out={}){
    if(!Number.isFinite(y))throw RangeError('Expected finite height')
    const top=heightAt(x,z,t)
    out.height=top;out.floor=level-s.depth;out.wet=y>=out.floor&&y<top
    out.layers=1;out.ceiling=out.wet?top:Infinity
    out.medium=out.wet?'water':y<out.floor?'ground':'air'
    return out
  }
  function update(camera,t){
    if(!camera?.isPerspectiveCamera)throw TypeError('Expected a perspective camera')
    advance(t)
    camera.getWorldPosition(point)
    const {x,y,z}=point
    const target=renderer.getRenderTarget()
    if(target)size.set(target.width,target.height)
    else renderer.getDrawingBufferSize(size)
    u.eye.set(x,y,z,2/(Math.max(1,size.y)*camera.projectionMatrix.elements[5]))
    u.gauge.x=Math.round((x+ox)/step)*step-ox;u.gauge.y=Math.round((z+oz)/step)*step-oz
    u.anchor.set((ox%span[0])/span[0],(oz%span[0])/span[0],(ox%span[1])/span[1],(oz%span[1])/span[1])
    u.fine.set((ox%span[2])/span[2],(oz%span[2])/span[2],ox%16,oz%16)
    u.time.x=t%400
    u.time.z=y-level
    camera.getWorldDirection(forward)
    u.lens.set(forward.x,forward.y,forward.z,camera.near)
    sky.position.copy(point);sky.scale.setScalar(camera.far*.91)
  }
  /** With `scene`: draw what stands in and above the water for this camera,
   * once below the surface and once mirrored. `skip` lists objects that have no
   * part below the surface. Call it after update(). */
  function capture(host,camera,{scale=.5,skip=[]}={}){
    alive()
    if(!scene)throw Error('Create the sea with scene: true')
    if(!camera?.isPerspectiveCamera||!(scale>0&&scale<=1))throw TypeError('Expected a perspective camera and a scale up to 1')
    const before=renderer.getRenderTarget(),auto=renderer.autoClear,shown=object.visible,hidden=skip.filter(o=>o.visible),alpha=renderer.getClearAlpha(),back=host.background
    renderer.getClearColor(clear)
    if(before)size.set(before.width,before.height)
    else renderer.getDrawingBufferSize(size)
    const w=Math.max(2,Math.round(size.x*scale)),h=Math.max(2,Math.round(size.y*scale))
    camera.updateMatrixWorld()
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const e=view.elements
    u.clipX.set(e[0],e[4],e[8],e[12]);u.clipY.set(e[1],e[5],e[9],e[13]);u.clipW.set(e[3],e[7],e[11],e[15])
    let seen=null
    try{
      object.visible=false;host.background=null
      renderer.setClearColor(0,0);renderer.autoClear=true
      target.setSize(w,h)
      renderer.setRenderTarget(target)
      for(const o of hidden)o.visible=false
      renderer.render(host,camera)
      for(const o of hidden)o.visible=true
      seen=mirror.capture(host,camera,level,w,h)
    }finally{
      for(const o of hidden)o.visible=true
      object.visible=shown;host.background=back
      renderer.setClearColor(clear,alpha);renderer.autoClear=auto
      renderer.setRenderTarget(before)
    }
    u.pane.set(camera.near,camera.far,gpu?-1:1,seen?1:0)
  }
  function burst(event){
    alive()
    if(!scene)throw Error('Create the sea with scene: true')
    return bursts.add(event)
  }
  return {object,mesh,sky,capture,burst,spectrum:s,probes,pack,query,columnAt,heightAt,ringAt,update,advance,set,rebase,dispose,
    get stats(){return {renderer:gpu?'webgpu':'webgl2',waves:compute?'webgpu':'cpu',n:s.n,grids:3,steps:sim.version,time,
      errorRms:error,physicsModes:probes?probes.stats().kept:physicsModes,physicsGrid,
      triangles:geometry.index.count/3,bytes:sim.bytes+s.n*s.n*9*8*4/3,disposed}}}
}
