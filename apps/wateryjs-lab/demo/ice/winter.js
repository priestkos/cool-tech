import * as T from 'three'
import {winterGrid} from '../../src/ice/thermal.js'
import {ramp,randomStream} from '../../src/ice/fracture.js'

export function winterLake(material,seed) {
  const rand=randomStream(seed)
  const {nx,nz,sample}=winterGrid(129,97)
  const geo=new T.PlaneGeometry(9.6,8.2,nx-1,nz-1).rotateX(-Math.PI*.5)
  const p=geo.attributes.position
  const rest=new T.BufferAttribute(new Float32Array(nx*nz*4),4)
  const coords=new Float32Array(nx*nz*2)
  geo.setAttribute('iceRest',rest)
  const jitter=new Float32Array(nx*nz)
  for(let i=0;i<p.count;i++){
    const xx=p.getX(i), zz=p.getZ(i)
    // Stretch only the outside skirt beyond the visible portion of the lake.
    const x=xx+.027*(rand()-.5)+Math.sign(xx)*9*ramp(4.0,4.8,Math.abs(xx))
    const z=zz+.027*(rand()-.5)+Math.sign(zz)*9*ramp(3.36,4.1,Math.abs(zz))
    coords[i*2]=x;coords[i*2+1]=z
    jitter[i]=rand()
    p.setXYZ(i,x,0,z)
  }
  const mesh=new T.Mesh(geo,material)
  mesh.name='Accumulated freeze and thaw'
  mesh.frustumCulled=false
  let fraction=0,lastDay
  function update(day) {
    if(lastDay===day){mesh.visible=fraction>0;return fraction}
    const values=sample(day)
    let ice=0
    for(let i=0;i<p.count;i++){
      const h=values[i*4],snow=values[4*i+1]
      const x=coords[i*2],z=coords[i*2+1]
      const freeboard=.14*h+snow*(.65+.27*jitter[i])-.004*(1.-ramp(.0004,.0032,h))
      p.setY(i,freeboard)
      rest.setXYZW(i,x,z,h*8,-snow*25)
      if(h>.002)ice++
    }
    geo.computeVertexNormals()
    // The vertical scale of each normal carries the wet film into the shader.
    const n=geo.attributes.normal
    for(let i=0;i<p.count;i++){
      const wet=values[i*4+2]/.009
      n.setXYZ(i,n.getX(i)*(1-wet*.94),n.getY(i)*(1+wet),n.getZ(i)*(1-wet*.94))
    }
    n.needsUpdate=rest.needsUpdate=p.needsUpdate=true
    fraction=ice/p.count
    lastDay=day
    mesh.visible=ice>0
    return fraction
  }
  return {mesh,update,dispose:()=>geo.dispose()}
}

export function winterSky(){
  const g=new T.SphereGeometry(32,64,80)
  const p=g.attributes.position
  const colors=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)/32
    const a=Math.atan2(p.getX(i),p.getZ(i))
    const rim=.019+.009*Math.sin(a*7)+.018*Math.cos(a*11)+.004*Math.sin(101*a)
    const v=ramp(-.02,rim+.008,y)
    const sky=1-.56*ramp(.026,.62,y)
    const lower=.043+.014*Math.sin(a*3)
    const k=3*i
    colors[k]=.50*sky*v+lower*(1-v)
    colors[k+1]=.76*sky*v+lower*2.15*(1-v)
    colors[k+2]=1.04*sky*v+lower*2.8*(1-v)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  const m=new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,depthWrite:false})
  const mesh=new T.Mesh(g,m)
  mesh.name='Overcast sky'
  mesh.renderOrder=-5
  return mesh
}
