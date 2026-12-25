import {
  AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, EquirectangularReflectionMapping,
  RepeatWrapping, TextureLoader, PlaneGeometry, PointLight, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3
} from 'three'
import { clamp, mix, periodic, random, smooth, TAU } from '../src/math.js'
import { metal, pixels } from '../src/workshop.js'
import { hearth, prepareCarbon } from '../src/charcoal.js'
import { groundMaterial, shade } from './land.js'
import { distant } from './horizon.js'
import { batchRigid } from '../src/batch.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Softbox reflections are shared across the metal parts of the whole lab.
export function studioMap() {
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const p=c.getContext('2d')
  const g=p.createLinearGradient(0,0,0,256)
  for(const [x,color] of [[0,'#e0deea'],[.46,'#637080'],[.5,'#141622'],[.77,'#55483b'],[1,'#0e0b0c']])g.addColorStop(x,color)
  p.fillStyle=g;p.fillRect(0,0,512,256)
  for(const [x,y,w,h,tint] of [[19,16,61,134,'#fff2d6'],[84,18,8,121,'#e1e4ff'],[118,61,66,103,'#120d0c'],
    [327,46,75,77,'#a4caff'],[420,14,24,124,'#ffb35a'],[245,12,22,166,'#fff']]){
    p.fillStyle=tint;p.fillRect(x,y,w,h)
  }
  const map=new CanvasTexture(c)
  map.colorSpace=SRGBColorSpace
  map.mapping=EquirectangularReflectionMapping
  return map
}
function backdrop(kit,kind,span) {
  const canvas=document.createElement('canvas')
  const w=2600,h=768
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d'), rand=random(kind==='desk'?6543:197)
  const warm=kind==='desk'||kind==='wall', magic=kind==='myth'
  const upper=magic?'#071331':warm?'#171924':'#122234'
  const lower=magic?'#23113d':warm?'#2d160e':'#101320'
  ctx.fillStyle=upper;ctx.fillRect(0,0,w,h)
  const gradient=ctx.createLinearGradient(0,h*.32,0,h*.68)
  gradient.addColorStop(0,upper);gradient.addColorStop(.56,lower);gradient.addColorStop(1,'#070813')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h)
  for(let i=0;i<42;i++){
    const x=rand()*w
    ctx.fillStyle=i%3?'#0102044d':warm?'#97452716':'#559de41c'
    ctx.fillRect(x,0,4+rand()*74,h)
  }
  ctx.globalCompositeOperation='lighter'
  for(let j=0;j<(magic?36:29);j++){
    const center=rand()*w,y=h*(.397+rand()*.106), col=magic?'94,128,255':warm&&rand()>.28?'254,134,48':'99,177,255'
    const size=12+rand()*48
    const glow=ctx.createRadialGradient(center,y,0,center,y,size*2.7)
    glow.addColorStop(0,'rgba('+col+',.215)')
    glow.addColorStop(1,'rgba('+col+',0)')
    ctx.fillStyle=glow;ctx.fillRect(center-size*3,y-size*3,size*6,size*6)
    for(let i=0;i<4;i++){
      const r=2+rand()**2*11
      ctx.fillStyle='rgba('+col+','+(.06+rand()*.36)+')'
      ctx.beginPath();ctx.arc(center+(rand()-.5)*size*2,y+rand()*.61*size,r,0,TAU);ctx.fill()
    }
  }
  ctx.globalCompositeOperation='source-over'
  if(magic){
    const fog=ctx.createLinearGradient(0,.35*h,0,.52*h)
    fog.addColorStop(0,'#16132400');fog.addColorStop(.79,'#161324ed');fog.addColorStop(1,'#161324')
    ctx.fillStyle=fog;ctx.fillRect(0,0,w,h)
  }
  ctx.filter='blur(3px)'
  ctx.drawImage(canvas,0,0,w,h)
  const tex=kit.own(new CanvasTexture(canvas))
  tex.colorSpace=SRGBColorSpace
  const sphere=kit.mesh(kit.object,new SphereGeometry(span*23,66,32),kit.unlit(0xffffff,{map:tex,fog:false,side:BackSide,depthWrite:false}))
  sphere.renderOrder=-5
}
async function surfaces(kit,stage,renderer){
  const load=async path=>{
    const texture=kit.own(await new TextureLoader().loadAsync(path.href))
    texture.wrapS=texture.wrapT=RepeatWrapping
    texture.colorSpace=SRGBColorSpace
    texture.anisotropy=6
    return texture
  }
  if(stage==='desk'||stage==='shop'||stage==='wall')kit.walnut=await load(new URL('./walnut.webp',import.meta.url))
  if(stage==='wall'||stage==='shop'||stage==='myth')kit.stone=await load(new URL('./gneiss.webp',import.meta.url))
  if(stage==='shop')await prepareCarbon(kit,renderer,'preview')
  if(stage==='yard')kit.loam=await load(new URL('./loam.webp',import.meta.url))
}

function boards(kit) {
  return kit.share('planks',()=>kit.surface(0xe4cdb0,.563,.012,{
    map:kit.walnut,bumpMap:kit.walnut,bumpScale:.00049
  }))
}
function plankedTop(kit,floor,material,span){
  // The cut edge catches a thin glint. Every board starts on a different
  // section of timber, even when viewed straight down from the flame.
  const length=span*7,width=Math.max(.098,span*.42)
  for(let i=-5;i<=5;i++){
    const g=new RoundedBoxGeometry(length,.071*span,width-.00076,1,.00072)
    const p=g.attributes.uv
    const a=kit.rand(),b=kit.rand()
    for(let j=0;j<p.count;j++)p.setXY(j,p.getX(j)*length/.66+a,p.getY(j)*width/.66+b)
    const board=kit.mesh(floor,g,material,0,-.0355*span,i*width)
    if(i%3===0)board.rotation.y=Math.PI
  }
}

function masonry(kit,tint,roughness=.91){
  return kit.surface(tint,roughness,.012,{map:kit.stone,bumpMap:kit.stone,bumpScale:.0046})
}

function cabinWall(kit,type) {
  const hanging=type==='sconce'
  const z=hanging?-.03:-.47
  const rock=masonry(kit,0xb6aba9,.834),stone=kit.group()
  const w=.463,h=.211
  // Keep the side view inside the room, including a wide camera at
  // the end of its orbit. Only joints near the source need bevels.
  const gap=kit.surface(0x181519,.97)
  kit.box(stone,gap,0,3,z-.083,29,9,.108)
  const block=new RoundedBoxGeometry(w-.006,h-.006,.134,1,.006)
  const cols=21,rows=21
  kit.instances(stone,block,rock,cols*rows,(part,index,color)=>{
    const i=index%cols-10,j=Math.floor(index/cols)-(hanging?5:1)
    part.position.set((i+.5*(j%2))*w,(j+.5)*h,z-.066-kit.rand()*.004)
    part.rotation.y=kit.rand()*.01-.005
    if(kit.rand()>.5)part.rotation.z=Math.PI
    const gray=(.44+kit.rand()*.43)*(1-.73*smooth(4,10,Math.abs(i)))
    color.setRGB(gray,gray*(.88+kit.rand()*.13),gray*(.85+kit.rand()*.22))
  })
  const frame=kit.group()
  const oak=boards(kit)
  oak.color.setHex(0x745346)
  oak.roughness=.819
  const iron=metal(kit,0x333139,.587,.663)
  const low=hanging?-.986:0
  const header=hanging?1.833:2.537
  function beam(x,y,z,length,side,vertical=false){
    const timber=kit.mesh(frame,new RoundedBoxGeometry(length,side,.164,1,.008),oak,x,y,z)
    const uv=timber.geometry.attributes.uv
    const a=kit.rand(),b=kit.rand()
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*length/1.26+a,uv.getY(i)*.45+b)
    if(vertical)timber.rotation.z=Math.PI*.5
  }
  for(const sign of [-1,1]){
    const x=sign*1.584
    beam(x,(low+header)*.5,z+.004,header-low,.164,true)
    for(const y of [low+.145,header-.205]){
      kit.box(frame,iron,x,y,z+.004,.173,.091,.18)
      for(const q of [-1,1])kit.rod(frame,iron,[x+q*.052,y,z+.081],[x+q*.052,y,z+.102],.0101,.009,6)
    }
  }
  beam(0,header+.083,z+.004,10,.169)
  kit.box(frame,iron,0,low+.046,z+.008,10,.093,.041)
  if(!hanging){
    // Continue the fixture's straight pipe to a wall thimble, so
    // pulling the camera back never reveals an open end.
    const pipe=metal(kit,0x5c5a5c,.48,.67)
    kit.tube(frame,pipe,[[0,1.947,-.073],[0,2.035,-.081],[0,2.117,-.131],
      [0,2.155,-.204],[0,2.16,-.32],[0,2.16,z]],.094,38,32)
    kit.rod(frame,iron,[0,2.16,z-.006],[0,2.16,z+.035],.156,.136,48)
    kit.ring(frame,iron,0,2.16,z+.043,.098,.012,54).rotation.x=0
  }
  batchRigid(kit,frame)
  if(type==='sconce'){
    const noise=periodic(128,913)
    const soot=kit.map(pixels(160,(u,v,c)=>{
      const r=Math.hypot((u-.48-.08*v)*2,(v-.5)*1.94)
      c[0]=c[1]=c[2]=255
      c[3]=165*(1-smooth(.11,.88,r))*(.31+noise(u*11,v*8))
    }),160,160)
    const mark=kit.unlit(0x140e0b,{transparent:true,map:soot,depthWrite:false})
    kit.mesh(stone,new PlaneGeometry(.66,1.26),mark,0,1.18,z+.006).renderOrder=1
  }
}
function smithy(kit) {
  const room=kit.group()
  const timber=boards(kit), dark=metal(kit,0x353942,.6,.74)
  const stone=masonry(kit,0x896657)
  const soot=kit.surface(0x150f12,.95)
  // Recessed furnace, masonry arch and the tool rail sit well behind the
  // subject. Broad cool light from the left keeps the hot working edge clear.
  kit.box(room,soot,0,1.42,-1.98,7.2,3.8,.21)
  kit.box(room,soot,-2.83,1.42,0,.1,3.8,4.2)
  const brick=kit.own(new RoundedBoxGeometry(.45,.207,.12,1,.005))
  kit.instances(room,brick,stone,14*13,(o,i,col)=>{
    const row=Math.floor(i/13),x=(i%13-6+.5*(row%2))*.46
    const f=.55+.47*kit.rand()
    col.setRGB(f,f*(.83+kit.rand()*.23),f*(.67+.27*kit.rand()))
    o.position.set(x,.112+row*.217,-1.85-kit.rand()*.015)
    o.rotation.set(.017*(kit.rand()-.5),kit.rand()*.031,kit.rand()>.5?Math.PI:0)
  })
  for(const x of [-2.27,-1.56,.54,1.74,2.4]){
    kit.box(room,timber,x,1.35,-1.69,.13,2.7,.13)
    for(const y of [.22,1.55,2.47])kit.box(room,dark,x,y,-1.69,.139,.054,.148)
  }
  kit.box(room,timber,0,1.97,-1.58,5.1,.135,.15)
  kit.box(room,timber,0,.42,-1.37,4.24,.088,.526)
  for(const x of [-1.76,-.88,0,.88,1.76])kit.box(room,timber,x,.205,-1.29,.087,.41,.091)
  kit.box(room,soot,-1,.885,-1.515,.937,.889,.349)
  for(const sign of [-1,1])for(let i=0;i<5;i++){
    kit.box(room,stone,-1+sign*.466,.489+i*.154,-1.29,.157,.148,.23)
  }
  for(let i=0;i<13;i++){
    const a=TAU*(i+.5)/26
    const brick=kit.box(room,stone,-1+.471*Math.cos(a),1.179+.471*Math.sin(a),-1.337,.119,.162,.29)
    brick.rotation.z=a-Math.PI/2
  }
  kit.box(room,stone,-1,.471,-1.288,.88,.04,.528)
  kit.box(room,soot,-1,.509,-1.079,.92,.058,.068)
  const fire=hearth(kit,room,{radius:.328,y:.499,logs:0})
  fire.object.position.set(-1,.499,-1.331)
  fire.object.scale.z=.47
  fire.object.scale.x=1.09
  const glow=kit.own(new PointLight(0xff621f,.25,1.42,2))
  glow.position.set(-1,.712,-1.181)
  room.add(glow)
  kit.rod(room,dark,[.14,1.56,-1.49],[1.84,1.56,-1.49],.018)
  for(let j=0;j<7;j++){
    const x=.29+j*.184
    const h=.31+.44*kit.rand()
    kit.ring(room,dark,x,1.53,-1.488,.04,.008,18).rotation.y=Math.PI/2
    kit.rod(room,dark,[x,1.54,-1.448],[x,1.54-h,-1.448],.012)
    if(j%2)kit.box(room,dark,x,1.54-h,-1.45,.106,.056,.046)
    else kit.ring(room,dark,x,1.54-h,-1.45,.037,.009).rotation.x=0
  }
  for(let i=0;i<8;i++){
    const x=.33+i*.103
    kit.cylinder(room,dark,x,.479,-1.36,.047,.046,.078,8)
    kit.cylinder(room,timber,x,.527,-1.36,.028,.034,.026,8)
  }
  batchRigid(kit,room,[fire.object])
  return time=>{
    const power=.546+.084*Math.sin(time*1.95)+.039*Math.cos(time*4.12)
    fire.update(time,power)
    glow.intensity=.573*power
  }
}
// Bronze inlays pick up grazing light from a coloured flame. Most of the
// floor and the recessed colonnade remain dark to isolate its silhouette.
function shrine(kit,id,span) {
  const magic=id==='magic', room=kit.group()
  const brass=metal(kit,0x93643f,.42,.71,.00046)
  const slate=masonry(kit,0x464359,.56)
  const axis=kit.group(room,magic?0:-2.14,.001,0)
  const r=magic?.486:.962
  for(const f of [.997,1.04,1.37,1.41,1.53])kit.ring(axis,brass,0,.0013,0,r*f,(magic?.0048:.0082)*r,112)
  for(let i=0;i<36;i++){
    const a=TAU*i/36,x=Math.sin(a),z=Math.cos(a)
    const mark=kit.box(axis,brass,1.21*r*x,.001,1.21*r*z,.017*r,.009*r,r*(i%3===0?.241:.079))
    mark.rotation.y=a
  }
  const arcades=Array.from({length:4},()=>kit.group(room))
  for(let i=0;i<16;i++){
    const a=TAU*i/16,x=Math.sin(a)*span*1.62,z=Math.cos(a)*span*1.62
    const base=kit.group(arcades[i>>2],x,0,z)
    shade(kit,base,0,.001*span,0,span*.53,span*.47,.93)
    kit.cylinder(base,slate,0,span*.36,0,span*.062,span*.079,span*.72,12)
    for(const y of [.04,.117,.63]){
      kit.cylinder(base,slate,0,y*span,0,span*.089,span*.094,span*.042,12)
      kit.ring(base,brass,0,(y+.021)*span,0,span*.087,span*.003,12)
    }
  }
  batchRigid(kit,room,arcades)
  for(const group of arcades)batchRigid(kit,group)
  // Cull the foreground colonnade before it can intersect the camera.
  return camera=>{
    const {x,z}=camera.position
    for(let i=0;i<4;i++){
      const a=TAU*(4*i+1.5)/16
      arcades[i].visible=x*Math.sin(a)+z*Math.cos(a)<span*.66
    }
  }
}
function envelope(kit) {
  const gold=metal(kit,0xb88541,.46,.76)
  const n=28, radius=6.5
  const shell=kit.group()
  const colors=[0xaf311d,0xc35324,0xf0af45,0xc54a20,0x842421,0x242f48,0x172b46]
  // A translucent envelope with load tapes, horizontal joins and a
  // brighter skirt. Light falls off over the first several metres.
  const fabric=periodic(128,kit.seed+487)
  const silkMap=kit.map(pixels(256,(u,v,c)=>{
    const seam=smooth(.008,.066,Math.min(u,1-u))
    const row=Math.min(1,Math.abs(22*v-Math.round(22*v))*2)
    const crease=.81+.126*fabric(21*u,7*v)+.069*fabric(37*u,83*v)
    const folds=.786+.209*Math.sin(u*Math.PI)+.078*Math.sin(TAU*(u*5.1+fabric(5*u,v*17)))
    const light=crease*folds*(.47+.53*seam)*(.61+.39*smooth(.0,.124,row))
    c[0]=c[1]=c[2]=clamp(light)*255
  }),256,256)
  const emission=kit.map(pixels(256,(u,v,c)=>{
    const q=.83+.17*Math.sin(Math.PI*u)
    const light=Math.exp(-v*5.31)*q*silkMap.image.data[4*((v*256|0)*256+(u*256|0))]/255
    c[0]=255*light;c[1]=227*light;c[2]=182*light
  }),256,256)
  const silk=colors.map(c=>kit.surface(c,.74,0,{side:DoubleSide,map:silkMap,bumpMap:silkMap,bumpScale:.0013,
    emissive:c,emissiveMap:emission,emissiveIntensity:.23}))
  for(let i=0;i<n;i++){
    const a=TAU*i/n
    const patch=new SphereGeometry(radius,8,65,a,TAU/n,0,Math.PI*.931)
    const p=patch.attributes.position
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
      const bulge=1+Math.sin(patch.attributes.uv.getX(j)*Math.PI)*.035
      const k=smooth(-radius,1,y)
      const pulled=1-.28*smooth(-.62,-.954,y/radius)*smooth(-.981,-.934,y/radius)
      const swell=bulge*(.78+.22*k)*pulled
      p.setXYZ(j,x*swell,y*1.39,z*swell)
    }
    patch.computeVertexNormals()
    kit.mesh(shell,patch,silk[i%7],0,12.58,0)
  }
  kit.ring(shell,gold,0,3.72,0,1.089,.025,90)
  kit.ring(shell,gold,0,3.81,0,1.181,.018,90)
  const belt=kit.surface(0x392020,.88,.018,{map:silkMap,side:DoubleSide})
  kit.cylinder(shell,belt,0,3.72,0,1.131,1.066,.173,84,true)
  batchRigid(kit,shell)
  const bounce=kit.own(new PointLight(0xff933e,0,9.3,1.7))
  bounce.position.set(0,3.32,0);shell.add(bounce)
  const basket=kit.group()
  const wicker=kit.map(pixels(192,(u,v,c)=>{
    const weft=.55+.45*Math.sin(v*TAU*16)
    const step=.5+.5*Math.cos(u*TAU*9+Math.floor(v*16)*Math.PI)
    const fiber=(.82+.18*Math.cos(v*TAU*64))*(.49+.51*weft)*(.66+.34*step)*217
    c[0]=fiber;c[1]=fiber*.64;c[2]=fiber*.36
  }),192,192,true)
  wicker.repeat.set(3,1.2)
  const weave=kit.surface(0xffdca4,.82,0,{map:wicker,bumpMap:wicker,bumpScale:.0018})
  const leather=kit.surface(0x51342b,.63,.1,{bumpMap:wicker,bumpScale:.00074})
  const rope=kit.surface(0x775334,.91,.018)
  kit.mesh(basket,new RoundedBoxGeometry(1.68,.083,1.361,2,.031),leather,0,-1.041,0)
  for(const s of [-1,1]){
    kit.mesh(basket,new RoundedBoxGeometry(.069,.634,1.29,1,.021),weave,s*.79,-.738,0)
    kit.mesh(basket,new RoundedBoxGeometry(1.61,.632,.066,1,.021),weave,0,-.738,s*.629)
    kit.rod(basket,leather,[-.818,-.423,s*.62],[.818,-.423,s*.62],.051)
    kit.rod(basket,leather,[s*.79,-.427,-.65],[s*.79,-.427,.65],.051)
    for(const x of [-.786,-.456,.456,.786]){
      kit.rod(basket,leather,[x,-1.051,s*.645],[x,-.4,s*.645],.026)
      kit.box(basket,gold,x,-.643,s*.67,.049,.039,.014)
      kit.tube(basket,rope,[[x,-.491,s*.655],[x-.015,-.427,s*.673],[x,-.378,s*.621],
        [x,-.42,s*.551],[x,-.523,s*.574]],.0083,13,6)
    }
    for(const x of [-.641,.641]){
      kit.rod(basket,rope,[x,-.524,s*.611],[x*.951,.375,s*.433],.011)
      kit.sphere(basket,leather,x,-.425,s*.613,.067,.067,.057,12)
      kit.ring(basket,gold,x*.953,.398,s*.438,.026,.008).rotation.x=.38
    }
    kit.rod(basket,leather,[s*.79,-.738,-.46],[s*.79,-.738,.46],.028)
  }
  batchRigid(kit,basket)
  return (time,eye,power,drive)=>{
    const flame=power*drive
    const light=Math.max(0,flame-.064)
    bounce.intensity=light*24.4
    for(let i=0;i<silk.length;i++){
      const roll=.061*Math.cos(time*5.79-.69*i)+.038*Math.sin(time*8.47+i*1.41)
      silk[i].emissiveIntensity=.019+1.616*light*(1+roll)
    }
  }
}

export async function makeStudio(kit,renderer,entry) {
  const {stage,id,shot}=entry,span=shot[3]
  if(stage==='air') {
    const water=await distant(kit,renderer,{name:'alpine',level:-14,range:248})
    const lift=envelope(kit)
    return (time,eye,power,palette,draft,drive)=>{water(time);lift(time,eye,power,drive)}
  }
  await surfaces(kit,stage,renderer)
  if(stage==='yard')await distant(kit,renderer,{name:'night',level:-.16,lake:false,range:span*23})
  else if(stage==='wall')cabinWall(kit,id)
  else backdrop(kit,stage,span)
  const furnace=stage==='shop'?smithy(kit):null
  const frameShrine=stage==='myth'?shrine(kit,id,span):null
  const floor=kit.group()
  let pane
  if(stage==='desk'){
    const oak=boards(kit)
    oak.roughness=id==='candle'?.389:.493
    oak.bumpScale=Math.min(.00038,span*.00088)
    plankedTop(kit,floor,oak,span)
    if(id==='match') {
      const tongs=metal(kit,0x927453,.35,.72,.000015)
      for(const sign of [-1,1]) {
        kit.rod(floor,tongs,[-.054,.003,.004*sign],[-.021,.0038,.0016*sign],.0025,.0013)
        kit.sphere(floor,tongs,-.021,.0041,.00176*sign,.0031,.0017,.00086,12)
      }
      kit.cylinder(floor,tongs,-.038,.003,0,.0013,.0013,.006,12)
    }
    const shadow=id==='match'?.15:span*.68
    shade(kit,floor,0,.000018,0,shadow,shadow*.81,.64)
    if(id==='candle')shade(kit,floor,0,.000026,0,.147,.147,.88)
    if(id==='match')shade(kit,floor,-.037,.000026,0,.049,.017,.89)
    if(id==='lighter')shade(kit,floor,0,.000026,.002,.071,.036,.89)
  } else {
    const soil=groundMaterial(kit,stage==='bench'?3:24,stage!=='yard')
    soil.bumpScale=span*.00073
    if(stage==='myth'){
      soil.color.setHex(0x49405b);soil.roughness=.66;soil.metalness=.11
    } else if(stage==='yard')soil.color.setHex(0x5c697d)
    if(stage==='wall')soil.color.setHex(0x745d54)
    if(stage==='shop'){soil.color.setHex(0x372d35);soil.bumpScale=.009}
    if(stage==='bench'){
      soil.color.setHex(0x384459)
      soil.roughness=.55
      soil.metalness=.56
    }
    const slab=kit.mesh(floor,new PlaneGeometry(span*20,span*20),soil)
    slab.rotation.x=-Math.PI*.5
    if(id==='sconce')slab.position.y=-.986
    const baseX=id==='dragon'?-2.14:0
    if(id!=='sconce')shade(kit,floor,baseX,span*.00011,0,span*.57,span*.44,.87)
    if(id==='stove'){
      for(const x of [-.29,.29])for(const z of [-.193,.193])shade(kit,floor,x,.000425,z,.15,.127,.93)
      const bounce=kit.own(new PointLight(0xff772f,0,1.3,1.69))
      bounce.position.set(0,.428,.52)
      floor.add(bounce)
      // Project the sill and the log guard onto the hearth. The broad
      // source gives them soft edges, especially away from the stove.
      const spill=kit.map(pixels(160,(u,v,c)=>{
        const z=.248+(1-v)*1.86
        const x=(u-.5)*2.617
        const angle=.232/z
        const h=.564*(1-angle)
        const width=1-smooth(.137,.319,Math.abs(x*angle))
        const grate=1-.39*(1-smooth(.0,.043,Math.abs(h-.394)))
        c[0]=255;c[1]=244;c[2]=223
        c[3]=255*smooth(.278,.413,h)*width*grate*
          (1-smooth(.63,2.1,z))*(1-smooth(.99,1.301,Math.abs(x)))/(1+z*z+x*x)
      }),160,160)
      const glow=kit.unlit(0xff782e,{map:spill,transparent:true,depthWrite:false,blending:AdditiveBlending})
      pane=kit.mesh(floor,new PlaneGeometry(2.617,1.86),glow,0,.00048,1.178)
      pane.rotation.x=-Math.PI*.5
      pane.renderOrder=2
    }
    if(id==='dragon'){
      const reflection=kit.own(new PointLight(0xff7629,0,4.76,1.43))
      reflection.position.set(3.21,1.1,0)
      floor.add(reflection)
      shade(kit,floor,-2.14,.0012,0,2.46,2.46,.86)
    }
    if(id==='wall'){
      shade(kit,floor,0,.0013,0,12.41,1.77,.82)
      for(const x of [-2.64,2.64]){
        const bounce=kit.own(new PointLight(0xff7932,0,4,.86))
        bounce.position.set(x,.76,.35)
        floor.add(bounce)
      }
    }
  }
  batchRigid(kit,floor)
  const lamps=floor.children.filter(o=>o.isPointLight)
  return (time,eye,power,palette,draft,drive,centre)=>{
    if(pane){
      pane.material.color.set(palette.light)
      pane.material.opacity=power*drive*.167
      pane.position.x=-(centre?.x??0)*.466
      pane.position.z=1.178-.104*((centre?.y??.23)-.23)
    }
    furnace?.(time)
    frameShrine?.(eye)
    for(const lamp of lamps){
      lamp.color.set(palette?.light??0xff8134)
      if(id==='dragon'){
        lamp.position.x=3.34+.316*Math.sin(time*5.37)
        lamp.intensity=power*drive*6.37
      }else if(pane){
        lamp.position.x=(centre?.x??0)*.27
        lamp.intensity=.151*power*drive
      }else lamp.intensity=2.64*power*drive*(.91+.067*Math.sin(time*8.46+lamp.position.x))
    }
  }
}
