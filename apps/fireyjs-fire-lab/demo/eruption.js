import { Color, Float32BufferAttribute, Object3D, PlaneGeometry, PointLight, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import { conifers, topple } from './pines.js'
import { createAshFlow } from '../src/ash-flow.js'
import { clamp, periodic, random, smooth, TAU } from '../src/math.js'
import { groundMaterial, erodedRock } from './land.js'
import { distant } from './horizon.js'

// One height sampler drives the mesh, the route and the grounding of
// each turbulent lobe. The outer valley is one open terrain patch.
export async function eruption(kit,renderer,quality,seed,sceneDepth) {
  const noise=periodic(256,seed+276)
  function terrain(x,z) {
    const d=Math.hypot(x*.94,z+14)
    const a=Math.atan2(x,z+14)
    const slope=1-smooth(.79,30,d)
    // Eroded radial spurs, with a breached rim where the flow starts.
    const warp=.091*noise(.356*x,.376*z)-.224*noise(.152*x,.187*z)
    const fault=a+warp+.035*Math.sin(d*.72)
    const apron=smooth(.3,4,d)*(1-smooth(5,24,d))
    const ribs=1-Math.abs(Math.sin(fault*6.5+.49))
    const channel=.128*Math.cos(fault*7)+.23*(ribs-.42)+.058*Math.sin(a*22)
    const ridge=(noise(x*.22,d*.25)-.5)*2.47+(noise(x*.7,z*.82)-.5)*.81+noise(x*1.6,z*1.63)*.29
    const gully=Math.abs(x-Math.sin((z+13)*.27)*2.22)
    const wall=smooth(5.1,12.34,gully+2.64*noise(x*.137,z*.211)-.14*z)
    const scar=1.58*noise(x*.382,z*.194)+.452*noise(x*1.47,z*.841)
    const ledge=wall*(.177+scar)*(1-smooth(9,24,d)*.51)+smooth(11,31,gully)*(.393+noise(x*.07,z*.119)*4.372)
    const vent=smooth(-14.53,-10,z)*(1-smooth(1.2,5.6,gully))*apron
    const fracture=1-Math.abs(2*noise(.76*x+.441*ribs,d*.864)-1)
    const lip=smooth(.368,.687,noise(.332*x,.366*z))*(.138+.51*fracture)
    return 14.9*slope+(channel*3.52+lip*1.24+.294*fracture)*apron+ridge*(.323+slope*.695)-.915*vent
      +.026*d+ledge+smooth(16,31,Math.abs(x))*(2.5+5.23*noise(.061*x,.052*z))-2.1*(1-smooth(1.7,3.8,d))
  }
  // Stretch the outer rings all the way to the distant slopes. Keep
  // the mesh and the field in matching world units near the vent.
  const extent=a=>a*.781+Math.sign(a)*.181*Math.max(0,Math.abs(a)-45)**2
  const divisions=quality==='preview'?166:quality==='balanced'?256:310
  const geo=new PlaneGeometry(138,138,divisions,divisions)
  geo.rotateX(-Math.PI/2)
  const p=geo.attributes.position,colors=[],rgb=new Color(),haze=new Color(.422,.344,.362)
  for(let i=0;i<p.count;i++){
    const x=extent(p.getX(i)),z=extent(p.getZ(i))
    const distance=Math.hypot(x,z)
    const fade=smooth(47,113,distance)
    const d=Math.hypot(x,z+14)
    const range=smooth(41,81,distance)
    const spur=1-Math.abs(2*noise(.061*x,.042*z+.271*noise(.127*x,.12*z))-1)
    const distantRidge=.73+noise(.018*x,.024*z)*8.73+spur*2.83+noise(.128*x,.14*z)*.937
    const h=terrain(x,z)*(1-range)+range*(distantRidge-13*smooth(86,148,distance))
    p.setXYZ(i,x,h,z)
    geo.attributes.uv.setXY(i,.5+(x+.453*h+.616*noise(x*.173,z*.127))/138,.5-(z-.61*h+.741*noise(x*.076,z*.193))/138)
    rgb.setRGB(.596,.571,.594)
    rgb.multiplyScalar(.38+noise(x*.17,z*.23)*.74+noise(x*.76,z*.62)*.314)
    const channel=smooth(.12,.79,noise(x*.627,z*.31))
    const slope=1-smooth(5.1,23,d)
    rgb.r*=.91+.55*slope+.37*channel*slope
    rgb.g*=1-.14*slope
    rgb.b*=1.02-.195*slope
    const crown=smooth(10.49,14.16,h)*(1-smooth(4,8,d))
    rgb.r*=1+.916*crown
    const pine=smooth(11.76,25,d)*smooth(.216,.576,noise(x*.08,z*.13))*.838
    rgb.r*=1-.503*pine;rgb.g*=1-.26*pine;rgb.b*=1-.484*pine
    const wash=1-.312*smooth(4.4,11,d)*(1-smooth(11.9,22.9,d))*smooth(.337,.587,noise(x*.58,z*.41))
    const strata=1-Math.abs(Math.sin(h*3.24+noise(x*.58,z*.44)*2.12))
    rgb.multiplyScalar(wash*(1-.39*strata*slope)*(1-.16*pine))
    rgb.lerp(haze,.68*fade)
    colors.push(rgb.r,rgb.g,rgb.b)
  }
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  // Query the exact triangle below an impact. An analytic sample on
  // either side of a sharp ridge can sit well above the rendered facets.
  // Both axes have the same spacing. Outside the uniform centre, find
  // the neighbouring columns of the stretched mesh before interpolating.
  const grid=divisions/(138*.781)
  function coordinate(x){
    if(Math.abs(x)<34.4)return x*grid+divisions/2
    let a=0,b=divisions
    while(b-a>1){
      const m=(a+b)>>1
      if(p.getX(m)<x)a=m
      else b=m
    }
    return a+clamp((x-p.getX(a))/(p.getX(b)-p.getX(a)),0,.9999999)
  }
  function surface(x,z){
    const u=coordinate(x),v=coordinate(z)
    const a=Math.floor(u),b=Math.floor(v),stride=divisions+1
    const s=u-a,t=v-b,i=a+stride*b
    if(s+t<1)return (1-s-t)*p.getY(i)+s*p.getY(i+1)+t*p.getY(i+stride)
    return (s+t-1)*p.getY(i+1+stride)+(1-s)*p.getY(i+stride)+(1-t)*p.getY(i+1)
  }
  const map=kit.own(await new TextureLoader().loadAsync(new URL('./gneiss.webp',import.meta.url).href))
  map.colorSpace=SRGBColorSpace
  map.wrapS=map.wrapT=RepeatWrapping
  map.repeat.set(13.12,12.376)
  map.anisotropy=4
  const rock=kit.surface(0xfaf2f1,.908,.027,{map,bumpMap:map,bumpScale:.0345,vertexColors:true})
  kit.mesh(kit.object,geo,rock)
  const scoria=groundMaterial(kit,1,true)
  const grit=random(seed+133)
  kit.instances(kit.object,erodedRock(.19,1),scoria,680,(o,i,col)=>{
    const x=(grit()-.5)*49,z=grit()*46-22
    const size=.039+.277*grit()**3
    o.position.set(x,surface(x,z)-.177*size,z)
    o.rotation.set(grit(),grit()*6.28,grit())
    o.scale.set(size,.734*size,size)
    col.setScalar(.143+.456*grit())
  })
  const path=[]
  for(let i=0;i<32;i++){
    const z=-13+i,x=Math.sin(i*.27)*2.22
    path.push([x,surface(x,z),z])
  }
  await distant(kit,renderer,{name:'ash',level:-1,lake:false,air:new Color(0x5a5260),range:454})
  // Vent, low valley and the ash deposit share the terrain sampler.
  const sourceY=surface(0,-14)
  const vent=kit.own(new PointLight(0xff3d09,0,14.4,1.93))
  vent.position.set(0,sourceY+2.82,-14);kit.object.add(vent)
  const hotRock=kit.surface(0x5e2c18,.93,0,{emissive:0xff580b})
  const count=quality==='preview'?19:42
  const flights=Float32Array.from({length:5*count},kit.rand)
  const scald=kit.instances(kit.object,erodedRock(.19,0),hotRock,count,(o,i,col)=>col.setScalar(.32+kit.rand()*.58))
  scald.frustumCulled=false
  scald.userData.flying=true
  const o=new Object3D()
  // Scale comes from treelines broken by the old channels. Leave gaps
  // around the cone and let groups of saplings reach into the runout.
  const trees=[],groves=random(seed+6160)
  for(let i=0;i<164;i++){
    const cx=(groves()-.5)*68,cz=groves()*49-15
    const radius=1.86+groves()*4.73
    const age=.727+groves()*.533
    for(let k=0;k<15;k++){
      const a=groves()*TAU,r=radius*Math.sqrt(groves())
      const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r
      const side=Math.abs(x-Math.sin((z+13)*.27)*2.22)
      if(z<7&&side<16.5+noise(x*.316,z*.438)*3.24)continue
      if(side<2.1+3.72*noise(x*.173,z*.217)&&z<16.7)continue
      if(Math.hypot(x,z+14)<21.46)continue
      const h=age*(.66+groves()**1.263*1.781)
      trees.push([x,surface(x,z)-.024,z,h])
    }
  }
  const grove=conifers(kit,trees,{
    rings:quality==='preview'?7:quality==='high'?13:11,sections:quality==='high'?2:1
  })
  // Keep the needle cutouts when capturing opaque depth.
  const {stems,leaves}=grove
  leaves.material.allowOverride=false
  leaves.material.alphaTest=.241
  leaves.material.color.setHex(0xb9a797)
  const near=trees.map(([x,y,z,h],i)=>{
    const a=x-Math.sin((z+13)*.27)*2.22
    if(z<6||z>22||Math.abs(a)>10.27)return
    const angle=Math.atan(a*.124)+.317*(groves()-.5)
    const dx=Math.sin(angle),dz=Math.cos(angle)
    let slope=-.81
    for(let j=2;j<=9;j++){
      const r=h*j/10
      slope=Math.max(slope,(surface(x+r*dx,z+r*dz)+h*.017-y)/r)
    }
    const contact=Math.PI*.5-Math.atan(slope)
    const onset=z-5.17+Math.abs(a)*.451+groves()*.413
    const vigor=smooth(10.27,5.1,Math.abs(a))
    return {i,x,y,z,dx,dz,onset,angle:contact*vigor,h}
  }).filter(Boolean)
  const trunkRest=stems.instanceMatrix.array.slice(),needlesRest=leaves.instanceMatrix.array.slice()
  const colorRest=leaves.instanceColor.array.slice()
  let previous=-Infinity
  function windfall(s){
    const stamp=s.front.z
    if(stamp===previous)return
    s.obstruction=clamp(stamp,1,18)
    previous=stamp
    for(const tree of near){
      const {i,onset,h,angle}=tree
      const delta=stamp-onset
      const tilt=smooth(.0,1.56+h*.644,delta)
      const scorch=smooth(1.639,5.018,delta)
      const t=angle*tilt*(.398+.602*tilt)
      const cs=Math.cos(t),sn=Math.sin(t)
      topple(stems.instanceMatrix,i,trunkRest,tree,cs,sn,1,0)
      topple(leaves.instanceMatrix,i,needlesRest,tree,cs,sn,1-.741*scorch,0)
      const light=colorRest[i*3]*(1-.814*scorch)
      const glow=.988*smooth(-.762,1.21,delta)*(1-smooth(1.387,3.239,delta))
      rgb.setRGB(light+glow,light+.112*glow,light)
      leaves.setColorAt(i,rgb)
    }
    stems.instanceMatrix.needsUpdate=leaves.instanceMatrix.needsUpdate=leaves.instanceColor.needsUpdate=true
  }
  // Bake the local skyline and soft branch shadows into bare terrain.
  // Leave the active channel free of standing-tree shadows after impact.
  const color=geo.attributes.color
  const contact=new Float32Array(p.count)
  function footprint(x,z,r,amount){
    const i=Math.round(x*grid+divisions/2),j=Math.round(z*grid+divisions/2)
    const w=Math.ceil(grid*2.39*r)
    for(let b=Math.max(0,j-w);b<=Math.min(divisions,j+w);b++){
      for(let a=Math.max(0,i-w);a<=Math.min(divisions,i+w);a++){
        const k=b*(divisions+1)+a
        const u=(p.getX(k)-x)/r,v=(p.getZ(k)-z)/r
        const s=(.869*u+.48*v),t=.869*v-.48*u
        const edge=Math.hypot((s-.41)*.931,t*1.526)
        const shade=amount*(1-smooth(.137,1.441,edge))
        contact[k]=Math.max(contact[k],shade)
      }
    }
  }
  for(const [x,y,z,h] of trees){
    const onPath=Math.abs(x)<11&&z<23
    footprint(x,z,h*(onPath?.36:.603),onPath?.36:.689)
  }
  const track=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
    if(Math.max(Math.abs(x),Math.abs(z))>35)continue
    let cover=.0
    for(let step=.49;step<13;step*=1.917){
      const other=surface(x-.897*step,z-.427*step)
      cover=Math.max(cover,smooth(.509,1.13,(other-y)/step))
    }
    const ao=(1-contact[i])*(1-cover*.46)
    color.setXYZ(i,color.getX(i)*ao,color.getY(i)*ao,color.getZ(i)*ao)
    if(Math.abs(x)>19||z< -23||z>32)continue
    const dx=x-Math.sin((z+13)*.27)*2.22
    const reach=1-smooth(2.7,7.36+noise(.43*x,.37*z)*2.1,Math.abs(dx))
    const d=Math.hypot(x*.94,z+14)
    const chord=Math.sin(Math.atan2(x,z+14)*9+.48*noise(1.37*x,z*.894))
    const strip=smooth(2.1,3.8,d)*(1-smooth(3.75,7.44,d))*(1-smooth(.017,.441,Math.abs(chord)))
    const vented=(1-smooth(2.4,3.4,d)+strip*.988)*(.174+.941*noise(x*1.27,z*1.44))
    track.push({i,z,x,y,reach,vented,r:color.getX(i),g:color.getY(i),b:color.getZ(i)})
  }
  const ash=await createAshFlow({renderer,quality,seed,path,width:10.76,duration:9,ground:surface,sceneDepth})
  // Protect the orbit from terrain and foreground trees. Sample only
  // when the eye moves. Tall trees behind the camera must not lift it.
  let previousX,previousZ,previousTarget,required
  ash.clearance=(eye,target)=>{
    if(eye.x===previousX&&eye.z===previousZ&&target.y===previousTarget)return required
    previousX=eye.x;previousZ=eye.z;previousTarget=target.y
    const dx=target.x-eye.x,dz=target.z-eye.z
    const distance=Math.max(1,dx*dx+dz*dz)
    let minimum=surface(eye.x,eye.z)+1.08
    for(let i=1;i<=9;i++){
      const u=i*.045
      const floor=surface(eye.x+dx*u,eye.z+dz*u)+1.07
      minimum=Math.max(minimum,(floor-target.y*u)/(1-u))
    }
    // Only the part of a crown close to the sight line can raise the
    // eye. Fade to the local terrain bound as it leaves the corridor,
    // even when a distant hillside is much higher than the camera.
    const ridge=minimum
    for(const [x,y,z,h] of trees){
      const u=((x-eye.x)*dx+(z-eye.z)*dz)/distance
      if(u<-.118||u>.488)continue
      const sx=eye.x+dx*u-x,sz=eye.z+dz*u-z
      if(sx*sx+sz*sz>=1.53*1.53*h*h)continue
      const side=Math.sqrt(sx*sx+sz*sz)
      const reach=smooth(-.118,-.012,u)*(1-smooth(.318,.488,u))
      const weight=(1-smooth(.78*h,1.53*h,side))*reach
      const height=(y+h*1.065+.61-target.y*u)/(1-u)
      minimum=Math.max(minimum,ridge+weight*(height-ridge))
    }
    required=minimum
    return minimum
  }
  const update=ash.update
  ash.update=time=>{
    const state=update(time)
    const power=state.power
    windfall(state)
    vent.intensity=power*(552+143*Math.sin(time*6.82)+71*Math.cos(time*11.54))
    hotRock.emissiveIntensity=power*(6.33+1.97*Math.sin(time*9.39))
    scald.visible=power>.007
    for(let i=0;i<count;i++){
      const k=i*5,a=flights[k]*TAU
      const phase=(time*(.34+.23*flights[k+2])+flights[k+3])%1
      const r=phase*(2.14+flights[k+1]*6.29)
      const x=r*Math.cos(a),z=r*Math.sin(a)-14
      const y=sourceY+phase*(18+22*flights[k+4])*(1-phase)-phase*phase*3.71
      o.position.set(x,y,z)
      o.scale.setScalar((.023+flights[k+2]**3*.114)*power*(1-smooth(.69,1,phase)))
      o.rotation.set(phase*14,a,0)
      o.updateMatrix()
      scald.setMatrixAt(i,o.matrix)
    }
    scald.instanceMatrix.needsUpdate=true
    for(const point of track){
      const {x,z,i,y,reach,vented,r,g,b}=point
      const ahead=state.front.z-z
      const trace=smooth(-3.2,1.22,ahead)*reach
      const shadow=ash.shadowAt(x,y+.08,z)
      const shade=clamp(1-.546*trace-.237*power*trace*(1-smooth(9,24,ahead))-.752*shadow,.093,1)
      const heat=power*reach*Math.exp(-.104*ahead*ahead)
      const glow=vented*power
      const deposit=smooth(2,8,ahead)*trace*trace
      color.setXYZ(i,r*shade+heat*.429+glow*9.34,g*shade+heat*.087+glow*2.034,b*shade+deposit*.066+glow*.086)
    }
    color.needsUpdate=true
    return state
  }
  return ash
}
