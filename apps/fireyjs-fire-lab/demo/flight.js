import {
  BufferGeometry, ClampToEdgeWrapping, Color, Float32BufferAttribute, FogExp2, PointLight,
  PlaneGeometry, Points, PointsMaterial, SphereGeometry, Vector4
} from 'three'
import { metal } from '../src/workshop.js'
import { makeMaterial } from '../src/shader.js'
import { makeCloud } from '../src/particles.js'
import { acquireFlow } from '../src/field.js'
import { batchRigid } from '../src/batch.js'
import { clamp, periodic, smooth, TAU } from '../src/math.js'
import { distant } from './horizon.js'
import { groundMaterial, shade } from './land.js'

// Spherical impact stamps are constructed once per study. A single
// elevation field supplies both the silhouette and the slope texture.
function lunar(kit,geometry,radius,inspect){
  const W=1024,H=W>>1, heights=new Float32Array(W*H), bytes=new Uint8Array(W*H*4)
  const rand=kit.rand, noise=periodic(128,kit.seed+913)
  const meridian=i=>(i+.5-H/2)*TAU/W
  const dx=new Float32Array(W), dz=new Float32Array(W)
  for(let i=0;i<W;i++){
    dx[i]=-Math.cos(TAU*(i+.5)/W)
    dz[i]=Math.sin(TAU*(i+.5)/W)
  }
  for(let j=0;j<H;j++){
    const lat=meridian(j),c=Math.cos(lat),y=Math.sin(lat)
    for(let i=0;i<W;i++){
      const x=dx[i]*c,z=dz[i]*c
      const basin=noise(5*x+3*y,7*z-3*y)
      const ridge=1-Math.abs(2*noise(17*z+9*y,16*x-13*y)-1)
      heights[j*W+i]=.85*(basin-.5)+.22*ridge+.26*(noise(x*72+y*31,z*73-y*66)-.5)
    }
  }
  for(let i=0;i<6610;i++){
    const u=W*rand()-.5,lat=Math.asin(rand()*2-1),v=lat*W/TAU+H/2-.5
    const radius=1.16+22*rand()**26, strength=radius*(.066+.127*rand())
    const arc=radius*1.52, width=Math.min(W/2,arc/Math.max(.001,Math.cos(Math.abs(lat)+arc*TAU/W)))
    const clip=Math.sin(lat),cos=Math.cos(lat)
    for(let y=Math.max(0,Math.ceil(v-arc));y<=Math.min(H-1,v+arc);y++){
      const phi=meridian(y),c=Math.cos(phi)*cos,d=Math.sin(phi)*clip
      for(let x=Math.ceil(u-width);x<=Math.floor(u+width);x++){
        const chord=Math.sqrt(Math.max(0,2-2*(d+c*Math.cos(TAU*(x-u)/W))))*W/TAU/radius
        if(chord>=1.52)continue
        const bowl=smooth(.41,.977,chord)-1
        const rim=.37*smooth(.718,.971,chord)*(1-smooth(.97,1.411,chord))
        const k=y*W+(x&(W-1))
        heights[k]+=strength*(bowl+rim)
      }
    }
  }
  for(let j=0;j<H;j++){
    const scale=.5/Math.max(.043,Math.cos(meridian(j)))
    for(let i=0;i<W;i++){
      const k=j*W+i
      const east=scale*(heights[j*W+((i+1)&(W-1))]-heights[j*W+((i-1)&(W-1))])
      const north=.5*(heights[Math.min(H-1,j+1)*W+i]-heights[Math.max(0,j-1)*W+i])
      bytes[4*k]=clamp(128+east*137,0,255)
      bytes[4*k+1]=clamp(128+north*137,0,255)
      bytes[4*k+2]=clamp(127+heights[k]*49+rand()*19,0,255)
      bytes[4*k+3]=255
    }
  }
  const {position:p,normal,uv}=geometry.attributes
  const h=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const k=clamp(Math.round(v*H-.5),0,H-1)*W+(Math.round(u*W-.5)&(W-1))
    h[i]=heights[k]*TAU/W*smooth(.0,.049,Math.min(v,1-v))*.588
  }
  geometry.userData.relief=(gain=1,channel=0)=>{
    inspect.set(1,gain,radius,channel)
    for(let i=0;i<p.count;i++){
      const length=radius*(1+.636*gain*h[i])
      p.setXYZ(i,normal.getX(i)*length,normal.getY(i)*length,normal.getZ(i)*length)
    }
    p.needsUpdate=true
    geometry.computeBoundingSphere()
  }
  geometry.userData.relief()
  const map=kit.map(bytes,W,H)
  map.wrapT=ClampToEdgeWrapping
  return map
}
const regolith=`
  vec3 n=normalize(localPos.xyz);
  vec2 texel=vec2(localPos.w,detail.w);
  float nearWeight=1.0-smoothstep(.37,1.08,length(detail.xyz)/fyTint.z);
  vec3 mark=fieldAt(texel,.584-.571*nearWeight).rgb;
  vec3 east=normalize(vec3(n.z+.00001,0.0,-n.x));
  vec3 north=cross(n,east);
  vec2 grad=(mark.xy-vec2(.502))*1.09*fyTint.y;
  vec3 micro=normalize(n-grad.x*east-grad.y*north);
  vec3 light=normalize(vec3(-.844,.31,-.317));
  float incidence=max(.0,dot(micro,light));
  float shade=smoothstep(-.086,.096,dot(n,light));
  vec4 a=fuelAt(n*1.526,0.0)-vec4(.5);
  vec3 b=fuelAt(n*6.92+a.xyz*.54,0.0).xyz-vec3(.5);
  vec3 g=fuelAt(n*27.4+b.zyx*.51,0.0).xyz-vec3(.5);
  float mare=smoothstep(.04,.31,a.x+.43*b.y+.17*g.z);
  float albedo=.74+.48*b.z+.381*g.y-.441*mare+.309*mark.z;
  vec3 dust=vec3(.31,.304,.301)*albedo;
  float day=pow(incidence,.82);
  vec3 color=dust*(.084+shade*(.071+day));
  if(fyTint.w==1.0){color=vec3(mark.z);}
  if(fyTint.w==2.0){color=micro*.5+vec3(.5);}
  if(fyTint.w==3.0){color=dust;}
  if(fyTint.w==4.0){color=vec3(1.0);}
  return vec4(color,1.0);
`

async function orbital(kit,renderer,scale,moon) {
  const rand=kit.rand,stars=[],colors=[]
  for(let i=0;i<2900;i++) {
    const a=rand()*TAU
    const u=rand()*2-1,v=Math.sqrt(1-u*u)
    const r=scale*(18+11*rand())
    stars.push(r*v*Math.cos(a),r*u,r*v*Math.sin(a))
    const bright=.108+rand()**8*2.17
    colors.push(bright*(.63+rand()*.41),bright*(.74+.11*rand()),bright)
  }
  const geo=kit.own(new BufferGeometry())
  geo.setAttribute('position',new Float32BufferAttribute(stars,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  const mat=kit.own(new PointsMaterial({size:1.26,vertexColors:true,sizeAttenuation:false}))
  kit.object.add(new Points(geo,mat))
  const r=scale*(moon?3.7:5.3), inspect=new Vector4()
  const globeMesh=kit.own(new SphereGeometry(r,moon?211:154,moon?133:87))
  const flow=acquireFlow()
  kit.own({dispose:flow.release})
  const field=moon?lunar(kit,globeMesh,r,inspect):flow.map
  const globe=await makeMaterial({
    renderer,name:moon?'fyMoon':'fyFarGlobe',field,fuel:moon?flow.map:undefined,uniforms:{fyTint:inspect},
    options:{transparent:false,depthWrite:true},
    glVertex:`void main(){
      vLocal=vec4(normal,uv.x);
      vDetail=vec4(cameraPosition-(modelMatrix*vec4(position,1.)).xyz,uv.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    nodeVertex:({vec4,uv,positionGeometry,positionWorld,cameraPosition})=>({
      point:vec4(positionGeometry.normalize(),uv().x),detail:vec4(cameraPosition.sub(positionWorld),uv().y)
    }),
    body:moon?regolith:`
      vec3 n=normalize(localPos.xyz);
      vec3 ray=normalize(detail.xyz);
      float mu=clamp(dot(n,ray),0.0,1.0);
      float sun=smoothstep(-.17,.71,dot(n,normalize(vec3(-.84,.46,-.21))));
      vec4 a=fieldAt(n*1.32,0.0)-vec4(.5);
      vec4 b=fieldAt(n*7.26+a.xyz*.64,0.0)-vec4(.5);
      vec4 c=fieldAt(n*28.3+b.xyz*.47,0.0)-vec4(.5);
      vec4 d=fieldAt(n*91.42+c.xyz*.78,0.0)-vec4(.5);
      float clouds=smoothstep(-.02,.29,a.r+b.g*.65+c.b*.32+d.g*.18);
      float land=smoothstep(.063,.138,a.g+b.z*.36+c.r*.19+d.w*.046);
      vec3 color=mix(vec3(.004,.016,.072),vec3(.056,.076,.064),land);
      color=mix(color,vec3(.64,.76,.95),clouds*.84)*sun;
      color=color+vec3(.026,.093,.316)*pow(1.0-mu,4.87)*(.39+1.6*sun);
      color=color+vec3(.24,.62,1.24)*pow(1.0-mu,28.0)*(.23+.98*sun);
      return vec4(color,1.0);
    `
  })
  const center=moon?[scale*.31,-r-scale*.28,-scale*2.05]:[-scale*1.2,-r-scale*.94,-scale*2.05]
  kit.mesh(kit.object,globeMesh,kit.own(globe),...center)
}

export const deckY=-1.52
export async function makeTestStand(kit,renderer,id,scene,span,outlet){
  const space=id==='vacuum'||id==='hall'
  if(space){
    scene.background=new Color(0x01030a)
    await orbital(kit,renderer,span,id==='vacuum')
    return ()=>{}
  }
  await distant(kit,renderer,{name:id==='afterburner'?'lake':'night',lake:false,range:span*29,level:-2.42})
  scene.fog=new FogExp2(0x1b2232,.014)
  const height=deckY
  const concrete=groundMaterial(kit,55,true)
  concrete.color.setHex(0x545460)
  concrete.metalness=.12
  concrete.roughness=.676
  concrete.bumpScale=.0083
  const deck=kit.group(kit.object,0,height,0)
  kit.mesh(deck,new PlaneGeometry(195,184),concrete).rotation.x=-Math.PI*.5
  const stand=kit.group()
  const steel=metal(kit,0x525964,.39,.62),black=metal(kit,0x21242a,.64,.57)
  const paint=kit.surface(0xe19021,.61,.22)
  const orange=kit.unlit(0xff9046),blue=kit.unlit(0x3d81ff)
  orange.color.multiplyScalar(2.84);blue.color.multiplyScalar(1.76)
  for(const z of [-.65,.65]){
    kit.box(stand,black,-1.62,height+.07,z,3.07,.14,.169)
    for(const x of [-2.149,-1.104]){
      kit.box(stand,steel,x,height+.74,z,.137,1.31,.111)
      kit.box(stand,paint,x,height+.65,z,.14,.126,.118)
      kit.rod(stand,steel,[x-.043,-.19,z],[x+.61,height+.14,z],.038)
      kit.rod(stand,black,[x,-.169,z*1.11],[x,-.169,z*.35],.085)
    }
  }
  if(id==='afterburner'){
    kit.cylinder(stand,black,-2.61,0,0,.617,.617,.87,64).rotation.z=Math.PI/2
    kit.cylinder(stand,steel,-3.02,0,0,.633,.642,.094,64).rotation.z=Math.PI/2
  }else{
    for(const s of [-1,1]) {
      kit.tube(stand,steel,[[-2.223,.116,.14*s],[-2.74,.116,.18*s],[-2.94,-.264,.348*s],[-3.13,-1.43,.47*s]],.064,18,9)
      kit.rod(stand,black,[-1.104,-.169,.45*s],[-2.028,.002,.22*s],.049)
    }
  }
  for(const s of [-1,1]){
    kit.box(stand,paint,1,height+.01,s*2.76,19,.012,.048)
    for(let i=0;i<27;i++){
      kit.box(stand,i%4?blue:orange,(i-13)*4.7,height+.036,s*17,.102,.049,.085)
    }
  }
  // A low runway and a single control tower leave a legible silhouette.
  const hangar=kit.surface(0x232938,.79,.07)
  const glass=kit.surface(0x222536,.44,.28,{emissive:0x805831,emissiveIntensity:.39})
  const beacon=kit.unlit(0xff3514)
  for(const [x,z,r] of [[-17,-57,8.2],[11,-68,12],[53,-63,9.4],[-69,-61,14]]){
    kit.box(stand,hangar,x,height+1.23,z,r*2,2.44,12)
    kit.box(stand,black,x,height+2.47,z,r*2+.34,.15,12.42)
    for(let i=0;i<r*3;i++){
      kit.box(stand,glass,x-r+.4+i*.665,height+1.94,z+6.01,.57,.27,.12)
      if(i%7===1)kit.box(stand,orange,x-r+.4+i*.665,height+2.27,z+6.06,.22,.11,.14)
    }
  }
  const tower=kit.group(stand,-32,height,-63)
  kit.cylinder(tower,hangar,0,3.8,0,1.08,1.67,7.6,10)
  kit.cylinder(tower,black,0,7.61,0,2.37,1.22,1.24,10)
  kit.cylinder(tower,glass,0,8.78,0,2.51,2.12,1.08,10)
  kit.cylinder(tower,black,0,9.37,0,2.63,2.58,.26,10)
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    kit.rod(tower,black,[2.13*Math.sin(a),8.1,2.13*Math.cos(a)],[2.5*Math.sin(a),9.33,2.5*Math.cos(a)],.074)
  }
  kit.cylinder(tower,black,0,10.36,0,.051,.098,2)
  kit.sphere(tower,beacon,0,11.44,0,.119)
  for(let i=0;i<50;i++){
    const z=-54-kit.rand()*22
    const x=(kit.rand()-.5)*158
    kit.sphere(stand,i%3?orange:blue,x,height+.21+kit.rand()*.31,z,.088,.058,.084,6)
  }
  // Slab joints, tiedowns, feed lines and the contact value under the rails.
  for(let i=-5;i<=5;i++){
    kit.box(stand,hangar,i*3.6,height+.003,0,.011,.003,29)
    kit.box(stand,hangar,0,height+.003,i*3.6,47,.003,.012)
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      kit.box(stand,steel,-2.91+i*.91,height+.022,s*.65,.22,.041,.356)
      for(const z of [.512,.78])kit.cylinder(stand,black,-2.91+i*.91,height+.062,s*z,.036,.035,.04,6)
    }
    kit.tube(stand,black,[[-2.08,-.24,s*.37],[-2.42,-.83,s*.74],[-2.78,-1.23,s*.99],[-3.67,-1.468,s*1.14],[-7.6,-1.481,s*.93]],.034)
    shade(kit,stand,-1.61,height+.012,s*.65,4.78,.51,.97)
  }
  shade(kit,stand,-1.61,height+.009,0,5.55,2.94,.97)
  batchRigid(kit,stand)
  // Two broad pools follow the local jet axis as the mount pivots.
  // Limit approach to the deck as a finite source reaches the ground.
  const hot=id==='afterburner'
  const spill=kit.own(new PointLight(0xffffff,0,7.24,2))
  const wake=kit.own(new PointLight(0xffffff,0,7.96,2))
  const hotGas=new Color(hot?0xffab9b:0x9fe5ff),tail=new Color(hot?0x938cff:0xd497cf)
  scene.add(spill,wake)
  // Only terrestrial rigs can meet the apron. Compute contact from the
  // same transformed axis used for the spill, then carry a thin ground
  // jet forward and out to both sides. Dormant at neutral gimbal.
  const dust=kit.own(await makeCloud({renderer,capacity:56,soot:true}))
  const tracks=Float32Array.from({length:56*5},kit.rand)
  dust.mesh.renderOrder=7
  kit.object.add(dust.mesh)
  function impingement(time,power,stretch){
    const m=outlet.matrixWorld.elements
    const down=-m[5]
    const path=(m[13]-height-.251)/Math.max(.0001,down)
    const range=(hot?6.7:7.6)*stretch
    const gain=power*smooth(.0,.13,down)*(1-smooth(.53,1.05,path/range))
    if(gain>.001){
      const x0=m[12]+m[4]*path,z0=m[14]+m[6]*path
      const delta=.71*Math.min(gain,1)
      wake.position.x+=(x0-wake.position.x)*delta
      wake.position.z+=(z0-wake.position.z)*delta
      wake.intensity*=1+.59*gain
      const col=wake.color
      for(let j=0;j<tracks.length;j+=5){
        const age=(time*(1.027+tracks[j]*.842)+tracks[j+1])%1
        const reach=(3.47+tracks[j+2]*4.16)*age*(1-.37*age)
        const drift=(2*tracks[j+3]-1)*(.265+reach*.67)
        const x=x0+m[4]*reach-m[6]*drift,z=z0+m[6]*reach+m[4]*drift
        const radius=(.31+.709*age)*(.71+tracks[j+4]*.6)
        const lift=.034+.064*reach+.24*age*tracks[j+2]+.086*Math.sin(6.283*age+j)*age
        const fade=smooth(0,.081,age)*(1-smooth(.31,1,age))*.558*gain
        const light=.693*Math.exp(-age*3.42)
        dust.put(x,height+lift,z,x-.039*m[4],height+lift,z-.039*m[6],radius*.468,radius,
          .107+col.r*light,.09+col.g*light,.089+col.b*light,fade,age,j*.176)
      }
    }
    dust.commit()
  }
  return (time,camera,power,palette,draft,drive)=>{
    const stretch=.135+.865*Math.sqrt(power)
    const flicker=.967*drive+.026*Math.sin(5.3*time)
    const natural=palette.light===(hot?0xfd935b:0x6bbaff)
    outlet.updateWorldMatrix(true,false)
    const reach=stretch*(hot?1.26:1.55)
    spill.position.set(0,reach,0).applyMatrix4(outlet.matrixWorld)
    wake.position.set(0,reach*2.35,0).applyMatrix4(outlet.matrixWorld)
    spill.position.y=Math.max(height+.83,spill.position.y)
    wake.position.y=Math.max(height+.87,wake.position.y)
    spill.color.setHex(palette.light).lerp(hotGas,natural?.69:.06)
    wake.color.setHex(palette.light).lerp(tail,natural?.83:.09)
    spill.intensity=power*(hot?11.31:13.33)*flicker
    wake.intensity=power*(hot?9.44:7.89)*(.894+.078*Math.sin(time*8.679))*drive
    impingement(time,Math.min(1.35,power*drive),stretch)
    beacon.color.setRGB(1+.89*Math.pow(.5+.5*Math.sin(2.49*time),8),.048,.02)
  }
}
