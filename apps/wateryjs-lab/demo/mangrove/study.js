// Mangroves at flood tide: waves from open water lose their height between
// the prop roots, the tide piles up before them and curls away behind.
import { Color, HalfFloatType, Spherical, UnsignedByteType, Vector3 } from 'three'
import { createBedSurvey, createWater } from '../../src/index.js'
import { createSite, area } from './site.js'
import { createFlotsam } from './flotsam.js'
import { createFoam } from './foam.js'
import { createLevel } from './level.js'

const views={
  edge:[-3.2,1.42,3.2,-.75,-.12,-.6],
  roots:[.62,.23,1.42,-.95,.08,.42],
  above:[-1.75,2.6,.95,.02,-.1,-.12]
}
// The solver, the foam it carries and the weather look back this far.
const memory=5
const waves=1.9
// What a ray finds at the horizon: trunks in haze, or over the open side the
// mirrored sky. A wrong tone draws flakes between the trees in one case and
// dotted lines along distant crests in the other.
const shade=[.165,.23,.235],sea=[.255,.345,.33]

export async function build({r,scene,camera,params,seed,inputs,quality}){
  const site=createSite(scene,seed)
  // The reflected camera clips the dome at the water. Below that edge it would
  // see black, and every distant crest would get a dark dotted rim.
  scene.background=new Color(...sea)
  const small=innerWidth<700
  const float=r.isWebGPURenderer||r.extensions.has('EXT_color_buffer_float')
  const lighting=level=>({
    lightField:float?level===2?640:small||level===0?256:384:0,
    mirror:level===2?.42:small||level===0?.16:.22
  })
  const size=quality?.level===2?1280:768
  const survey=createBedSurvey(r,{...area,width:size,height:size,type:float?HalfFloatType:UnsignedByteType}).capture(scene)
  const water=await createWater({renderer:r,seed,detail:true,backend:params.get('bake')??'auto',
    field:site.field,bank:site.bank,weatherField:site.weather,survey,
    dynamics:float?small?320:448:0,...lighting(quality?.level),crossing:.105,
    // Rays that leave the mirrored picture end here. Those off the back of a
    // crest point at or below the horizon, see seaward(). The steep ones meet
    // the canopy.
    sun:site.sun,sunlight:[1,.88,.64],horizon:[...shade],zenith:[.045,.1,.13],
    density:2.1,tint:[.086,.118,.058],haze:.006,caustics:1,directShare:.7,
    waves,surfaceSpeed:.62,causticSpeed:.24,shoreFoam:.22,runup:.4,sediment:.4,
    debug:params.get('debug')??'final'})
  const level=createLevel({water,site,waves})
  const flotsam=createFlotsam({level,water,site,seed})
  scene.add(flotsam.object)
  const foam=createFoam({level,water,site,seed,wood:site.wood})
  camera.fov=46
  camera.updateProjectionMatrix()
  const aim=new Vector3(),arm=new Vector3(),sph=new Spherical()
  let last=null
  function place(view){
    const p=views[view]??views.edge
    aim.set(p[3],p[4],p[5])
    sph.setFromVector3(arm.set(p[0],p[1],p[2]).sub(aim))
    sph.theta+=inputs.yaw;sph.phi-=inputs.pitch;sph.radius*=inputs.zoom*(camera.aspect<.85?1.16:1)
    sph.makeSafe()
    camera.position.copy(aim).add(arm.setFromSpherical(sph))
    // Stay dry, and below the leaves.
    camera.position.y=Math.min(2.75,Math.max(.17,camera.position.y))
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    seaward()
  }
  let side=-1
  function seaward(){
    const s=Math.max(0,Math.min(1,camera.matrixWorld.elements[8]/.7)),share=s*s*(3-2*s)
    if(share===side)return
    side=share
    water.set({horizon:shade.map((c,i)=>c+(sea[i]-c)*share)})
  }
  // A jump in time replays the last seconds, so the picture depends on the
  // time alone and not on the way there.
  function settle(t){
    if(last===null||t<last||t-last>.1){
      water.clear()
      for(let k=Math.round(60*Math.min(memory,t));k>0;k--)water.advance(t-k/60)
    }
    last=t
  }
  function draw(t,dt,view){
    settle(t)
    place(view)
    level.begin(t)
    flotsam.update(t)
    water.render(scene,camera,t)
    foam.update(t,camera)
    foam.render(r,camera)
  }
  return {water,site,draw,
    setQuality(level){water.set(lighting(level))},
    prepare(t,view){place(view);return water.prepare(scene,camera,t)},
    reset(){last=null},
    proof(){
      const open=site.thicket.transmission(area.minX,0),inner=site.thicket.transmission(3.9,-.9)
      return {study:'mangrove',value:inner/open,unit:'wave height, inner / open water',roots:site.sections.length}
    },
    dispose(){water.dispose();survey.dispose();flotsam.dispose();foam.dispose();site.dispose()}}
}
