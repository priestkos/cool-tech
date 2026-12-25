import { DoubleSide, Vector3, Vector4, Shape, ExtrudeGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { hearth } from './charcoal.js'
import { reflectiveSurface } from './shader.js'
import { metal, stipple, pixels, towMaps } from './workshop.js'
import { periodic, random, TAU, clamp, smooth } from './math.js'

function seasonedWood(kit) {
  return kit.share('oak grain',()=>{
    const noise=periodic(128,97),rand=random(78)
    const map=kit.map(pixels(256,(u,v,c)=>{
      const x=u+(noise(u*8,v*4)-.5)*.043
      const value=49+58*noise(x*32,v*4)+48*noise(x*128,v*8)+29*rand()
      c[0]=value;c[1]=value*.61;c[2]=value*.32
    }),256,256,true)
    return kit.surface(0xe4c49d,.79,0,{map,bumpMap:map,bumpScale:.0018})
  })
}

export function firewood(kit,preset) {
  const ash=preset==='embers'
  const logs=hearth(kit,kit.object,{radius:.485,logs:ash?4:5,spent:ash})
  const mount=kit.group(kit.object,0,ash?.059:.063,0)
  const ports=ash?[{}]:[{width:1.119,height:1.307}]
  function animate(t,power,fuel,glow) {
    logs.update(t,glow*(ash?.79:1),fuel)
    mount.position.y=(ash?.059:.063)*logs.object.scale.y
    mount.scale.set(.5+.5*logs.object.scale.y,.43+.57*logs.object.scale.y,.5+.5*logs.object.scale.y)
  }
  return {mount,animate,combustible:'wood',ports,logs}
}

export function torch(kit,preset) {
  const wood=seasonedWood(kit), copper=metal(kit,0xb06428,.48,.78)
  const iron=metal(kit,0x524744,.42,.81),black=metal(kit,0x231e21,.7,.62)
  const sconce=preset==='sconce'
  const base=kit.group()
  if(sconce) {
    const plate=kit.group(kit.object,0,.32,0)
    kit.box(plate,iron,0,0,-.013,.105,.38,.026)
    for(const s of [-1,1]){
      const foot=kit.box(plate,iron,0,s*.199,-.012,.077,.077,.024)
      foot.rotation.z=Math.PI*.25
      for(const x of [-.032,.032])kit.rod(plate,copper,[x,.157*s,-.003],[x,.157*s,.01],.008,.007,6)
    }
    kit.tube(plate,iron,[[0,-.132,0],[0,-.141,.089],[0,-.052,.172],[0,-.021,.18]],.014,25)
    kit.rod(plate,iron,[0,.034,-.012],[0,.034,.228],.016)
    kit.ring(plate,copper,0,.039,.192,.041,.009)
    kit.ring(plate,iron,0,-.013,.183,.034,.008)
    base.position.set(0,.054,.14)
    base.rotation.x=.175
  }
  kit.cylinder(base,wood,0,.33,0,.036,.022,.66,26)
  kit.cylinder(base,iron,0,.028,0,.024,.021,.056)
  for(const [y,r] of [[.021,.023],[.052,.024],[.483,.034],[.537,.036],[.574,.036]])kit.ring(base,copper,0,y,0,r,.0031)
  kit.cylinder(base,black,0,.514,0,.036,.034,.064)
  const tar=kit.surface(0xe4cabb,.93,0,{...towMaps(kit),bumpScale:.00136,emissive:0xff9f47})
  const folds=periodic(128,kit.seed+37)
  const cut=[[0,.567],[.041,.574]]
  for(let i=0;i<42;i++)cut.push([.045+.018*i/42,.578+.154*i/42])
  cut.push([.062,.737],[.057,.742],[.039,.739],[.022,.734],[0,.733])
  const cloth=kit.lathe(base,tar,cut,0,0,0,76)
  const pos=cloth.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const a=cloth.geometry.attributes.uv.getX(i)*TAU
    const x=pos.getX(i),z=pos.getZ(i),h=pos.getY(i)
    const v=(h-.567)/.174
    const patch=folds(x*62+12*v,z*59+7*v)-.5
    const fold=Math.sin(38.4*v+a+patch*.85+Math.sin(3*a)*1.76)
    const scale=1+.109*patch+.043*fold+.041*Math.sin(7*a+.48*v)
    const crown=smooth(.74,1,v)*smooth(.011,.048,Math.hypot(x,z))
    const y=h+(.023*patch+.0081*Math.sin(a*7+.18)+.009*Math.sin(a*3))*crown
    pos.setXYZ(i,x*scale,y,z*scale)
    cloth.geometry.attributes.uv.setY(i,clamp(.015+v*.93+.038*patch,.011,.975))
  }
  cloth.geometry.computeVertexNormals()
  const tattered=kit.group(base)
  for(let i=0;i<21;i++){
    const a=TAU*(i+.33)/21
    const r=.038+.021*kit.rand(),x=r*Math.cos(a),z=r*Math.sin(a)
    const y=.737+.022*kit.rand()
    kit.tube(tattered,tar,[[x*.86,.691,z*.86],[x,.721,z],[x*.87,y,z*.81],
      [x+.011*Math.sin(a),y+.003,z-.006*Math.cos(a)]],.00081+.0034*kit.rand(),7,5)
  }
  for(let i=0;i<8;i++){
    const a=TAU*i/8
    const u=Math.cos(a),v=Math.sin(a)
    kit.tube(base,iron,[[u*.035,.537,v*.035],[u*.057,.597,v*.057],[u*.066,.691,v*.066],[u*.074,.732,v*.074]],.0043,11)
    kit.sphere(base,copper,u*.068,.688,v*.068,.0058,.006,.0058,12)
  }
  for(const [r,y] of [[.047,.58],[.056,.603],[.066,.688],[.073,.726]])kit.ring(base,iron,0,y,0,r,.0063)
  const mount=kit.group(base,0,.691,0)
  mount.rotation.x=-base.rotation.x
  return {mount,animate(t,power,fuel,glow){tar.emissiveIntensity=glow*(2.91+.26*Math.sin(t*5.372)+.17*Math.sin(t*9.482)+.41*Math.cos(t*2.42))}}
}

export const bowlFeet=Array.from({length:3},(_,i)=>{
  const a=TAU*i/3+.21
  return [Math.cos(a),Math.sin(a)]
})

export function brazier(kit) {
  const iron=metal(kit,0x64636a,.486,.714), rim=metal(kit,0xae6a33,.43,.85)
  const body=kit.group()
  kit.lathe(body,iron,[[0,.163],[.091,.163],[.176,.176],[.268,.21],[.356,.277],[.431,.365],
    [.46,.427],[.461,.439],[.447,.438],[.42,.372],[.34,.285],[.258,.222],[.153,.191],[0,.181]],0,0,0,72)
  kit.ring(body,iron,0,.437,0,.456,.0098,80)
  kit.ring(body,rim,0,.412,0,.454,.004,72)
  kit.ring(body,iron,0,.179,0,.185,.021)
  for(const [x,z] of bowlFeet){
    kit.rod(body,iron,[x*.193,.188,z*.193],[x*.321,.011,z*.321],.021,.017,10)
    kit.cylinder(body,iron,x*.321,.007,z*.321,.029,.031,.014,14)
    kit.rod(body,rim,[x*.194,.184,z*.194],[x*.208,.166,z*.208],.023,.022,10)
  }
  const logs=hearth(kit,body,{radius:.354,y:.267})
  const mount=kit.group(body,0,.347,0)
  return {mount,logs,combustible:'wood',animate(t,power,fuel,glow){
    logs.update(t,glow,fuel)
    mount.position.y=.29+.072*logs.object.scale.y
  }}
}

export function ventLight(t,glow,pulse){
  return glow*(.35+1.6*pulse+.24*Math.sin(t*8.69)+.18*Math.cos(t*4.631))
}

export function barrel(kit) {
  const rust=periodic(128,759)
  const paint=kit.map(pixels(384,(u,v,c)=>{
    const patch=rust(u*8,v*6)
    const a=rust(u*27,v*8),b=rust(u*64+patch,v*32),f=rust(u*128+patch,v*128)
    const seam=smooth(.002,.047,Math.min(v,1-v))
    const worn=smooth(.512,.704,patch*.441+a*.22+b*.24+f*.087+.139*rust(u*128,v*8)-.05+.232*(1-seam))
    const stripe=(v>.251&&v<.287)||(v>.704&&v<.735)
    const q=(.61+.37*f)*(.47+.53*seam)
    const ventY=Math.min(Math.abs(v*.85-.089),Math.abs(v*.85-.758))
    c[3]=Math.hypot((u*16-Math.round(u*16))*.11349,ventY)>.011?255:0
    c[0]=q*((stripe?192:56)*(1-worn)+worn*(126+a*54))
    c[1]=q*((stripe?158:87)*(1-worn)+worn*(52+f*46))
    c[2]=q*((stripe?106:99)*(1-worn)+worn*(14+b*38))
  }),384,384,true)
  const shell=kit.surface(0xfff0de,.56,.58,{map:paint,alphaTest:.49,bumpMap:kit.steel??paint,bumpScale:.00043,side:DoubleSide})
  const iron=metal(kit,0x584139,.52,.71)
  const lip=metal(kit,0x856254,.46,.74)
  kit.cylinder(kit.object,shell,0,.425,0,.289,.289,.85,72,true)
  for(const y of [.014,.257,.584,.844]){
    kit.ring(kit.object,iron,0,y,0,.289,.014,76)
    kit.ring(kit.object,lip,0,y+.004,0,.301,.0037,76)
  }
  const vent=kit.surface(0x211718,.87,.21,{emissive:0xff5107})
  for(const y of [.089,.758]){
    kit.cylinder(kit.object,vent,0,y,0,.267,.267,.081,80,true)
    for(let i=0;i<16;i++){
      const a=i/16*TAU
      const g=kit.group(kit.object,.287*Math.sin(a),y,.287*Math.cos(a))
      g.rotation.y=a
      const r=kit.ring(g,iron,0,0,.002,.011,.0022,14)
      r.rotation.x=0
      kit.cylinder(g,iron,0,0,-.002,.0108,.0108,.0091,16,true).rotation.x=Math.PI/2
    }
  }
  const logs=hearth(kit,kit.object,{radius:.265,y:.716,logs:5})
  return {mount:kit.group(kit.object,0,.76,0),logs,combustible:'wood',animate(t,power,fuel,glow,palette,state){
    logs.update(t,glow,fuel)
    vent.emissiveIntensity=ventLight(t,glow,state.radiance)
  }}
}

export function stove(kit) {
  const cast=metal(kit,0x39383a,.57,.67), edge=metal(kit,0x686468,.51,.73)
  const trim=metal(kit,0xd3984b,.37,.82)
  const soot=kit.surface(0x282021,.91,0,{bumpMap:stipple(kit),bumpScale:.002})
  const body=kit.group()
  function casting(m,x,y,z,w,h,d,bevel=.004){
    const g=kit.share(['stove',w,h,d,bevel].join(),()=>new RoundedBoxGeometry(w,h,d,1,bevel))
    return kit.mesh(body,g,m,x,y,z)
  }
  for(const x of [-.268,.268])for(const z of [-.179,.179]){
    kit.rod(body,cast,[x,.133,z],[x*1.09,.018,z*1.08],.034,.024,8)
    kit.cylinder(body,cast,x*1.09,.011,z*1.08,.031,.042,.022,12)
  }
  for(const y of [.144,.265,.77]){
    casting(cast,0,y,0,.668,.041,.488,.008)
    casting(edge,0,y+.022,0,.642,.012,.474)
  }
  casting(cast,0,.207,0,.624,.118,.437,.009)
  kit.box(body,soot,0,.505,-.206,.605,.485,.034)
  for(const x of [-.297,.297]){
    kit.box(body,cast,x,.517,0,.037,.493,.436)
    casting(edge,x,.52,.215,.041,.493,.023)
    for(const z of [-.165,-.1,-.035,.03,.095,.16])kit.box(body,edge,x*1.06,.512,z,.012,.385,.011)
  }
  // Three worn refractory panels keep a dark seam at the rear of the
  // firebox. The upper course is more heavily sooted than the lower one.
  const dirty=periodic(128,kit.seed+39)
  const clay=kit.map(pixels(256,(u,v,c)=>{
    const veins=dirty(4*u,5*v)
    const soot=smooth(.3,1,v+.37*veins+.21*dirty(17*u,11*v))
    const grain=.37*veins+.26*dirty(19*u,23*v)+.25*dirty(83*u,81*v)+.12*dirty(177*u,192*v)
    const l=(.094+.56*grain)*(1-.76*soot)
    c[0]=255*l;c[1]=212*l;c[2]=173*l
  }),256,256)
  const brick=kit.surface(0x95827a,.947,0,{map:clay,bumpMap:clay,bumpScale:.00162})
  for(const s of [-1,0,1])casting(brick,s*.176,.523,-.181,.173,.446,.016,.003)
  for(const s of [-1,1])casting(brick,s*.27,.523,.012,.016,.446,.366,.003)
  const logs=hearth(kit,body,{radius:.203,y:.294,logs:4})
  casting(cast,0,.31,.215,.605,.081,.038,.006)
  casting(cast,0,.715,.215,.605,.082,.038,.006)
  for(const y of [.354,.67])casting(trim,0,y,.233,.537,.005,.009,.0023)
  for(const x of [-.274,.274])casting(cast,x,.513,.219,.038,.378,.037,.006)
  // A cool, slightly sooted pane. A low reflectance keeps the interior
  // legible even as the camera crosses the reflection of the flame.
  const film=kit.map(pixels(256,(u,v,c)=>{
    const rim=Math.max(Math.abs(2*u-1),Math.abs(2*v-1))
    const veil=smooth(.476,.984,rim+.137*(dirty(u*7,v*14)-.5))
    const q=.72*dirty(u*12,v*15)+.28*dirty(u*61,v*43)
    const streak=dirty(u*117,v*8)*dirty(u*43,v*29)
    c[0]=c[1]=c[2]=clamp(.064+(.21+.55*q+.347*streak)*veil+.071*q+.066*streak)*255
  }),256,256)
  const glass=kit.surface(0x1d1b19,.29,.17,{opacity:.704,transparent:true,alphaMap:film,depthWrite:false,
    bumpMap:film,bumpScale:.000263,envMapIntensity:1.04})
  kit.box(body,glass,0,.513,.231,.523,.328,.004).renderOrder=8
  const lip=metal(kit,0x645350,.51,.51)
  for(const s of [-1,1]){
    casting(lip,.266*s,.513,.237,.008,.337,.009,.003)
    for(const y of [.302,.727])kit.rod(body,edge,[s*.278,y,.231],[s*.278,y,.237],.0068,.0068,6)
    kit.box(body,edge,.319*s,.206,.003,.008,.103,.444)
    kit.box(body,lip,0,.512+s*.151,.233,.519,.004,.008)
    kit.box(body,cast,.177*s,.326,.164,.035,.067,.042)
  }
  // The log guard sits inside the closed door, just ahead of the bed.
  kit.rod(body,cast,[-.232,.394,.191],[.232,.394,.191],.0063)
  for(let i=0;i<7;i++){
    const x=(i-3)*.074
    kit.rod(body,cast,[x,.331,.177],[x,.396,.191],.0063,.0049,8)
    kit.sphere(body,cast,x,.393,.191,.0066,.008,.0068,10)
  }
  kit.rod(body,trim,[.275,.539,.232],[.275,.539,.28],.014)
  kit.rod(body,cast,[.275,.548,.278],[.275,.424,.278],.016)
  for(const y of [.426,.527])kit.cylinder(body,trim,.275,y,.278,.0164,.0164,.006,24)
  for(const y of [.409,.614]){
    kit.cylinder(body,trim,-.295,y,.238,.012,.012,.07,16)
    for(const dy of [-.028,.028])kit.ring(body,edge,-.295,y+dy,.238,.0118,.0026,24)
  }
  // Daylight cannot reach straight through the ash drawer. Recess
  // the air slots in the plate and give the damper a brass pull.
  const vent=kit.surface(0x0c0a08,.94)
  kit.box(body,vent,0,.206,.221,.473,.052,.004)
  for(const y of [.181,.231])casting(edge,0,y,.228,.484,.026,.018)
  for(let i=0;i<10;i++)casting(edge,(i-4.5)*.043,.206,.228,.019,.028,.018,.0027)
  for(const x of [-.226,.226]){
    casting(edge,x,.206,.228,.032,.029,.018,.003)
    kit.rod(body,trim,[x,.206,.232],[x,.206,.24],.0056,.0056,6)
  }
  kit.rod(body,edge,[0,.184,.236],[0,.184,.266],.0068)
  kit.sphere(body,trim,0,.184,.269,.012,.011,.009,14)
  kit.cylinder(body,cast,0,.815,-.073,.119,.135,.052)
  kit.cylinder(body,edge,0,1.396,-.073,.094,.094,1.161)
  for(const y of [.858,1.407,1.95])kit.ring(body,cast,0,y,-.073,.095,.009)
  return {mount:kit.group(body,0,.319,0),logs,combustible:'wood',animate(t,power,fuel,glow){logs.update(t,glow,fuel)}}
}

// The shallow tray catches the whole ring, with a second, much narrower
// view-dependent reflection. Sample the footprint of a cone at three
// heights. The round cap shields the opposite side of the burner.
const trayRay=`
  vec3 p=localPos.xyz;
  vec3 eye=normalize(fyViewer.xyz-p*fyViewer.w);
  vec3 n=normalize(detail.xyz+vec3(.0,.00001,.0));
  vec3 ray=reflect(-eye,n);
  float r=length(p.xz);
  vec2 port=p.xz/max(.00001,r);
  float age=fyGas.w;
  float delay=acos(clamp(dot(port,vec2(-.591,.8066)),-1.0,1.0))*.082;
  float lit=smoothstep(.0,.081,age-delay);
  float slots=.5+.5*cos(28.0*atan2(p.x,p.z));
  float falloff=1.0-smoothstep(.046,.074,r);
  float pool=falloff*(.019+.026*slots);
  float image=.0;
  if(ray.y>.003 && fyLight.w>.001){
    for(int i=0;i<3;i++){
      float h=.003+.0057*float(i);
      vec2 q=p.xz+ray.xz*((.029+h-p.y)/max(.054,ray.y))-h*fyGas.xy;
      float radius=length(q);
      vec2 dir=q/max(radius,.00001);
      float side=smoothstep(.36,.88,dot(dir,port));
      float phase=28.0*atan2(q.x,q.y);
      float face=.5+.5*cos(phase);
      float ripple=sin(fyGas.z*7.47+phase*.25);
      float delta=radius-.043-.54*h-.00041*ripple;
      float lobe=exp(-delta*delta*71013.0)*(.41+.59*face);
      float catchUp=age-.082*acos(clamp(dot(dir,vec2(-.591,.8066)),-1.0,1.0));
      image=image+lobe*side*smoothstep(.0,.081,catchUp)*(.117-.029*float(i));
    }
  }
  return vec4(fyLight.rgb*fyLight.w*(pool*lit+image),.0);
`

export async function gasRange(kit,preset,renderer) {
  const enamel=metal(kit,0x151a25,.24,.52,.00002)
  const steel=metal(kit,0x8e8d92,.34,.76,.000065)
  const brass=metal(kit,0xc58245,.43,.81,.00008)
  const cast=metal(kit,0x44424a,.64,.65,.00018)
  const base=kit.group()
  const slab=new RoundedBoxGeometry(.477,.018,.337,2,.004)
  kit.mesh(base,slab,enamel,0,.009,0)
  const fyGas=new Vector4(),fyLight=new Vector4()
  const noise=periodic(256,kit.seed+841)
  const brush=kit.map(pixels(256,(u,v,c)=>{
    const score=noise(23*u,247*v)
    const luma=.41+.197*score+.135*noise(u*37,v*64)+.119*noise(u*128,v*191)
    c[0]=c[1]=c[2]=255*luma
  }),256,256)
  const response=await reflectiveSurface(kit,renderer,{
    color:0x9b9ba0,metalness:.78,roughness:.36,side:DoubleSide,map:brush,bumpMap:brush,bumpScale:.000063
  },'fyBurnerTray',trayRay,{fyGas,fyLight})
  const tray=kit.lathe(base,response.material,[[.036,.022],[.044,.023],[.049,.0222],[.059,.02],
    [.068,.019],[.072,.0205],[.076,.023],[.079,.024],[.084,.018]],0,0,0,128)
  tray.onBeforeRender=response.view
  kit.cylinder(base,cast,0,.022,0,.042,.048,.009,84)
  kit.cylinder(base,brass,0,.027,0,.0415,.0415,.009,96)
  kit.lathe(base,cast,[[0,.039],[.028,.039],[.038,.0389],[.042,.038],[.043,.0368],[.0435,.032],[.039,.031],[0,.031]],0,0,0,104)
  kit.ring(base,steel,0,.037,0,.0427,.00037,92)
  // A machined bevel at the lip and concentric tool marks break the
  // otherwise uniform specular on the coated cast-iron cap.
  kit.ring(base,cast,0,.039,0,.0326,.00039,92)
  kit.ring(base,metal(kit,0x64636a,.51,.73,.000043),0,.03896,0,.03314,.00014,100)
  kit.ring(base,steel,0,.0227,0,.0477,.00029,100)
  kit.ring(base,brass,0,.03124,0,.04157,.00025,100)
  kit.ring(base,steel,0,.022,0,.061,.0004,96)
  const rail=new Shape()
  rail.moveTo(.052,.073);rail.lineTo(.119,.073)
  rail.lineTo(.119,.018);rail.lineTo(.101,.018)
  rail.lineTo(.101,.042);rail.quadraticCurveTo(.101,.055,.083,.059)
  rail.lineTo(.053,.065);rail.closePath()
  const trivet=new ExtrudeGeometry(rail,{depth:.006,bevelSegments:3,bevelSize:.0016,bevelThickness:.001,curveSegments:9})
  trivet.translate(0,0,-.003)
  const bore=kit.surface(0x0d0e16,.88,.13)
  for(let i=0;i<28;i++){
    const a=TAU*i/28,x=Math.cos(a),z=Math.sin(a)
    kit.rod(base,brass,[x*.04,.029,z*.04],[x*.04184,.029,z*.04184],.00256,.00224,16)
    kit.rod(base,bore,[x*.04182,.029,z*.04182],[x*.04199,.029,z*.04199],.00193,.00194,16)
  }
  for(let i=0;i<4;i++){
    const a=TAU*i/4+.44,x=Math.cos(a),z=Math.sin(a)
    kit.mesh(base,trivet,cast).rotation.y=-a
    kit.cylinder(base,cast,x*.11,.022,z*.11,.009,.009,.008,12)
  }
  kit.ring(base,cast,0,.024,0,.11,.0045,92)
  const plug=kit.surface(0xd8d1c2,.32,.021,{bumpMap:stipple(kit),bumpScale:.000011})
  kit.lathe(base,plug,[[.0036,.0195],[.0036,.0227],[.0031,.0232],[.0031,.0294],[.00283,.0307],[.0024,.031],[0,.031]],-.03,0,.041,28)
  kit.ring(base,steel,-.03,.0228,.041,.00391,.00042,32)
  kit.cylinder(base,steel,-.03,.031,.041,.00073,.00089,.004,12)
  const flame=kit.group(base,0,.029,0)
  const ceramic=kit.unlit(0xffffff)
  const spark=kit.tube(flame,ceramic,[[-.03,.004, .041],[-.0291,.00458,.0397],
    [-.0288,.0043,.0386],[-.0281,.00472,.0383],[-.02737,.00421,.0368],[-.02559,.0039,.0346]],.000112,14,5)
  return {mount:flame,animate(t,power,fuel,glow,palette,source){
    const age=source.ignitionAge
    fyGas.set(source.draftX,source.draftZ,t,source.frontAge??1)
    fyLight.fromArray(palette.body)
    fyLight.w=power
    spark.visible=age!=null&&age>=0&&age<.087
    if(spark.visible){
      const energy=.14+1.26*Math.exp(-age*52)+.79*Math.exp(-Math.abs(age-.054)*175)
      ceramic.color.setRGB(6*energy,12*energy,41*energy)
    }
  }}
}

export function burner(kit) {
  const steel=metal(kit,0x999292,.32,.82), copper=metal(kit,0xae5b27,.41,.83),iron=metal(kit,0x332e2b,.58,.75)
  const base=kit.group(), brass=metal(kit,0xefaf5a,.32,.77)
  for(const x of [-.61,.61]) {
    kit.rod(base,steel,[x,-.85,0],[x,.4,0],.025)
    kit.rod(base,copper,[x,-.85,.049],[x,.36,.049],.011)
    kit.rod(base,steel,[x,.392,-.44],[x,.392,.44],.026)
    for(const z of [-.44,.44]){
      kit.rod(base,steel,[x,.39,z],[x*1.341,3.74,z*1.651],.0086)
      kit.rod(base,brass,[x,.39,z],[x*1.017,.554,z*1.032],.016)
      kit.rod(base,iron,[x,.39,z],[x*1.027,.641,z*1.045],.0124)
      kit.rod(base,iron,[x,.39,z],[0,.39,z],.02)
    }
  }
  kit.box(base,iron,0,.11,0,1.03,.22,.46)
  for(const x of [-.231,.231]){
    kit.cylinder(base,steel,x,.31,0,.194,.194,.26,56)
    for(let i=0;i<8;i++)kit.ring(base,copper,x,.232+i*.032,0,.201,.015,56)
    kit.ring(base,steel,x,.482,0,.201,.0184)
    kit.cylinder(base,iron,x,.475,0,.183,.184,.023,48)
    for(let j=0;j<8;j++){
      const a=TAU*j/8
      kit.cylinder(base,brass,x+Math.cos(a)*.128,.497,Math.sin(a)*.128,.022,.026,.044,12)
    }
    kit.tube(base,copper,[[x,.08,.23],[x,.026,.29],[x*.55,-.03,.3],[x*.55,-.63,.27]],.018,18)
    kit.rod(base,steel,[x*2.7,.11,0],[x*1.67,.11,0],.033)
    kit.rod(base,brass,[x,.126,.213],[x,.126,.286],.049)
    const valve=kit.ring(base,kit.surface(0x972d19,.53,.27),x,.126,.301,.061,.012)
    valve.rotation.x=0
    for(let i=0;i<3;i++){
      const a=i/3*TAU
      kit.rod(base,brass,[x,.126,.284],[x+Math.sin(a)*.06,.126+Math.cos(a)*.06,.301],.006)
    }
    kit.rod(base,brass,[x,.126,.286],[x,.126,.318],.014,.014,6)
  }
  return {mount:kit.group(base,0,.491,0),ports:[{position:[-.231,0,0],width:1.09,tilt:[.075,0]},
    {position:[.231,0,0],width:1.1,tilt:[-.075,0],gain:.92}]}
}
