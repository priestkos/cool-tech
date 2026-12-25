import * as T from 'three'
import {createIceEdge,createIceLeadGeometry} from '../../src/ice/index.js'
import {winterLake,winterSky} from './winter.js'
import {iceSounds,windCrust} from './contact.js'
import {createBoot} from './boot.js'
import {heelStrike,toeStrike} from './stride.js'

const shots={
  step:[.029,.471,.55, -.029,.013,0, 31],
  edge:[.296,.111,.254, -.004,.008,.021, 27],
  top:[.415,.77,.219, -.119,0,.001, 34],
  crystal:[-.667,.379,.429, -.682,.001,.053, 33],
  below:[.106,-.179,.215, -.059,.0,-.015, 47],
  lake:[.78,3.51,2.77, .97,0,.03, 32]
}
export async function build({r,scene,camera,params,seed,inputs}) {
  const gpu=!!r.isWebGPURenderer
  const water={stats:{renderer:gpu?'webgpu':'webgl2'}}
  const thickness=T.MathUtils.clamp(Number(params.get('ice')??16)*.001,.008,.075)
  const force=T.MathUtils.clamp(Number(params.get('force')??1),0,1.95)
  const edge=await createIceEdge({renderer:r,seed,thickness})
  const {materials,uniforms:u}=edge
  let engaged=false
  const boot=createBoot(seed),crust=windCrust(seed,thickness),audio=iceSounds(seed,edge)
  scene.add(crust.mesh)
  const lake=new T.Mesh(createIceLeadGeometry(),materials.liquid)
  lake.name='Open lead'
  const season=winterLake(materials.frozen,seed),dome=winterSky()
  scene.add(edge.object,boot.actor,lake,dome,season.mesh)
  const sun=new T.DirectionalLight(0xffdcab,4.3)
  sun.position.set(.84,1.1,-.53)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{top:.61,bottom:-.61,left:-.61,right:.61,near:.04,far:3.1})
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.00045;sun.shadow.bias=-.00015
  const sky=new T.HemisphereLight(0xc4dcff,0x93c0e4,1.6)
  const fill=new T.DirectionalLight(0xdfedff,1.2)
  fill.position.set(-.3,.51,.88)
  scene.add(sun,sky,fill)
  let state,view,coverage=0
  const direction=new T.Vector3(),aim=new T.Vector3(),sph=new T.Spherical()
  function frame(name){
    const [x,y,z,tx,ty,tz,fov]=shots[name]
    aim.set(tx,ty,tz)
    sph.setFromVector3(direction.set(x,y,z).sub(aim))
    sph.theta+=inputs.yaw
    sph.phi=T.MathUtils.clamp(sph.phi-inputs.pitch,name==='below'?1.68:.025,name==='below'?3.09:1.482)
    sph.radius*=inputs.zoom*Math.max(1,1.44/camera.aspect)
    if(name==='lake')sph.radius=Math.min(sph.radius,4.8)
    if(name==='crystal')sph.radius=Math.min(sph.radius,1.24)
    camera.position.copy(aim).add(direction.setFromSpherical(sph))
    camera.fov=fov;camera.near=.009
    camera.updateProjectionMatrix();camera.lookAt(aim)
  }
  function draw(t,dt,name){
    view=name
    const isolated=view==='crystal'||view==='lake'
    frame(view)
    if(!isolated&&!engaged){
      edge.load({at:heelStrike,force,roll:toeStrike-heelStrike})
      engaged=true
    }else if(isolated&&engaged){edge.reset();engaged=false}
    state=edge.update(t)
    edge.view(camera)
    u.style.value.set(thickness,view==='crystal'?1:0,1.47,view==='lake'?-1:1)
    season.mesh.visible=view==='lake';edge.object.visible=!season.mesh.visible
    if(view==='lake')coverage=season.update(t%18)
    crust.mesh.visible=!isolated
    audio.update(state,!isolated&&inputs.playing)
    if(isolated){boot.actor.visible=false;u.foot.value.set(9,9,9,0)}
    else boot.update(state,u.foot.value,thickness)
    r.render(scene,camera)
  }
  return {water,draw,hint: 'Drag to orbit · Scroll to zoom · R to replay',
    timeline:{sound:audio.toggle,duration:view=>view==='crystal'?0:view==='lake'?18:4.25,loop:view=>view==='lake',
      rate:(t,view)=>view!=='lake'&&t>.91&&t<2.1?.6:1},
    proof:()=>({study:'freeze',view,value:view==='lake'?coverage*100:state.drop*1000+state.bend*1000,unit:view==='lake'?'%':'mm',stress:state.stress,opened:state.opened}),
    dispose(){
      crust.dispose();audio.dispose();boot.dispose();edge.dispose();sun.shadow.dispose();lake.geometry.dispose();season.dispose();dome.geometry.dispose();dome.material.dispose()
    }}
}
