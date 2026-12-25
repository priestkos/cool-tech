import { Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { bankDistance } from '../../src/shedding.js'
import { sampleCurrent } from '../../src/current.js'
import { random, turn } from '../seed.js'
import { leafGeometry } from './trees.js'
import { area } from './site.js'

const rate=8,seconds=72
// Fallen leaves, twigs and the long seedlings of the red mangrove. Some ride
// the tide on paths traced once, the others hang in the slack water before
// a root. Both are functions of time, so a seek needs no replay.
export function createFlotsam({level,water,site,seed}){
  const rand=random(seed^0x51ab),distance=bankDistance(site.bank),v={},pieces=[]
  const steps=rate*seconds
  for(let n=0;n<26;n++){
    const line=new Float32Array(2*(steps+1))
    let x=area.minX+.05,z=area.minZ+.1+(area.maxZ-area.minZ-1.4)*(n+rand())/26,end=0
    for(let i=0;i<=steps;i++,end=i){
      if(x>area.maxX-.05||z>area.maxZ-.05||z<area.minZ+.05)break
      line[2*i]=x;line[2*i+1]=z
      sampleCurrent(site.field,x,z,v)
      // A leaf has width: it slides along a root instead of through it.
      const d=distance(x,z),e=.02
      let nx=distance(x+e,z)-distance(x-e,z),nz=distance(x,z+e)-distance(x,z-e)
      const l=Math.hypot(nx,nz)||1,near=Math.max(0,1-d/.09)
      nx/=l;nz/=l
      const into=Math.min(0,v.x*nx+v.z*nz)
      x+=(v.x-nx*into*near+nx*.05*near)/rate
      z+=(v.z-nz*into*near+nz*.05*near)/rate
    }
    if(end>rate*6)pieces.push({line,end,phase:rand()*end})
  }
  const still=site.sections.filter(s=>s.radius>.02&&s.x>-.8)
  for(let n=0;n<22;n++){
    // Two or three pieces share a root, the next roots stay clean.
    const s=still[Math.floor(rand()**1.3*still.length)],count=1+Math.floor(3*rand())
    sampleCurrent(site.field,s.x-.2,s.z-.07,v)
    const a=Math.atan2(v.z,v.x)+Math.PI
    for(let i=0;i<count;i++){
      const b=a+(i-.5*(count-1))*.9+.4*(rand()-.5),r=s.radius+.035+.035*rand()+.02*i
      const x=s.x+Math.cos(b)*r,z=s.z+Math.sin(b)*r
      if(distance(x,z)>.018)pieces.push({x,z,hold:b+Math.PI/2})
    }
  }
  const leafShape=leafGeometry(),podShape=new CylinderGeometry(.5,.28,1,6).rotateZ(Math.PI/2)
  const material=new MeshStandardMaterial({roughness:.5,side:DoubleSide})
  const isPod=pieces.map(()=>rand()<.24)
  const pods=isPod.filter(Boolean).length
  const leaves=new InstancedMesh(leafShape,material,Math.max(1,pieces.length-pods)),sticks=new InstancedMesh(podShape,material,Math.max(1,pods))
  const c=new Color(),m=new Matrix4(),p=new Vector3(),q=new Quaternion(),e=new Euler(),scale=new Vector3()
  const used=[0,0]
  pieces.forEach((o,i)=>{
    const pod=Number(isPod[i]),old=rand()
    Object.assign(o,{mesh:pod?sticks:leaves,id:used[pod]++,yaw:rand()*turn,beat:rand()*turn,spin:(rand()-.5)*.16,length:pod?.1+.1*rand():.065+.05*rand(),pod})
    o.mesh.setColorAt(o.id,pod?c.setRGB(.17+.1*old,.12+.06*old,.05):old<.6?c.setRGB(.5+.2*old,.33+.16*old,.04):c.setRGB(.17,.085,.035))
  })
  const object=new Group()
  for(const mesh of [leaves,sticks]){
    mesh.frustumCulled=false
    object.add(mesh)
  }
  function update(t){
    for(const o of pieces){
      let x,z,yaw,size=1
      if(o.line){
        const f=((t*rate+o.phase)%o.end+o.end)%o.end,i=Math.min(o.end-2,Math.floor(f)),a=f-i,k=2*i
        x=o.line[k]+(o.line[k+2]-o.line[k])*a
        z=o.line[k+1]+(o.line[k+3]-o.line[k+1])*a
        yaw=o.yaw+o.spin*t+.3*Math.sin(.31*t+o.beat)
        // A path starts and ends off to the side, under way to nothing.
        size=Math.min(1,f/8,(o.end-f)/8)
      }else{
        const w=Math.sin(1.1*t+o.beat)+.5*Math.sin(1.83*t+2*o.beat)
        x=o.x+.004*w;z=o.z+.004*Math.sin(.9*t+3*o.beat)
        yaw=o.hold+.07*w
      }
      const h=water.heightAt(x,z,t),b=.05
      // Pieces at a root lean on it. Only the riders follow the slope.
      const sx=o.line?(level.at(x+b,z)-level.at(x-b,z))/(2*b):0,sz=o.line?(level.at(x,z+b)-level.at(x,z-b))/(2*b):0
      p.set(x,h+(o.pod?0:.002),z)
      q.setFromEuler(e.set(sz,0,-sx)).multiply(turnY(yaw))
      const l=Math.max(1e-4,o.length*size)
      o.mesh.setMatrixAt(o.id,m.compose(p,q,o.pod?scale.set(l,.013*size+1e-5,.013*size+1e-5):scale.set(l,.5*l,l)))
    }
    leaves.instanceMatrix.needsUpdate=sticks.instanceMatrix.needsUpdate=true
  }
  const turned=new Quaternion(),vertical=new Vector3(0,1,0)
  const turnY=a=>turned.setFromAxisAngle(vertical,a)
  return {object,update,count:pieces.length,dispose(){
    leaves.dispose();sticks.dispose();leafShape.dispose();podShape.dispose();material.dispose()
  }}
}
