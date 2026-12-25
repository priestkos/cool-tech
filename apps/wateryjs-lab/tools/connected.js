// Importable host test. Uses only public WateryJS entry points, no lab state.
// A flume above a pond checks that the two intervals at one XZ remain distinct.
import {DirectionalLight,HalfFloatType,HemisphereLight,Spherical,UnsignedByteType,Vector3} from 'three'
import {createBedSurvey,createWater,createWaterNetwork,createSpillway,createCascade,createWaterWeather} from '../src/index.js'
import {horizon} from '../demo/horizon.js'
import {buildSite,poolBed} from './connected-site.js'

export async function build({r,scene,camera,params=new URLSearchParams(),seed=6138,inputs={}}){
  const stage=1.28,start=-1.42,width=2.86
  const stream=t=>.28+.86*Math.exp(-((t%14-2.46)**2)*.75)
  const spillway=createSpillway({seed,start,width,centre:0,stage,
    lip:x=>start+.031*Math.sin(x*5),headAt:t=>network.level('reach',t),tailAt:t=>network.level('lake',t)})
  const islet=(x,z)=>Math.abs(x+2.45)<.64&&Math.abs(z-.49)<.87
  const network=createWaterNetwork({bodies:[
    {id:'reach',minX:-1.43,maxX:1.43,minZ:-10,maxZ:start-.29,level:stage,floor:.935,
      area:6.32,section:width,direction:[0,1],source:stream},
    {id:'lake',minX:-5.5,maxX:5.5,minZ:-4.8,maxZ:6.5,level:0,floor:-1.46,bed:(x,z)=>islet(x,z)?.34:poolBed(x,z),
      section:11,direction:[0,1],source:(t,h)=>-.262-.15*Math.max(0,h)},
    {id:'cistern',minX:2.52,maxX:5.45,minZ:-9,maxZ:-5.28,level:.78,floor:.2},
    {id:'west',minX:-5.5,maxX:-2.9,minZ:-9.2,maxZ:-5.28,level:.49,floor:-.48},
    {id:'empty',minX:6,maxX:8,minZ:-6,maxZ:-4,level:1,floor:1}
  ],links:[{id:'jet',from:'reach',to:'lake',spillway,stations:97}]})
  const weatherField=createWaterWeather({seed,minX:-6,maxX:6,minZ:-11,maxZ:7,
    depthAt:(x,z)=>network.query(x,z).depth,
    roof:(x,z)=>z<start&&Math.abs(x)<1.45?.8:0,
    source:t=>({wind:.31+.29*(stream(t)-.28),gust:.23,rain:.11*Math.max(0,stream(t)-.52),windX:.92,windZ:.31})})
  const sheet=createCascade({spill:spillway,bed:()=>-1.46,local:true,inletFloor:.935,columns:97,rows:54,poolRows:58})
  // Clear late morning over wooded hills. The pool mirrors the same sky.
  const {map,sky}=horizon(scene,'haze',1.05)
  const blocks=[],solid=(x,y,z,w,h,d,tone)=>blocks.push({at:[x,y,z],size:[w,h,d],tone}),dark=.8
  solid(-2.45,-.58,.49,1.28,1.84,1.74,dark)
  for(const s of [-1,1]){
    solid(5.89*s,-.43,.85,.78,2.1,11.3)
    solid(1.55*s,1.14,-5.745,.24,1.02,8.69)
    solid(1.39*s,-.26,-4.55,.45,2.36,.45)
  }
  solid(0,-.48,6.91,12.58,2,.82)
  solid(0,-.49,-5.04,12.54,2,.48)
  solid(0,.82,-5.77,3.04,.23,8.69,dark)
  solid(0,1.21,-10.28,3.25,.78,.56)
  for(const [a,b,z,h] of [[2.52,5.45,-9,.2],[-5.5,-2.9,-9.2,-.48]]){
    const d=-5.28-z,c=(a+b)/2
    solid(c,h-.14,z+d/2,b-a,.28,d)
    for(const side of [a-.11,b+.11])solid(side,.26,z+d/2,.22,1.67,d)
    for(const side of [z-.11,-5.17])solid(c,.26,side,b-a+.44,1.67,.22)
  }
  // Which water wets a face there: its own basin, seen from just outside the face.
  const wetBy=(x,y,z)=>{
    if(y>.82&&Math.abs(x)<1.44&&z>-10.01)return{y:stage,splash:.1}
    if(x>2.5&&x<5.47&&z>-9.02&&z<-5.26)return{y:.78,splash:.05}
    if(x>-5.52&&x<-2.88&&z>-9.22&&z<-5.26)return{y:.49,splash:.05}
    if(Math.abs(x)>5.52||z<-4.82||z>6.52)return null
    return{y:0,splash:.11+.15*Math.exp(-.55*((x/1.6)**2+(z+.7)**2))}
  }
  const site=buildSite(scene,blocks,wetBy,seed)
  const lamp=new DirectionalLight(0xffe9cb,3.1)
  lamp.position.set(6,12,-7);lamp.castShadow=true
  Object.assign(lamp.shadow.camera,{left:-10,right:10,top:10,bottom:-10})
  lamp.shadow.mapSize.set(1024,1024);lamp.shadow.normalBias=.018
  scene.add(lamp,new HemisphereLight(0xbcd6f2,0xa39c92,1.5))
  // Refracted rays that leave the picture find the real floor here. Nothing
  // above the pool surface is in it, so the flume does not roof it over.
  const float=r.isWebGPURenderer||r.extensions.has('EXT_color_buffer_float')
  const survey=createBedSurvey(r,{minX:-5.7,maxX:5.7,minZ:-5,maxZ:6.7,level:.02,depth:1.7,width:1024,
    type:float?HalfFloatType:UnsignedByteType})
  r.shadowMap.needsUpdate=true
  survey.capture(scene)
  const water=await createWater({renderer:r,seed,environment:map,horizon:[.5,.72,.88],sunlight:[1,.9,.72],network,weatherField,sheet,survey,crossing:.16,
    sun:[.37,.79,-.49],density:.29,tint:[.012,.123,.16],wind:.32,intensity:1.4,waves:.36,
    causticSpeed:.18,caustics:.62,backend:params.get('bake')||'auto'})
  const aim=new Vector3(),arm=new Vector3(),sph=new Spherical()
  const views={
    fall:[3,1.12,2.27,0,.49,-.91],
    plan:[6.05,9.96,9.7,0,0,-1.4],
    lower:[.75,.39,-3.35,.3,.13,-.54],
    above:[0,1.75,-5.05,.14,1.27,-1.13],
    dive:[1,0,1.9,-.15,.22,-.92]
  }
  function place(t,view){
    const v=views[view]??views.fall
    network.advance(t)
    aim.set(...v.slice(3))
    arm.set(v[0],v[1],v[2])
    if(view==='dive'){
      arm.y=network.level('lake')+.54*Math.cos(Math.PI*t/4)
      aim.y=arm.y+.14
    }
    sph.setFromVector3(arm.sub(aim))
    sph.theta+=inputs.yaw??0;sph.phi-=inputs.pitch??0;sph.radius*=inputs.zoom??1
    sph.makeSafe()
    camera.position.copy(aim).add(arm.setFromSpherical(sph))
    camera.lookAt(aim)
  }
  function draw(t,dt,view){
    place(t,view)
    water.render(scene,camera,t)
  }
  return {water,network,sheet,weatherField,draw,
    prepare(t,view){place(t,view);return water.prepare(scene,camera,t)},
    proof(){
      const jet=network.port('jet'),balance=network.stats
      if(Math.abs(balance.residual)>1e-8)throw Error('Network volume drift')
      return {study:'connected',value:jet.inFlight,unit:'m³',jet,balance}
    },
    dispose(){water.dispose();survey.dispose();sheet.dispose();weatherField.dispose();lamp.shadow.dispose();site.dispose();map.dispose();sky.geometry.dispose();sky.material.dispose()}
  }
}
