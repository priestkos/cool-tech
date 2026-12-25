import {createWaterSound} from '../../src/sound.js'
import * as T from 'three'
import {randomStream} from '../../src/ice/fracture.js'

// A little scraped-up frost on the stable part of the ice. Keep it
// entirely outside the cut so a departing piece cannot leave snow aloft.
export function windCrust(seed,thickness) {
  const rand=randomStream(seed+911)
  const g=new T.IcosahedronGeometry(1,0)
  const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.98})
  const mesh=new T.InstancedMesh(g,material,3800)
  const dummy=new T.Object3D(),c=new T.Color()
  let k=0
  for(const [x,z,r] of [[-.286,.11,.08],[.206,.183,.059],[.299,.133,.05],[-.273,-.175,.081],[-.354,.006,.062],[-.078,-.197,.038]]) {
    for(let i=0;i<34;i++){
      const angle=rand()*Math.PI*2,spread=r*rand()**.79
      const u=x+spread*Math.cos(angle),v=z+spread*Math.sin(angle)*.63
      for(let j=0;j<18;j++){
        const w=.018*rand()**1.25
        const a=u+w*(rand()*2-1),b=v+w*(rand()*2-1)
        if(a>-.236&&a<.154||b<.119&&a>-.29&&b>-.125)continue
        const s=(.0003+.00192*rand()**2)*(.73+.64*(1-w/.018))
        dummy.scale.set(1.7*s,s,.97*s)
        dummy.position.set(a,thickness*.231+.00033*(.8+rand())+s*.41,b)
        dummy.rotation.set(2*rand(),3*rand(),rand())
        dummy.updateMatrix()
        mesh.setMatrixAt(k,dummy.matrix)
        const shade=.28+.38*rand()
        mesh.setColorAt(k,c.setRGB(shade*.79,shade*.9,shade*1.1))
        k++
      }
    }
  }
  mesh.count=k
  mesh.name='Powder drift'
  mesh.receiveShadow=true
  return {mesh,dispose(){mesh.dispose();g.dispose();material.dispose()}}
}

// The interactive host owns the audio gesture and the context. Crack times
// and transients come from the same public APIs as offline playback.
export function iceSounds(seed,edge){
  let context,sound,armed=false,last=0,opening
  async function toggle(){
    if(!context)context=new AudioContext()
    armed=!armed
    if(armed){
      await context.resume()
      opening??=createWaterSound(context,{seed,current:0,wind:.03,rain:0,gain:.62})
      sound=await opening
    }else await context.suspend()
    return armed
  }
  function update(state,run){
    if(armed&&sound&&run&&state.t>last&&state.t-last<.12)
      edge.events(last,state.t,e=>sound.disturb(Math.min(1,e.force*.94),0,e.kind))
    last=state.t
  }
  return {toggle,update,dispose(){sound?.dispose();context?.close()}}
}
