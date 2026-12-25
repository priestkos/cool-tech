import {
  Color, DirectionalLight, FogExp2, HemisphereLight, PerspectiveCamera, PointLight, Scene, Vector3
} from 'three'
import { createFireFixture, fixtureNames } from '../src/fixtures.js'
import { createMetalwork, metalworkNames } from '../src/metalwork.js'
import { createLava } from '../src/lava.js'
import { distant } from './horizon.js'
import { eruption } from './eruption.js'
import { chamber } from './cavern.js'
import { district } from './district.js'
import { createThruster, thrusterNames } from '../src/propulsion.js'
import { deckY, makeTestStand } from './flight.js'
import { clamp, smooth } from '../src/math.js'
import { workshop } from '../src/workshop.js'
import { lakeCamp } from './land.js'
import { makeStudio } from './studio.js'
import { findScene } from './catalog.js'

export async function makeStudy({renderer,id,quality='balanced',seed=6138,environment,sceneDepth}) {
  const entry=findScene(id), {stage,shot}=entry, size=shot[3]
  const scene=new Scene()
  scene.name='FireyJS • '+id
  scene.background=new Color(0x070b15)
  scene.environment=environment
  const camera=new PerspectiveCamera(shot[6],1,size*.0015,size*66)
  const target=new Vector3()
  const orbit={yaw:shot[4],pitch:shot[5],zoom:1,pan:0}
  // Keep the flame in the frame and the camera on the habitable side
  // of masonry. The side shot looks across the action.
  const confined=stage==='wall'||stage==='shop'
  const horizontal=stage==='flight'||id==='wall'||id==='dragon'
  let occlusion=0
  function frame() {
    if(confined)orbit.yaw=clamp(orbit.yaw,stage==='shop'?-1.15:-1.22,1.24)
    const {yaw,pitch,zoom,pan}=orbit,dist=size*zoom
    target.fromArray(shot)
    target.y+=pan*size
    if(ignition){
      // In a macro shot the source travels farther than the frame height.
      // Keep the focus plane on the burning end as the fuel is consumed.
      effect.mount.getWorldPosition(tipOffset).sub(ignition)
      const close=1-smooth(.71,1.04,zoom)
      target.addScaledVector(tipOffset,.24+.76*close)
      target.y-=close*(id==='match'?.011:.008)*smooth(.58,.018,effect.state.fuel)
    }
    const aspect=camera.aspect
    const fit=horizontal?clamp(1.42/aspect,1,2.52):clamp(.83/aspect,1,1.51)
    const pull=effect?.front?smooth(.14,.67,effect.state.progress)*.26:0
    const d=dist*fit*(1+occlusion*.8+pull)
    const flat=Math.cos(pitch)*d
    camera.position.set(flat*Math.sin(yaw),Math.sin(pitch)*d,flat*Math.cos(yaw)).add(target)
    if(!['air','volcano'].includes(stage)&&(stage!=='flight'||id==='afterburner'||id==='methalox')){
      camera.position.y=Math.max(camera.position.y,stage==='flight'?-1.026:id==='sconce'?-.931:size*.022)
    }
    if(id==='ash')camera.position.y=Math.max(camera.position.y,effect.clearance(camera.position,target))
    if(stage==='shop')camera.position.x=Math.max(-2.39,camera.position.x)
    if(id==='magma'||id==='lava'){
      const bed=effect.sample(camera.position.x,camera.position.z,terrainSample)
      // Stay above the near rim as the eye moves over the outer ledge.
      const lip=id==='magma'?.34+flat*.332*smooth(3.12,6.14,flat):-Infinity
      camera.position.y=Math.max(camera.position.y,bed.y+size*.073,lip)
    }
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }
  const aperture=id==='ash'?.0023:id==='spark'?.0035:({desk:.0146,shop:.0118,lake:.0058,bench:.0126,wall:.0093,yard:.0096,myth:.0064,forest:.0021,city:.0023,flight:id==='methalox'||id==='afterburner'?.0076:0})[stage]??0
  function focus(){
    return camera.position.distanceTo(target)
  }
  const terrainSample={}
  function view(name='design'){
    orbit.yaw=shot[4]
    orbit.pitch=shot[5]
    orbit.zoom=1
    orbit.pan=0
    if(name==='near'){
      const [zoom,pan]=({
        candle:[.33,.183],match:[.738,.11],lighter:[.51,.138],lamp:[.44,-.056],
        torch:[.51,.127],sconce:[.51,.119],magic:[.72,.05],cast:[.75,-.018],
        magma:[.584,-.019],ash:[.756,-.047],barrel:[.64,.067],stove:[.56,0],dragon:[.718,.013],balloon:[.58,-.031]
      })[id]??[.61,.032]
      orbit.zoom=zoom;orbit.pan=pan
      if(id==='dragon')orbit.yaw=.537
    }
    if(name==='far'){
      orbit.zoom=1.46
      if(id==='ash')orbit.pitch=.416
    }
    if(name==='side')orbit.yaw=({
      sconce:-1.092,stove:-.811,forge:-.878,forging:-1.07,cast:-.69,weld:-.91,
      spark:-.883,match:-.95,lighter:-.98,dragon:-.692,wall:-.913,ash:.94
    })[id]??(orbit.yaw+1.38)
    if(name==='top')orbit.pitch=({
      sconce:1.11,stove:.553,lamp:.731,torch:1.13,candle:1.16,forest:1.18,city:1.12
    })[id]??1.47
    frame()
  }
  const kit=workshop(seed)
  scene.add(kit.object)
  const ambient=new HemisphereLight(0xbcd8ff,0x645040,.48)
  const rim=new DirectionalLight(0x97b1ff,.79)
  rim.position.set(-5,5,-4)
  const fill=new PointLight(0xff923a,1,size*1.35,2)
  fill.position.set(0,shot[1]+size*.029,size*.15)
  scene.add(ambient,rim,fill)
  let gain=.029
  scene.environmentIntensity=.19
  if(stage==='desk'||stage==='bench'||stage==='shop'||stage==='wall'){
    scene.environmentIntensity=stage==='bench'?.46:.39
    gain=stage==='bench'?.004:stage==='desk'?.14:.025
    ambient.intensity=.36
    rim.intensity=1.21
    rim.position.set(-2,3,-2)
    if(id==='lamp'||id==='lighter')scene.environmentIntensity=.59
    if(stage==='desk') {
      rim.intensity=id==='candle'?1.05:1.04
      ambient.intensity=id==='candle'?.55:.29
      if(id==='match'||id==='lighter')gain=.26
      fill.position.set(-.095*size,shot[1]+.067*size,.093*size)
    }
  }
  if(stage==='wall'){
    scene.fog=new FogExp2(0x0d0f18,.104)
    scene.environmentIntensity=.458
    rim.position.set(1.7,3.8,1.63)
    rim.intensity=.816
    ambient.intensity=.47
    gain=id==='stove'?.087:.049
    fill.position.set(-.37,.467,.73)
  }
  if(stage==='shop'){
    scene.environmentIntensity=.415
    scene.fog=new FogExp2(0x211c22,.083)
    rim.intensity=.86
    ambient.intensity=.29
    gain=.006
    const door=new DirectionalLight(0xadc9ff,.83)
    door.position.set(1,2.9,2.6)
    kit.own(door);scene.add(door)
  }
  if(stage==='air'){scene.environmentIntensity=.61;ambient.intensity=.67;gain=.036}
  if(stage==='myth'){
    scene.environmentIntensity=.49
    scene.fog=new FogExp2(0x161324,.346/size)
    ambient.intensity=.31
    rim.position.set(-5.84,4.8,1.93)
    rim.intensity=2.23
    rim.color.setHex(0x788eff)
    if(id==='magic')fill.color.setHex(0x4caeff)
    if(id==='dragon'){fill.position.set(.45,1.18,.44);gain=.145}
  }
  let effect,scenery=()=>{},disposed=false
  // Even the valley preview needs terrain contact across the full
  // depth of the billows. It uses a coarser optical step and tree mesh.
  const clipped=sceneDepth&&(id==='ash'||quality!=='preview'&&(id==='city'||id==='forge'||
    fixtureNames.includes(id)&&id!=='embers'&&id!=='spark'))
  if(!clipped)sceneDepth=null
  try {
    if(fixtureNames.includes(id)) {
      effect=await createFireFixture({renderer,preset:id,quality,seed,sceneDepth,repeat:true,coldStart:!['dragon','balloon'].includes(id)})
      const lakeside=stage==='lake'||id==='torch'||id==='barrel'
      if(lakeside){
        scene.fog=new FogExp2(0x1d283c,.079)
        ambient.intensity=.442
        rim.intensity=.724
      }
      scenery=lakeside ? await lakeCamp(kit,renderer,{fixture:id,quality,sky:stage==='lake'?'lake':'night'}) :
        await makeStudio(kit,renderer,entry)
    } else if(metalworkNames.includes(id)) {
      effect=await createMetalwork({renderer,preset:id,quality,seed,sceneDepth,coldStart:id==='forge'||id==='weld'})
      scenery=await makeStudio(kit,renderer,entry)
    } else if(id==='lava'||id==='magma') {
      effect=await createLava({renderer,preset:id,quality,seed})
      scenery=id==='magma'?await chamber(kit,renderer,quality,seed):await distant(kit,renderer,{name:'ash',lake:false,air:new Color(.069,.049,.062)})
      gain=.003
    } else if(id==='ash') {
      effect=await eruption(kit,renderer,quality,seed,sceneDepth)
      scene.fog=new FogExp2(0x5a5260,.0116)
      ambient.intensity=.697
      rim.color.setHex(0xffdca8)
      rim.position.set(-5.71,7.74,-2.66)
      rim.intensity=2.49
      gain=0
    } else if(id==='forest'||id==='city'){
      effect=await district(kit,renderer,scene,quality,seed,id==='city',sceneDepth)
      ambient.intensity=.91
      rim.intensity=1.44
      gain=0
    } else if(thrusterNames.includes(id)) {
      const space=id==='hall'||id==='vacuum'
      effect=await createThruster({renderer,preset:id,quality,seed,coldStart:true,groundY:space?undefined:deckY})
      effect.object.rotation.z=-Math.PI*.5
      scenery=await makeTestStand(kit,renderer,id,scene,size,effect.fire.object)
      ambient.intensity=space?.23:.3
      rim.intensity=space?3.5:1.54
      rim.position.set(-2,6,-3)
      scene.environmentIntensity=space?.48:.29
      gain=.003
      fill.position.set(-1.16,.94,1.3)
      fill.color.setHex(0xf8d9bf)
    } else throw Error('Unknown study '+id)
    scene.add(effect.object)
  } catch(e) { effect?.dispose();kit.dispose();throw e }
  if(clipped)scene.traverse(item=>{
    if(item.isMesh&&!item.userData.flying&&item.material?.depthWrite&&!item.material.transparent)item.layers.enable(27)
  })
  function geometryKey(){
    if(!clipped)return
    if(id==='ash')return effect.state.obstruction
    if(id==='city'||id==='dragon'||id==='lighter'||id==='forge'||id==='magic')return effect.state.time
    return effect.state.fuel??1
  }
  const ignition=(id==='match'||id==='candle')?effect.mount.getWorldPosition(new Vector3()):null
  const tipOffset=new Vector3()
  // Fuel, hardware and ring stones cast into a local shadow cube.
  // Glass and particles never enter the shadow pass.
  // Cache across flicker and camera moves until the fuel silhouette changes.
  const key=effect.fire?.light
  const bed=id==='campfire'||id==='embers'
  if(bed)fill.position.set(0,id==='campfire'?.416:.159,.062)
  const sourceFill=fill.position.clone()
  let shadowLevel=-1
  const localShadow=quality!=='preview'&&key&&
    ['campfire','brazier','embers','barrel','stove','sconce','torch','lamp','candle','lighter','match','forge'].includes(id)
  if(localShadow){
    const mapSize=quality==='high'?512:256
    key.castShadow=true
    const shadow=key.shadow
    shadow.mapSize.set(mapSize,mapSize)
    shadow.autoUpdate=false
    shadow.camera.near=Math.max(.0005,size*.0022)
    shadow.camera.far=Math.max(.01,key.distance)
    shadow.normalBias=size*.43/mapSize
    shadow.bias=-.00043
    shadow.radius=3.6
    shadow.intensity=stage==='lake'?.672:id==='candle'?.214:stage==='desk'?.61:.74
    const solid=part=>part.isMesh&&(Array.isArray(part.material)||(part.material?.isMeshStandardMaterial||part.material?.isMeshStandardNodeMaterial)&&!part.material.transparent)
    effect.object.traverse(item=>{if(solid(item))item.castShadow=item.receiveShadow=true})
    kit.object.traverse(item=>{if(solid(item))item.receiveShadow=true})
    if(stage==='lake')gain=id==='embers'?.016:id==='campfire'?.077:.047
  }
  function update(seconds) {
    if(disposed)return
    const result=effect.update(seconds)
    frame()
    if(localShadow){
      const swing=id==='lighter'?Math.min(8,Math.floor(30*(effect.fire.state.ignitionAge??effect.fire.state.cutAge??1))):0
      const shape=Math.round((result.fuel??1)*48)+swing*64
      if(shadowLevel!==shape){key.shadow.needsUpdate=true;shadowLevel=shape}
    }
    const fire=effect.fire
    if(key&&fire?.state.palette){
      if(fire.profile.kind==='gas'||fire.profile.kind==='wick'||stage==='flight'||effect.mount){
        fill.color.set(fire.state.palette.light)
      }
    }
    // The pinned key supplies the cached occlusion. Let the softer
    // reflected light travel with the fire's actual centre of emission.
    const pressure=result.radiance??fire?.state.radiance??1
    const centre=fire?.state.center
    if(id==='weld')fill.position.x=(result.progress-.5)*.396
    if(centre){
      const h=fire.profile.height
      const rise=centre.y-(id==='embers'?.071:.237)
      const reach=bed?1.69:1.04
      fill.position.set(sourceFill.x+centre.x*h*reach,
        Math.max(.02,sourceFill.y+rise*h*(bed?.96:.72)),sourceFill.z+centre.z*h*reach)
    }
    fill.intensity=gain*size*size*(result.glow??result.power)*pressure
    scenery(seconds,camera,bed||id==='barrel'?result.glow:result.power,fire?.state.palette,fire?.state.draftX??0,pressure,centre,result.fuel)
    return result
  }
  const source=new Vector3(),tip=new Vector3(),edge=new Vector3()
  const haze={x:0,y:0,dx:0,dy:0,width:0,power:0,time:0,speed:1,invStart:0,invTip:0,radius:0}
  function optics(settings){
    if(!settings.shimmer||!settings.haze||effect.state.power<.01)return
    const fire=effect.fire
    if(!fire)return
    const {profile,object}=fire
    const plume=stage==='flight', small=profile.kind==='wick', jet=profile.kind==='jet'
    object.updateWorldMatrix(true,false)
    const power=clamp(effect.state.power)
    const h=(settings.lava?1.67:id==='gas'?.094:id==='wall'?3.09:profile.height)*(plume?.94:small?1.91:jet?1.21:1.47)
    const start=settings.lava?.4:plume?.018:jet?.11:small?.54:.25
    const x=fire.state.draftX,z=fire.state.draftZ
    const project=(v,a)=>v.set(x*h*a,h*a,z*h*a).applyMatrix4(object.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
    project(source,start)
    project(tip,.78+.22*power)
    if(-source.z<camera.near||-tip.z<camera.near||-source.z>camera.far||-tip.z>camera.far)return
    haze.invStart=-1/source.z
    haze.invTip=-1/tip.z
    source.applyMatrix4(camera.projectionMatrix)
    tip.applyMatrix4(camera.projectionMatrix)
    const w=settings.lava?2.36:id==='gas'?.063:id==='wall'?3.34:profile.width*(small?.53:plume?.27:.49)
    edge.set(0,h*start,0).applyMatrix4(object.matrixWorld)
    const dist=edge.distanceTo(camera.position)
    const width=clamp(w*camera.projectionMatrix.elements[5]/(2*dist),.005,.53)
    const vertical=renderer.isWebGPURenderer?-.5:.5
    haze.x=.5+.5*source.x;haze.y=.5+vertical*source.y
    haze.dx=.5*(tip.x-source.x);haze.dy=vertical*(tip.y-source.y)
    haze.width=width
    haze.radius=w*.71
    haze.power=power*(small?.36:plume?1.21:jet?.94:.81)
    haze.speed=plume?1.52:small?.76:.92
    haze.time=effect.state.time
    return haze
  }
  function resize(w,h,cover=0){
    camera.aspect=w/h
    occlusion=Math.min(.42,cover/h)
    if(cover>0)camera.setViewOffset(w,h,0,occlusion*h*.47,w,h)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
    frame()
  }
  function dispose() {
    if(disposed)return
    disposed=true;effect.dispose();kit.dispose()
    fill.dispose();rim.dispose();ambient.dispose()
    scene.clear()
  }
  return {scene,camera,focus,geometryKey,aperture,entry,effect,orbit,view,update,resize,dispose,optics}
}
