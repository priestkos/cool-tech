// A cove with a calving glacier in late, low sun.
import * as T from 'three'
import {createGlacier} from '../../src/ice/glacier.js'
import {createOpenSea} from '../../src/offshore/index.js'
import {skyRadiance} from '../../src/offshore/ocean-shader.js'
import {displayed} from '../grade.js'
import {noise,smooth} from '../seed.js'
import {createLand} from './land.js'

const shots={
  front:{eye:[84,2.8,84],to:[-40,25,-4],fov:60},
  far:{eye:[250,64,560],to:[-40,58,-160],fov:46},
  calve:{eye:[58,7,148],to:[-16,21,0],fov:46},
  berg:{eye:null,fov:46}
}
// ?eye=x,y,z,x,y,z places the camera by hand.
export async function build({r,scene,camera,params,seed,inputs,quality}){
  const gpu=!!r.isWebGPURenderer
  const sunlight=[1,.70,.43],sun=[-.80,.34,.42],optics={calm:1,fog:.00021,sun,sunlight,intensity:1.9,
    horizon:[.95,.70,.62,5.2],zenith:[.085,.20,.49,.55],volume:[.003,.068,.112],density:.8}
  const sea=await createOpenSea({renderer:r,seed,optics,scene:true,physicsGrid:64,windGain:.34,swellGain:.16,
    grid:{step:.3,growth:.034}})
  const glacier=await createGlacier({renderer:r,seed,sea,detail:Number(params.get('detail'))||(quality?.level===2?1.15:.7),events:[{at:5,where:-18,size:.9},{at:42,where:-104,size:.6},{at:80,where:52,size:.7}]})
  const land=await createLand(glacier.front,{gpu,seed:seed%7})
  scene.add(sea.object,land.mesh,glacier.object)
  const direction=new T.Vector3(...sun).normalize()
  const key=new T.DirectionalLight(new T.Color(...sunlight),3.9)
  key.position.copy(direction).multiplyScalar(900).add(new T.Vector3(0,30,-40))
  key.target.position.set(0,30,-40)
  key.castShadow=true
  key.shadow.mapSize.set(4096,4096)
  Object.assign(key.shadow.camera,{left:-430,right:430,top:210,bottom:-210,near:100,far:1700})
  key.shadow.bias=-.0004;key.shadow.normalBias=.5
  key.shadow.autoUpdate=false;key.shadow.needsUpdate=true
  const fill=new T.HemisphereLight(new T.Color(.42,.62,1),new T.Color(.16,.32,.48),1.7)
  scene.add(key,key.target,fill)
  const fogAt=d=>skyRadiance([d.x,.02,d.z],{horizon:optics.horizon,zenith:optics.zenith,light:[...sunlight,1],sun:direction.toArray()})
  scene.fog=new T.FogExp2(0xffffff,.00036)
  camera.near=.4;camera.far=7000
  const given=params.get('eye')?.split(',').map(Number),own=given?.length===6&&given.every(Number.isFinite)?{eye:given.slice(0,3),to:given.slice(3),fov:50}:null
  const eye=new T.Vector3(),to=new T.Vector3(),look=new T.Vector3(),offset=new T.Vector3(),ball=new T.Spherical()
  const loop=27,skip=[land.mesh,glacier.object.getObjectByName('Glacier field'),glacier.object.getObjectByName('Glacier core')]
  let freeze=Math.max(0,Math.min(1,Number(params.get('freeze'))||0))
  function draw(t,dt,view){
    if(view==='calve')t%=loop
    const s=own??shots[view]??shots.front
    if(!s.eye){
      const b=glacier.bergs[1]??glacier.bergs[0]
      to.set(b.x,1.5,b.z);eye.set(b.x+b.length*.75,5.2,b.z+b.length*1.15)
    }else{eye.fromArray(s.eye);to.fromArray(s.to)}
    offset.subVectors(eye,to);ball.setFromVector3(offset)
    ball.theta+=inputs.yaw;ball.phi=Math.max(.15,Math.min(1.75,ball.phi-inputs.pitch));ball.radius*=inputs.zoom
    eye.setFromSpherical(ball).add(to)
    camera.fov=s.fov
    if(inputs.keys.has('ArrowUp'))freeze=Math.min(1,freeze+.2*dt)
    if(inputs.keys.has('ArrowDown'))freeze=Math.max(0,freeze-.2*dt)
    // Ice on the water takes the wind out of it.
    sea.set({wind:.34*(1-.8*freeze),swell:.16*(1-.5*freeze)})
    sea.advance(t)
    eye.y=Math.max(eye.y,sea.heightAt(eye.x,eye.z,t)+.9)
    camera.position.copy(eye);camera.lookAt(to);camera.updateProjectionMatrix();camera.updateMatrixWorld()
    if(glacier.update(t,{camera,freeze}))key.shadow.needsUpdate=true
    sea.update(camera,t)
    look.subVectors(to,eye).setY(0).normalize()
    const haze=fogAt(look)
    // Air between here and the rock is in shade: cooler than the far horizon.
    haze.forEach((v,i)=>{haze[i]=v*.45+[.40,.52,.74][i]*.55})
    scene.fog.color.setRGB(...haze);scene.fog.density=.00036
    glacier.simple(true)
    sea.capture(scene,camera,{skip})
    glacier.simple(false)
    // WebGL 2 adds fog behind the tone mapping on the way to the screen.
    // Blended there, air lifts dark rock less, so it has to be denser.
    if(!gpu)scene.fog.density=.00052
    if(!gpu)scene.fog.color.setRGB(...displayed(haze,r.toneMappingExposure))
    r.render(scene,camera)
  }
  return {water:sea,glacier,draw,hint:'↑ / ↓ freeze and melt · Drag to orbit · Scroll to zoom',timeline:{duration:view=>view==='calve'?loop:0,loop:()=>true},proof:()=>({study:'glacier',...glacier.stats,renderer:sea.stats.renderer}),
    dispose(){glacier.dispose();land.dispose();sea.dispose();key.shadow.dispose();scene.remove(key,key.target,fill,land.mesh);scene.fog=null}}
}
