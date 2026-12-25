import {Mesh,MeshStandardMaterial,SphereGeometry} from 'three'
import {createWaterInteractions,createBuoyancy} from '../src/index.js'

// Two pressure probes, or a four-station hull in the lake. Only their poses
// are scripted. Waves, suspended sediment and sound all use engine contacts.
export function wadeStudy(scene,water,{site,spray,listener}){
  const boat=site.lake
  const mesh=new SphereGeometry(1,20,12)
  const material=new MeshStandardMaterial({color:0x5a5d5c,roughness:.7})
  const probes=Array.from({length:boat?1:2},()=>{
    const m=new Mesh(mesh,material)
    scene.add(m)
    return m
  })
  const floor=site.ground??site.bed
  const options=new URLSearchParams(location.search)
  const mode=options.get('soil')
  const touching=createWaterInteractions({water,spray,bed:floor,listener,
    mobility:mode==='stone'?0:mode==='mud'?1:undefined})
  const hull=boat?createBuoyancy(water,{width:.68,length:2.28,draft:.19}):null
  const contact={},result={}
  let last=-1,load=0
  function pose(t){
    if(boat){
      const yaw=.54*Math.cos(.64*t)
      const x=1.38*Math.sin(.64*t),z=2.1*Math.sin(.45*t-1)
      const y=-.098+.019*Math.cos(2.07*t)
      const sample=hull.sample({x,y,z,yaw,vx:.8832*Math.cos(.64*t),vz:.945*Math.cos(.45*t-1)},t,result)
      load=sample.fy
      const m=probes[0]
      m.scale.set(.34,.21,1.14);m.position.set(x,y+.17,z);m.rotation.y=yaw
      for(let i=0;i<4;i++){
        const s=sample.stations[i]
        water.contact('h'+i,{x:s.x,z:s.z,radius:.226,depth:s.submerged},t)
      }
      return
    }
    const phase=t%9.6
    load=0
    for(let i=0;i<2;i++){
      const n=(phase-.79*i)/1.58
      const step=Math.floor(n),f=n-step
      const foot=(step*2+i)
      const q=foot<0?0:Math.min(1,f/.49)
      const shift=foot-2+2*q*q*(3-2*q)
      const x=-1.41+.336*shift,z=.03+.14*(i?1:-1)+.14*x
      const ground=floor(x,z)
      const w=foot<0||foot>10?.61:Math.sin(Math.PI*q)*.51
      contact.x=x;contact.z=z;contact.lowerY=ground-.007+w
      contact.radius=.092;contact.height=.19
      const sample=touching.track(i,contact,t)
      load+=sample.volume
      const m=probes[i]
      m.visible=sample.wet
      m.scale.set(.114,.112,.083)
      m.position.set(x,contact.lowerY+.11,z)
    }
  }
  return {
    shot:view=>boat?[2.48,2.38,4.52,0,-.08,-.24]:
      view==='bottom'?[.68,-.158,.87,-.09,-.22,.04]:
      view==='plan'?[.13,3.54,.84,0,-.13,0]:[.86,1.12,1.96,-.09,-.125,.04],
    update(t){
      const end=Math.floor(t*60+1e-6)
      if(end<last||end-last>14){touching.reset();water.clear();last=Math.max(-1,end-192)}
      while(last<end)pose(++last/60)
    },
    proof(){return {study:boat?'boat':'wade',value:load,unit:boat?'N':'m³',...touching.stats}},
    dispose(){touching.dispose();for(const m of probes)m.removeFromParent();mesh.dispose();material.dispose()}
  }
}
