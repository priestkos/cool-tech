import {Group,Vector3,Vector4} from 'three'
import {createWaterGrain} from '../microstructure.js'
import {fractureGraph,edgeResponse} from './fracture.js'
import {icePlanes,inclusions,liveCuts} from './inclusions.js'
import {createIceSheet} from './sheet.js'
import {makeIceMaterials} from './optics.js'

export {iceColumn,thermalStep,winterGrid,winterWeather} from './thermal.js'
export {fractureGraph,edgeResponse,shardPose} from './fracture.js'
export {createIceSheet} from './sheet.js'
export {createIceLeadGeometry} from './lead.js'
export {createIceContact} from './contact.js'
export {createGlacier} from './glacier.js'
export {createIceMaterial,dressIce} from './solid.js'
export {createIceView} from './view.js'
export {createIcicles,planIcicles,iceCrust} from './icicles.js'
export {createPackIce} from './pack.js'
export {createCascadeIce} from './cascade.js'

// An independent, movable free-edge patch. The host owns the scene, clock,
// animation, impact source and water pass. No DOM or hidden frame loop.
export async function createIceEdge({renderer,seed=6138,thickness=.016,x=0,z=0,level=0,yaw=0}={}){
  if(![seed,thickness,x,z,level,yaw].every(Number.isFinite)||thickness<=0)
    throw RangeError('Expected finite pose and positive ice thickness')
  const gpu=!!renderer?.isWebGPURenderer
  const graph=fractureGraph(seed),object=new Group(),eye=new Vector3()
  object.position.set(x,level,z);object.rotation.y=yaw
  const u={eye:{value:eye},clock:{value:new Vector4()},foot:{value:new Vector4(9,9,9,0)},
    strike:{value:new Vector4()},
    style:{value:new Vector4(thickness,0,1.47,1)},grain:{value:createWaterGrain(seed)},
    fault:{value:icePlanes(seed)},air:{value:inclusions(seed)},cuts:{value:liveCuts(graph,seed)}}
  const materials=await makeIceMaterials(gpu,u)
  const sheet=createIceSheet(graph,materials.frozen,thickness)
  object.add(sheet.mesh)
  const local=new Vector3()
  let contact=null,now=0,state,disposed=false,version=0
  function alive(){if(disposed)throw Error('Ice disposed')}
  function apply(response) {
    state=response
    const p=contact?.point
    if(p)u.strike.value.set(p.x,p.z,p.x,p.z)
    else u.strike.value.set(-.056,.004,.009,.001)
    u.clock.value.set(response.t,Math.max(-2,response.age),response.wave,response.opened>0?Math.max(-2,response.t-response.detach-.11):-2)
    sheet.update(response)
    return state
  }
  function update(seconds){
    alive()
    if(!Number.isFinite(seconds))throw RangeError('Invalid ice time')
    if(state&&now===seconds)return state
    now=seconds
    return apply(edgeResponse(seconds,contact??{force:0,thickness}))
  }
  // Point loads follow the world-space contact into the local fracture
  // graph. Omitting both coordinates uses the original heel-to-toe load.
  function load({at=now,x,z,force=1,roll=.47,duration=2.36,held=false}={}){
    alive()
    if(![at,force,roll,duration].every(Number.isFinite)||typeof held!=='boolean'||force<0||roll<.28||duration<0)
      throw RangeError('Invalid edge load')
    if(contact&&(state?.opened>0||state?.release<=now+.106))return false
    let point=null
    if(x!==undefined||z!==undefined){
      if(!Number.isFinite(x)||!Number.isFinite(z))throw RangeError('Expected world-space load position')
      object.worldToLocal(local.set(x,object.position.y,z))
      const q=sheet.interval(local.x,local.z)
      if(!q.covered||q.piece==='plate')return false
      point={x:local.x,z:local.z,piece:q.piece}
    }
    contact={at,force,thickness,heel:at,toe:at+roll,detach:held?Infinity:at+duration,point}
    state=null;version++
    update(now)
    return true
  }
  function release(at=now){
    alive()
    if(!Number.isFinite(at))throw RangeError('Invalid release time')
    if(contact&&at<contact.detach){contact.detach=Math.max(contact.at,at);state=null;update(now)}
  }
  function reset(){
    alive()
    contact=null;state=null;version++
    u.foot.value.set(9,9,9,0)
    return update(0)
  }
  function view(camera){
    alive()
    camera.getWorldPosition(eye)
    object.worldToLocal(eye)
  }
  sheet.mesh.onBeforeRender=(renderer,scene,camera)=>view(camera)
  function query(worldX,worldZ,out={},seconds=now){
    if(![worldX,worldZ].every(Number.isFinite))throw RangeError('Invalid ice probe')
    update(seconds)
    object.worldToLocal(local.set(worldX,object.position.y,worldZ))
    sheet.interval(local.x,local.z,out)
    if(out.covered){
      out.top=object.localToWorld(local.set(local.x,out.top,local.z)).y
      out.bottom=object.localToWorld(local.set(0,out.bottom,0)).y
    }
    out.material=out.covered?'ice':'water'
    return out
  }
  function events(from,to,emit) {
    alive()
    if(!contact||!state)return
    for(const kind of ['split','release']){
      const at=state[kind]
      if(at>from&&at<=to)emit({kind,at,version,force:contact.force})
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true;object.removeFromParent();sheet.dispose()
    for(const m of Object.values(materials))m.dispose()
    for(const key of ['grain','fault','air','cuts'])u[key].value.dispose()
  }
  reset()
  return {object,mesh:sheet.mesh,materials,uniforms:u,view,load,release,reset,update,query,events,dispose,
    get state(){return state},get version(){return version},get time(){return now}}
}
