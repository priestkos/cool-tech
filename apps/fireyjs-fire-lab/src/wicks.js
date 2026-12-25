import {
  BoxGeometry, AdditiveBlending, CatmullRomCurve3, DoubleSide, ExtrudeGeometry, FrontSide, MeshPhysicalMaterial,
  Shape, Path, Vector3, Vector4
} from 'three'
import { reflectiveSurface } from './shader.js'
import { batchRigid } from './batch.js'
import { metal, stipple, pixels } from './workshop.js'
import { clamp, periodic, random, TAU, smooth } from './math.js'

// Small sources use metres, all dimensions including the wick and nozzle.
// The reflection is small enough to integrate the luminous wick as a
// tapered line. Test it along the reflected viewing ray at the actual
// meniscus, in pool space. No extra render pass or screen-space history.
const waxRay=`
  vec3 p=localPos.xyz;
  vec3 n=normalize(detail.xyz+vec3(.0,.00001,.0));
  vec3 eye=normalize(fyViewer.xyz-p*fyViewer.w);
  vec3 ray=reflect(-eye,n);
  float fresnel=.044+.76*pow(1.0-clamp(dot(eye,n),.0,1.0),5.0);
  vec3 response=vec3(.0);
  for(int i=0;i<8;i++){
    float s=(float(i)+.5)*.125;
    float h=.00246+s*.0264;
    vec2 shift=vec2(-.00065,.0)+h*(fyWaxFlow.xy+s*fyWaxFlow.zw);
    vec3 travel=vec3(shift.x,h,shift.y)-p;
    float distanceAlong=max(.0,dot(travel,ray));
    vec3 separation=travel-ray*distanceAlong;
    float radius=.0011+.00217*sin(3.14159*s)+.084*distanceAlong;
    float spot=exp(-dot(separation,separation)/(radius*radius));
    vec3 tint=mix(vec3(.064,.139,.68),fyWaxLight.rgb,smoothstep(.02,.31,s));
    float brightness=smoothstep(.0,.26,s)*(1.0-smoothstep(.61,.96,s));
    response=response+spot*tint*(.351+.649*brightness);
  }
  return vec4(response*(.06+fresnel)*fyWaxLight.w,.0);
`

async function waxPool(kit,renderer,props){
  const fyWaxFlow=new Vector4(),fyWaxLight=new Vector4()
  const {material,view}=await reflectiveSurface(kit,renderer,props,'fyLiquidWax',waxRay,{fyWaxFlow,fyWaxLight})
  function update(t,source,palette,glow){
    const tilt=.066*Math.sin(5.71*t+1.86*Math.cos(t*2.9))
    const roll=.071*Math.sin(4.21*t+.48*Math.cos(t*7.9))
    fyWaxFlow.set(source.aloftX,source.aloftZ,tilt,roll)
    fyWaxLight.fromArray(palette.core)
    fyWaxLight.w=glow*.613
  }
  return {material,view,update}
}

export async function candle(kit,preset,renderer) {
  const brass=metal(kit,0xc88937,.36,.78,.000022)
  const edge=metal(kit,0xf9cc6a,.28,.84,.000012)
  const stand=kit.group()
  kit.lathe(stand,brass,[[0,0],[.054,0],[.056,.002],[.056,.003],[.052,.005],[.051,.008],
    [.031,.011],[.024,.016],[.021,.02],[.021,.024],[.015,.026],[.014,.033],
    [.019,.037],[.035,.04],[.053,.046],[.059,.052],[.058,.0535],[.053,.049],[.032,.044],[0,.044]])
  for(const [r,y,s] of [[.055,.003,.0015],[.052,.007,.0008],[.021,.023,.0012],[.016,.031,.001],[.059,.052,.0013]])kit.ring(stand,edge,0,y,0,r,s)
  const blemish=periodic(128,912)
  // Light leaking through the wax is strongest on the thinner inner lip.
  // High frequency tooling marks vary the roughness away from the pool.
  const light=kit.map(pixels(256,(u,v,c)=>{
    const vein=.035*(blemish(16*u,24*v)-.5)+.013*(blemish(u*46,41*v)-.5)
    const glow=.004+.994*smooth(.53,1.016,v+vein)**2.37
    const strata=1-.119*blemish(u*17,v*76)-.074*blemish(u*4,v*21)
    c[0]=255*glow*strata;c[1]=248*glow**2.36*strata;c[2]=231*glow**3.17
  }),256,256)
  const grain=kit.map(pixels(256,(u,v,c)=>{
    const n=blemish(u*64,v*88)*.37+blemish(u*16,v*18)*.36+blemish(u*128,v*128)*.27
    c[0]=c[1]=c[2]=118+125*n
  }),256,256)
  const wax=kit.surface(0xcebba1,.63,0,{bumpMap:grain,bumpScale:.000087,roughnessMap:grain,emissive:0xff9b3c,emissiveMap:light})
  // Give the liquid and solid the same irregular contact line. Tension
  // lifts the liquid toward both the wick and the cavity in the wax.
  const contact=a=>-.00083*Math.cos(a-.48)+.00064*Math.sin(3*a-.26)+
    .00049*Math.cos(5*a)+.00029*Math.cos(8*a+.3)+.00016*Math.cos(13*a)
  const melt=kit.map(pixels(256,(u,v,c)=>{
    const x=(u-.5)*2,z=(v-.5)*2,r=Math.hypot(x,z)
    const ring=.122*smooth(.72,.917,r)
    const source=.84*Math.exp(-((x+.08)**2+z*z)*4.11)*smooth(.052,.19,r)
    const soot=.75*smooth(.59,.851,blemish(x*19,z*17))*smooth(.32,.08,r)
    const heat=clamp(.094+source*.726+ring-soot)*(1-.65*smooth(.915,1,r))
    c[0]=255*heat;c[1]=244*heat**1.38;c[2]=232*heat**1.89
  }),256,256)
  const sediment=kit.map(pixels(256,(u,v,c)=>{
    const x=(u-.5)*2,z=(v-.5)*2,r=Math.hypot(x,z)
    const soot=.49*smooth(.5,.8,blemish(x*19,z*17))*smooth(.46,.13,r)
    const depth=clamp(.62+.29*smooth(.43,.83,r)-.32*smooth(.29,.036,r)-soot-.294*smooth(.907,1,r))
    c[0]=255*depth;c[1]=255*depth**1.29;c[2]=255*depth**1.53
  }),256,256)
  const liquidLight=await waxPool(kit,renderer,{color:0xb5906d,roughness:.18,metalness:0,
    map:sediment,clearcoat:.836,clearcoatRoughness:.157,emissive:0xffa43e,emissiveMap:melt})
  const pool=liquidLight.material
  const body=kit.group(stand,0,.044,0)
  const profile=[[0,0],[.025,0],[.0259,.001]]
  for(let i=0;i<64;i++)profile.push([.026,.002+.087*i/64])
  profile.push([.02586,.09],[.02545,.0915],[.02461,.09237],[.0231,.093],[.021,.09261],
    [.019,.0917],[.017,.0897],[.01617,.08891],[.015,.08773],[0,.08773])
  const wall=kit.lathe(body,wax,profile,0,0,0,152)
  const p=wall.geometry.attributes.position
  const remnant=p.clone()
  const retreat=.07744
  const trails=[[.414,.039,.0046],[.269,.018,.0026],[1.82,.017,.0029],[3.1,.035,.0026],
    [-1.22,.024,.0036],[-1.11,.016,.00184],[-.107,.023,.00297],[-.273,.014,.00119],[-2.81,.062,.0036]]
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getX(i),p.getZ(i)),sa=Math.sin(a),ca=Math.cos(a)
    const y=p.getY(i),rad=Math.hypot(p.getX(i),p.getZ(i))
    const shell=smooth(.013,.025,rad)
    const rim=.00139*Math.sin(3*a)+.00128*Math.cos(5*a)-.0021*ca-.00068*Math.cos(8*a)
    const top=smooth(.084,.092,y)*smooth(.017,.023,rad)
    let w=.00044*blemish(sa*4+y*29,ca*4+y*2)
    for(const [angle,distance,width] of trails){
      const path=(.092-y)/distance
      const end=(path-.937)*distance/width
      const q=1+.168*Math.sin(a*19+path*7.9)
      const dist=(a-angle+.021*Math.sin(path*5.44+angle*3.1))*.026
      const stroke=Math.exp(-((dist/(q*width))**2)*2.1)*(.48+.25*top)
      const bead=Math.exp(-(end*end*.69+1.6*(dist/width)**2))*.589
      w+=width*(stroke*(1-smooth(.62,1.121,path))+bead)*smooth(-.24,.23,path)
    }
    const r=rad+shell*(w+.00014*Math.sin(a*16+6*y)-.00012)
    const warped=r+contact(a)*smooth(.012,.015,r)*(1-smooth(.017,.022,r))*smooth(.076,.085,y)
    p.setXYZ(i,sa*warped,y+top*rim,ca*warped)
    // Burn down from the top. The cavity and meniscus keep their depth
    // even on the last centimetre of wax. The old runs recede into it.
    const short=warped-.823*shell*w
    const base=y<.084?y*(.084-retreat)/.084:y-retreat
    remnant.setXYZ(i,sa*short,base+top*rim*.652,ca*short)
    const thin=1-smooth(.015,.026,rad)
    wall.geometry.attributes.uv.setY(i,clamp((y+top*rim*.83)/.096-.047*top-w*9.1+.106*thin,.013,.981))
  }
  wall.geometry.setAttribute('position',remnant)
  wall.geometry.computeVertexNormals()
  wall.geometry.morphAttributes.position=[remnant]
  wall.geometry.morphAttributes.normal=[wall.geometry.attributes.normal.clone()]
  wall.geometry.setAttribute('position',p)
  wall.geometry.computeVertexNormals()
  wall.updateMorphTargets()
  const liquid=kit.group(body,0,.08804,0)
  const lake=kit.lathe(liquid,pool,[
    [.01664,.00119],[.01623,.00105],[.01588,.00071],[.01545,.00047],[.01482,.00032],
    [.01401,.000253],[.01266,.000211],[.01024,.0002],[.0082,.000195],[.0061,.000188],
    [.00467,.000195],[.00354,.000211],[.00267,.000243],[.00204,.000314],[.00159,.000417],
    [.00121,.000613],[.00091,.00088],[.00067,.00124],[0,.00124]
  ],0,0,0,152)
  lake.name='Liquid wax'
  lake.onBeforeRender=liquidLight.view
  const water=lake.geometry.attributes.position
  for(let i=0;i<water.count;i++){
    const a=Math.atan2(water.getX(i),water.getZ(i)),r=Math.hypot(water.getX(i),water.getZ(i))
    const shift=r+contact(a)*smooth(.004,.016,r)
    const x=Math.sin(a)*shift,z=Math.cos(a)*shift
    const surface=water.getY(i)+.000017*(blemish(x*462,z*462)-.5)
    water.setXYZ(i,x,surface,z)
    lake.geometry.attributes.uv.setXY(i,.5+Math.sin(a)*r/.0334,.5+Math.cos(a)*r/.0334)
  }
  lake.geometry.computeVertexNormals()
  const knot=kit.group(stand,0,.132,0)
  const wick=kit.surface(0x1e100d,.94,0,{bumpMap:stipple(kit),bumpScale:.000036})
  const ash=kit.surface(0x41332c,.98,0,{emissive:0xf74312,emissiveMap:stipple(kit)})
  const coals=kit.surface(0x211815,.79,0,{emissive:0xff4810})
  const curve=new CatmullRomCurve3([
    new Vector3(0,-.00066,0),new Vector3(.00028,.0031,0),
    new Vector3(-.00022,.0063,0),new Vector3(-.00145,.0091,.00031),
    new Vector3(-.00257,.01019,.00046)
  ])
  const uv=new Vector3()
  for(let strand=0;strand<3;strand++){
    const path=[]
    for(let i=0;i<30;i++){
      const v=i/29,a=v*TAU*3.92+strand*TAU/3,r=.000311+.000123*v*v
      curve.getPoint(v,uv)
      path.push([uv.x+r*Math.cos(a),uv.y,uv.z+r*Math.sin(a)])
    }
    kit.tube(knot,wick,path,.000375,47,5)
  }
  kit.sphere(knot,ash,-.00252,.01023,.00044,.000972,.000858,.000944,12)
  kit.tube(knot,coals,[[-.00242,.01041,-.00036],[-.00278,.01063,.00019],[-.00336,.01039,.00078]],.000297,8,7)
  const mount=kit.group(knot,-.00065,.00236,0)
  function animate(t,power,fuel,glow,palette,source) {
    wall.morphTargetInfluences[0]=1-fuel
    liquid.position.y=.08804-retreat*(1-fuel)
    knot.position.y=.132-retreat*(1-fuel)
    const flicker=power*(.42+.556*source.radiance)
    const wet=clamp(Math.sqrt(glow)*1.3)
    liquidLight.update(t,source,palette,flicker*wet)
    wax.emissiveIntensity=flicker*.931
    pool.emissiveIntensity=flicker*.983+glow*.054
    pool.color.setRGB(.806-.48*wet,.615-.471*wet,.422-.376*wet)
    pool.roughness=.38-.208*wet
    pool.clearcoatRoughness=.36-.244*wet
    ash.emissiveIntensity=Math.max(flicker,glow*.76)*.477
    coals.emissiveIntensity=2.6*Math.max(flicker,glow)
  }
  return {mount,animate,combustible:'wax'}
}

export function match(kit) {
  const grain=periodic(128,739)
  const fiber=kit.map(pixels(192,(u,v,c)=>{
    const x=u+grain(u*5,v*3)*.039
    const light=151+66*grain(x*32,v*6)+38*grain(x*128,v*24)
    c[0]=light;c[1]=light*.76;c[2]=light*.47
  }),192,192,true)
  const wood=kit.surface(0xffefd7,.79,0,{map:fiber,bumpMap:fiber,bumpScale:.000058})
  const band=kit.map(pixels(128,(u,v,c)=>{
    const f=grain(21*u,31*v)
    const point=.048+.116*grain(u*7,v*4)+.034*f
    const pulse=Math.exp(-((v-point)**2)*519)*(.34+.68*f)
    const heat=(pulse+.117*grain(u*41,v*9))*smooth(.55,.28,v)
    c[0]=255*heat;c[1]=172*heat**1.61;c[2]=81*heat*heat
  }),128,128)
  const ash=kit.surface(0x39271f,.968,0,{map:stipple(kit),emissiveMap:band,emissive:0xff5517,bumpMap:stipple(kit),bumpScale:.000051})
  // Dark flakes of binder sit on the head. Ember light comes through
  // the broken shell in small patches near the wood-to-head junction.
  const powder=kit.map(pixels(192,(u,v,c)=>{
    const a=TAU*u,x=Math.cos(a)*5,z=Math.sin(a)*5
    const n=grain(x+3*v,z+7*v)*.43+grain(x*3+9*v,z*3-v)*.32+grain(64*u,v*102)*.25
    const edge=(1-smooth(.16,.42,Math.abs(v-.39)))*.56
    const hot=clamp(smooth(.427,.774,n+edge*.052)**2*(.47+edge)+.062)
    c[0]=255*hot;c[1]=222*hot**1.65;c[2]=108*hot**3
  }),192,192)
  const red=kit.surface(0x271815,.944,0,{map:stipple(kit),bumpMap:powder,bumpScale:.000087,emissive:0xff5810,emissiveMap:powder})
  const stick=kit.group(kit.object,-.024,.002,0)
  stick.rotation.z=-.92
  const head=kit.sphere(stick,red,0,.0475,0,.00197,.0038,.00194,43)
  const points=head.geometry.attributes.position
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
    const crumble=grain(x*8+y*3,z*11-y*8)-.5
    const r=1+.081*Math.sin(8*x+7*y+z)*Math.cos(6*y+8*z)+.127*crumble
    points.setXYZ(i,x*r*(1-.171*y),y*r,z*r)
  }
  head.geometry.computeVertexNormals()
  const raw=kit.box(stick,wood,0,.021,0,.00235,.042,.00235)
  raw.geometry=kit.own(new BoxGeometry(1,1,1,5,21,5))
  const shaft=raw.geometry.attributes.position
  for(let i=0;i<shaft.count;i++){
    const x=shaft.getX(i),v=shaft.getY(i)+.5,z=shaft.getZ(i)
    const worn=1-.079*smooth(.56,.71,Math.hypot(x,z))+.028*(grain(x*7+v*6,z*4)-.5)
    shaft.setXYZ(i,x*worn+.021*Math.sin(v*6),v-.5,z*worn)
  }
  raw.geometry.computeVertexNormals()
  const burnt=kit.mesh(stick,new BoxGeometry(1,1,1,4,19,4),ash)
  const vertex=burnt.geometry.attributes.position
  const rest=vertex.clone()
  for(let i=0;i<vertex.count;i++){
    const x=vertex.getX(i),v=vertex.getY(i)+.5,z=vertex.getZ(i)
    const r=.00219*(1-.171*v+.102*grain(x*7+v*5,z*9))
    rest.setXYZ(i,x*r,v+.013*(grain(x*9,z*7)-.5),z*r)
  }
  let remaining=-1
  const mount=kit.group()
  const origin=new Vector3()
  function contract(fuel){
    remaining=fuel
    const point=.006+.036*fuel
    raw.position.y=point*.5
    raw.scale.y=point
    // Arc length contracts as the char bends under its own weight.
    // The crumbling head stays on the tangent at the end of the stick.
    const loss=1-fuel, angle=.069+1.084*loss**1.43
    const radius=(.04796-point)*(1-.131*loss)/angle
    burnt.position.y=point-.00046
    for(let i=0;i<rest.count;i++){
      const a=rest.getY(i)*angle,side=rest.getX(i)
      vertex.setXYZ(i,radius-(radius-side)*Math.cos(a),(radius-side)*Math.sin(a),rest.getZ(i))
    }
    vertex.needsUpdate=true
    burnt.geometry.computeVertexNormals()
    burnt.geometry.computeBoundingSphere()
    head.position.set(radius*(1-Math.cos(angle)),burnt.position.y+radius*Math.sin(angle),0)
    head.rotation.z=-angle
    head.scale.x=head.scale.z=.00124+.00073*fuel
    head.scale.y=.00239+.00141*fuel
    stick.updateMatrix()
    origin.set(0,point+.00297*smooth(.36,1,fuel)+.000821,0).applyMatrix4(stick.matrix)
    mount.position.copy(origin)
  }
  function animate(t,power,fuel,glow,palette,source) {
    if(fuel!==remaining)contract(fuel)
    // Burn the red binder first. A brief incandescent patch survives
    // under the flakes as the flame moves down the wooden shaft.
    const age=source.ignitionAge??(source.cutAge==null?Infinity:t-source.cutAge)
    const fresh=(1-smooth(.018,.341,age))*smooth(.86,.99,fuel)
    const catchLight=smooth(.017,.107,age)*(1-smooth(.17,.61,age))
    ash.emissiveIntensity=glow*(.769+.166*Math.sin(13*t)+.64*catchLight)
    red.emissiveIntensity=(.614+.124*Math.sin(t*7)+4.78*catchLight)*glow*fuel**3
    red.color.setRGB(.036+fuel*.016+fresh*.742,.021+.009*fuel+.048*fresh,.014+.004*fuel+.017*fresh)
  }
  return {mount,animate,combustible:'wood'}
}

function roundCase(kit,parent,m,x,y,z,width,height,depth,r=.003) {
  const a=width/2,b=height/2,s=new Shape()
  s.moveTo(-a+r,-b)
  s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
  s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b)
  s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r)
  s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
  const g=new ExtrudeGeometry(s,{depth:depth-2*r,bevelSegments:4,steps:1,bevelSize:r*.58,bevelThickness:r,curveSegments:5})
  g.translate(0,0,-(depth-2*r)*.5)
  return kit.mesh(parent,g,m,x,y,z)
}

export function lighter(kit) {
  const brass=metal(kit,0xc18a46,.32,.82,.000018), rim=metal(kit,0xeed89f,.24,.83,.00001)
  const steel=metal(kit,0xa9a59b,.37,.79,.00002), dark=metal(kit,0x262532,.4,.72,.000026)
  const voids=kit.surface(0x0c0b09,.85)
  const base=kit.group()
  roundCase(kit,base,brass,0,.019,0,.034,.037,.014,.0021)
  roundCase(kit,base,dark,0,.019,.0068,.027,.028,.0014,.0006)
  for(let i=-2;i<=2;i++){
    const bar=kit.box(base,rim,i*.00335,.019,.00757,.00044,.012-Math.abs(i)*.002,.00029)
    bar.rotation.z=-.36
  }
  const lid=kit.group(base,-.018,.037,0)
  lid.rotation.z=2.14
  roundCase(kit,lid,brass,.017,.009,0,.0335,.017,.014,.0019)
  kit.box(lid,dark,.017,-.00002,0,.03,.0006,.0096)
  kit.rod(base,rim,[-.018,.037,-.0056],[-.018,.037,.0056],.00144)
  for(const z of [-.004,0,.004])kit.rod(base,steel,[-.018,.037,z-.001],[-.018,.037,z+.001],.00162)
  kit.box(base,rim,0,.0348,.0068,.031,.00068,.00092)
  kit.box(base,rim,0,.0036,.0068,.031,.00068,.00092)
  for(const side of [-1,1])kit.box(base,rim,.014*side,.019,.0068,.00054,.029,.00092)
  kit.box(base,steel,0,.038,0,.032,.0024,.011)
  const shield=new Shape()
  shield.moveTo(-.0092,-.007);shield.lineTo(.0092,-.007)
  shield.lineTo(.0092,.00566);shield.quadraticCurveTo(.0092,.007,.00786,.007)
  shield.lineTo(-.00786,.007);shield.quadraticCurveTo(-.0092,.007,-.0092,.00566)
  shield.closePath()
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    const vent=new Path()
    // Stagger the seam on each circle. Rows of exactly collinear rim
    // vertices can leave zero-area triangles between adjacent cutouts.
    const start=(3*i+j)*.0299
    vent.absarc(-.00644+i*.00429,-.0022+j*.005,.00127,start,start+TAU,true)
    shield.holes.push(vent)
  }
  const cheek=new ExtrudeGeometry(shield,{depth:.00055,steps:1,bevelSegments:2,bevelSize:.000078,bevelThickness:.000079,curveSegments:9})
  const uv=cheek.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*23+.41,uv.getY(i)*23+.267)
  for(const side of [-1,1])kit.mesh(base,cheek,steel,-.004,.0455,side*.0054-.000275)
  kit.box(base,steel,-.013,.0456,0,.00073,.014,.0108)
  for(const z of [-.0034,.0034]){
    kit.rod(base,dark,[.007,.0392,z],[.009,.044,z],.00286,.002,14)
  }
  // A spring-loaded cap, a steel wheel and a short fan of hot flint.
  // Keep the wheel teeth in a single rigid batch in their rotating frame.
  const wheel=kit.group(base,.009,.044,0)
  kit.rod(wheel,dark,[0,0,-.004],[0,0,.004],.0042,.0042,36)
  for(let i=0;i<22;i++){
    const a=TAU*i/22
    const bar=kit.box(wheel,steel,Math.cos(a)*.0042,Math.sin(a)*.0042,0,.00042,.00043,.007)
    bar.rotation.z=a
  }
  batchRigid(kit,wheel)
  kit.rod(base,rim,[.009,.044,-.006],[.009,.044,.006],.0014)
  kit.cylinder(base,voids,-.004,.0456,0,.00146,.0017,.012,16)
  const mount=kit.group(base,-.004,.049,0)
  const heat=kit.unlit(0xffffff,{transparent:true,blending:AdditiveBlending,depthWrite:false})
  const grit=kit.group(mount,.01,-.001,0)
  const rnd=random(kit.seed+2922)
  const flakes=Array.from({length:8},()=>{
    const track=kit.box(grit,heat,0,0,0,.0021,.00014,.00014)
    track.name='Flint'
    return {track,delay:.1+.056*rnd(),speed:.158+.122*rnd(),rise:.078+.109*rnd(),side:.079*rnd()-.039}
  })
  lid.name='Spring cap'
  wheel.name='Striker'
  return {mount,moving:[wheel,lid],animate(t,power,fuel,glow,palette,source){
    const age=source.ignitionAge??1
    const on=source.lit
    const travel=on?age:source.cutAge
    const open=on?smooth(.0,.109,travel):1-smooth(.002,.127,travel)
    const stop=travel-(on?.109:.127)
    const rebound=stop>0&&stop<.136?Math.sin(stop*49)*Math.exp(-34*stop):0
    lid.rotation.z=2.14*open+(on?-.116:.087)*rebound
    wheel.rotation.z=on?2.16*smooth(.074,.164,age):2.16
    grit.visible=on&&age>.094&&age<.253
    if(!grit.visible)return
    heat.color.setRGB(16,6.4,.91)
    for(const f of flakes){
      const u=age-f.delay
      const y=f.rise*u-1.42*u*u
      f.track.visible=u>0&&u<.083&&y>-.002
      f.track.position.set(-f.speed*u,y,u*f.side)
      f.track.rotation.z=Math.atan2(f.rise-2.84*u,-f.speed)
      f.track.scale.x=.0032*(1-smooth(.026,.079,u))
    }
  }}
}

// The glass has no scene-colour dependency. View-dependent reflectance
// keeps the flame visible on axis and picks up the room at grazing angles.
export async function prepareChimney(kit,renderer){
  const props={color:0xc2bdb2,roughness:.109,metalness:.71,transparent:true,
    opacity:1,side:FrontSide,depthWrite:false,clearcoat:.9,clearcoatRoughness:.14}
  if(renderer?.isWebGPURenderer){
    const [{MeshPhysicalNodeMaterial},{normalView,positionViewDirection}]=await Promise.all([
      import('three/webgpu'),import('three/tsl')])
    kit.glass=kit.own(new MeshPhysicalNodeMaterial(props))
    const cosine=normalView.dot(positionViewDirection).abs().saturate()
    kit.glass.opacityNode=cosine.oneMinus().pow(2.39).mul(.794).add(.093)
  }else{
    kit.glass=kit.own(new MeshPhysicalMaterial(props))
    kit.glass.customProgramCacheKey=()=> 'firey-chimney'
    kit.glass.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float cosine=clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0);
        diffuseColor.a=.093+.794*pow(1.0-cosine,2.39);
        #include <opaque_fragment>
      `)
    }
  }
}

export function oilLamp(kit) {
  const brass=metal(kit,0xb87a31,.39,.82,.000078),rim=metal(kit,0xffcf78,.27,.87,.000048)
  const iron=metal(kit,0x44332b,.4,.84,.000045),base=kit.group()
  kit.lathe(base,brass,[[0,0],[.066,0],[.071,.003],[.071,.008],[.062,.013],[.057,.023],[.064,.042],[.064,.055],
    [.061,.061],[.046,.072],[.029,.075],[.029,.083],[.023,.085],[0,.085]])
  for(const [r,y,t] of [[.07,.006,.002],[.062,.015,.001],[.064,.048,.002],[.064,.054,.001],[.03,.076,.002]])kit.ring(base,rim,0,y,0,r,t)
  const shape=[[.036,.084],[.048,.09],[.058,.108],[.061,.132],[.059,.146],[.052,.159],[.036,.177],[.03,.209],[.034,.23]]
  const section=new CatmullRomCurve3(shape.map(([x,y])=>new Vector3(x,y,0)))
  const globe=kit.lathe(base,kit.glass,section.getPoints(51).map(p=>[p.x,p.y]),0,0,0,96)
  const p=globe.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getX(i),p.getZ(i)),height=p.getY(i)
    const flaw=1+.0017*Math.cos(a*11+height*94)+.0012*Math.sin(a*7-height*45)
    p.setXYZ(i,p.getX(i)*flaw,height,p.getZ(i)*flaw)
  }
  globe.geometry.computeVertexNormals()
  globe.renderOrder=8
  kit.ring(base,iron,0,.089,0,.047,.0013,64)
  for(const s of [-1,1]){
    kit.ring(base,brass,0,.221+s*.0033,0,.0334,.00147,52)
  }
  kit.lathe(base,iron,[[.016,.081],[.042,.082],[.042,.087],[.031,.09],[.024,.093],[.018,.099],[0,.099]])
  kit.cylinder(base,brass,0,.102,0,.013,.017,.013)
  // The flat braided wick runs between the rolled lips of the burner.
  for(const z of [-.00291,.00291]){
    kit.box(base,iron,0,.1103,z,.0153,.005,.0013)
    kit.rod(base,rim,[-.0078,.11259,z],[.0078,.11259,z],.00061)
  }
  const fibre=kit.surface(0x3c2214,.93,0,{map:stipple(kit),bumpMap:stipple(kit),bumpScale:.000071,emissive:0xff5014,emissiveMap:stipple(kit)})
  const strip=kit.box(base,fibre,0,.112,0,.01071,.008,.0036)
  strip.geometry=kit.own(new BoxGeometry(1,1,1,24,3,4))
  const threads=strip.geometry.attributes.position
  for(let i=0;i<threads.count;i++){
    const x=threads.getX(i),y=threads.getY(i),z=threads.getZ(i)
    threads.setXYZ(i,x,y+(.5+y)*(.043*Math.sin(53*x+7*z)-.281*x*x),z)
  }
  strip.geometry.computeVertexNormals()
  for(let j=0;j<15;j++){
    const x=(j-7)*.000695
    kit.tube(base,fibre,[[x-.00023,.1126,.00183],[x+.00031,.1147,.00191],
      [x,.116+.00045*Math.cos(21.3*j),.00104]],.000267,6,4)
  }
  for(let i=0;i<18;i++) {
    const a=TAU*i/18
    kit.sphere(base,iron,.033*Math.cos(a),.0895,.033*Math.sin(a),.0025,.001,.0025,9)
  }
  for(const s of [-1,1]){
    kit.tube(base,brass,[[s*.047,.06,0],[s*.077,.076,0],[s*.077,.185,0],[s*.068,.221,0],[s*.036,.232,0]],.0062,26,12)
    kit.sphere(base,rim,s*.073,.211,0,.0082)
    kit.tube(base,iron,[[s*.074,.211,0],[s*.076,.277,-.024],[s*.052,.319,-.038],[0,.339,-.042]],.0019,28)
  }
  for(let i=0;i<4;i++){
    const a=TAU*i/4+.68
    const p=(r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r]
    kit.tube(base,iron,[p(.044,.088),p(.064,.12),p(.064,.145),p(.05,.186),p(.043,.229)],.00125,26)
  }
  kit.lathe(base,brass,[[.03,.223],[.05,.224],[.052,.228],[.04,.235],[.032,.242],[.032,.257],[.022,.259],[.012,.272],[0,.274]])
  for(const [y,r] of [[.226,.051],[.24,.033],[.255,.033]])kit.ring(base,rim,0,y,0,r,.0017)
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    kit.sphere(base,iron,Math.cos(a)*.032,.248,Math.sin(a)*.032,.003,.0056,.003,10)
  }
  const hook=kit.ring(base,iron,0,.284,0,.012,.002)
  hook.rotation.x=0
  kit.rod(base,rim,[.004,.072,.036],[.008,.076,.067],.0025)
  kit.rod(base,brass,[.008,.076,.067],[.008,.076,.071],.008,.0079,34)
  for(let i=0;i<27;i++){
    const a=TAU*i/27
    const knurl=kit.box(base,rim,.008+.00792*Math.cos(a),.076+.00792*Math.sin(a),.069,.00053,.00084,.00366)
    knurl.rotation.z=a
  }
  kit.rod(base,iron,[.008,.076,.071],[.008,.076,.0716],.0042,.0038,24)
  kit.box(base,rim,.008,.076,.07166,.0052,.00064,.0003).rotation.z=.719
  return {mount:kit.group(base,0,.1112,0),animate(t,power){fibre.emissiveIntensity=.33*power}}
}

export function igniter(kit) {
  const holder=metal(kit,0x57585b,.34,.7,.000016)
  const tip=metal(kit,0xba7956,.37,.67,.000009)
  const rod=metal(kit,0x847b71,.43,.84,.000011)
  const ceramic=kit.surface(0xe4ddca,.31,.05,{bumpMap:stipple(kit),bumpScale:.000009})
  const base=kit.group()
  for(const s of [-1,1]) {
    const axis=kit.group(base,s*.023,.022,0)
    axis.rotation.z=s*.16
    const insulator=kit.group(axis)
    insulator.rotation.z=-s*Math.PI/2
    kit.cylinder(insulator,holder,0,.026,0,.006,.006,.044,44)
    kit.cylinder(insulator,rod,0,.032,0,.0092,.0092,.009,6)
    const profile=[[0,.002],[.0046,.002],[.0052,.0027],[.0056,.0065],[.0061,.007]]
    for(let i=0;i<5;i++){
      const y=.0075+.004*i
      profile.push([.0061,y],[.00776,y+.00081],[.0081,y+.00157],[.00787,y+.00231],[.00626,y+.00364])
    }
    profile.push([.0061,.028],[.0048,.028])
    kit.lathe(insulator,ceramic,profile,0,0,0,52)
    kit.ring(insulator,rod,0,.00268,0,.0054,.00047)
    kit.ring(insulator,tip,0,.0062,0,.00565,.00031)
    kit.lathe(insulator,tip,[[0,-.0138],[.00132,-.0138],[.00192,-.0095],[.00215,-.0045],
      [.00374,-.0028],[.00382,-.0022],[.00388,.0021],[0,.0021]],0,0,0,36)
    kit.cylinder(insulator,rod,0,-.0149,0,.00115,.00059,.003,32)
    kit.ring(insulator,holder,0,.00081,0,.00379,.00021)
    kit.ring(insulator,holder,0,-.0017,0,.00375,.00019)
  }
  const mount=kit.group(base,0,.01939,0)
  const ion=kit.unlit(0xffffff,{side:DoubleSide})
  const haze=kit.unlit(0x6462ff,{transparent:true,opacity:.2,depthWrite:false,blending:AdditiveBlending,side:DoubleSide})
  const points=Array.from({length:25},(_,i)=>[-.00681+i*.01362/24,0,0])
  const core=kit.tube(mount,ion,points,.000074,24,7)
  const envelope=kit.tube(mount,haze,points,.00048,24,7)
  haze.forceSinglePass=true
  for(const s of [-1,1])kit.sphere(mount,ion,s*.006824,0,0,.000183,.000298,.000266,10)
  function animate(t,power,fuel,glow,palette,state) {
    const age=t-(state.burstAt??t)
    const arc=smooth(.064,.222,power)
    ion.visible=core.visible=envelope.visible=arc>.003
    if(!core.visible)return
    const luminosity=power*arc
    ion.color.setRGB(17*luminosity,23*luminosity,46*luminosity)
    haze.opacity=.361*luminosity
    const rnd=random(Math.floor(t*23)+kit.seed)
    const bow=(rnd()-.31)*.00138+.00172*smooth(.0,.13,age)
    for(let i=0;i<=24;i++){
      const f=i/24, curve=Math.sin(Math.PI*f)
      const y=curve*(bow+.00053*Math.sin(f*13.4+t*63)+.00021*Math.sin(f*27.3+t*37)+.00042*(rnd()-.5))
      const z=curve*(.00049*Math.sin(f*14.14+t*27)+.00026*(rnd()-.5))
      const tip=1-smooth(.027,.121,Math.min(f,1-f))
      const radius=(.000046+.000024*rnd())*(.87+.51*power+tip*1.35)
      for(let j=0;j<=7;j++){
        const angle=j/7*TAU, u=Math.cos(angle),v=Math.sin(angle)
        core.geometry.attributes.position.setXYZ(i*8+j,points[i][0],y+radius*u,z+radius*v)
        const radiusAir=.000458+.000417*tip
        envelope.geometry.attributes.position.setXYZ(i*8+j,points[i][0],y+radiusAir*u,z+radiusAir*v)
      }
    }
    core.geometry.attributes.position.needsUpdate=true
    envelope.geometry.attributes.position.needsUpdate=true
  }
  return {mount,animate}
}
