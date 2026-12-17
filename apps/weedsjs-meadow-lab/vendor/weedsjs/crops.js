import * as T from 'three/webgpu'
import {
  viewportSize,cameraProjectionMatrix,texture,attribute,vec2,vec3,float,mix,sin,cos,smoothstep,dot,normalize,abs,length,max,
  fwidth,positionGeometry,normalGeometry,transformNormalToView
} from 'three/tsl'
import {cellSeed,finite,positive,unit,fieldState,gustNode,centroid,pigment,maps,LeafMaterial,groundDetail,releaseGroundDetail} from './foliage.js'
import {plantShape,cropProfiles,understoryProfiles} from './plants.js'
import {tallGrassProfiles} from './stems.js'
import {attachSunflowerDetail,attachLeafDetail} from './sunflower.js'
export {cropProfiles,tallGrassProfiles,understoryProfiles}

const tileSize=2.5
// Keep root crowns apart without simulating leaf collisions. This is the
// protected diameter in meters. Fine foliage can still interlock above it.
const rootGap={maize:.115,wheat:.017,barley:.019,rapeseed:.054,sunflower:.238,
  wildflowers:.044,hay:.032,reeds:.069,bramble:.22,nettle:.082,hollyhock:.22,sage:.118,
  potato:.173,beet:.15,rye:.021,oats:.025,flax:.025,buckwheat:.057}

function cropMaterial(name,profile,u,detail,mid,close,wide,prefilter){
  const maize=name==='maize',rape=name==='rapeseed',flowers=name==='wildflowers'
  const understory=Object.hasOwn(understoryProfiles,name)
  const leafy=name==='potato'||name==='beet',blue=name==='flax',ivory=name==='buckwheat'
  const sunflower=name==='sunflower',blooming=rape||blue||ivory||name==='potato'||flowers||sunflower||understory&&name!=='nettle'
  const reeds=name==='reeds',hay=name==='hay'
  const root=attribute('root','vec4'),habit=attribute('habit','vec4'),zone=attribute('zone','vec4')
  const hinge=attribute('hinge','vec4'),organ=attribute('organ','vec4')
  const green=attribute('tint','vec4'),ripe=attribute('ripeTint','vec3')
  const {x:kind,y:t,z:side,w:birth}=organ
  const leaf=kind.equal(1).select(1,0)
  const whisker=kind.equal(5).select(1,0)
  const p=root.xz
  const screen=length(u.eye.xz.sub(p))
  const altitude=max(0,u.eye.y.sub(root.y).sub(u.height))
  const range=length(vec2(screen,altitude))
  const far=smoothstep(2.2,11.5,range)
  const aerial=smoothstep(1.6,6.6,altitude)
  const end=zone.y
  const keep=smoothstep(0,1.35,end.sub(screen))
  const extra=float(1).sub(smoothstep(detail*.53,detail,range))
  const middle=float(1).sub(smoothstep(mid*.63,mid,range))
  let level=hinge.w.greaterThan(1.5).select(extra,hinge.w.greaterThan(.5).select(middle,1))
  const vigor=habit.z,individual=habit.w.sub(.5)
  const stage=u.growth.add(u.growth.mul(float(1).sub(u.growth)).mul(vigor.sub(.5).mul(.5).add(individual.mul(.29))))
  const age=u.ripe.add(vigor.sub(.5).mul(-.39)).add(individual.mul(.085)).saturate()
  const stress=u.stress.mul(float(1.12).sub(vigor.mul(.32))).saturate()
  const opening=smoothstep(birth,birth.add(.19),stage)
  let emerge=opening
  if(blooming){
    // Older, lower blooms set seed first. Age is constant for all
    // vertices attached at the same raceme joint.
    const ripeness=understory?age.add(float(.51).sub(hinge.y.div(profile.height)).mul(.27)):age
    const berry=name==='bramble'
    const flower=smoothstep(.12,.4,ripeness).mul(float(1).sub(smoothstep(berry?.47:.69,berry?.70:.93,ripeness)))
    const pod=smoothstep(berry?.43:.56,berry?.70:.88,ripeness)
    emerge=emerge.mul(kind.equal(3).select(flower,kind.equal(4).select(pod,1)))
  }
  if(sunflower)emerge=emerge.mul(kind.greaterThan(1.5).select(mix(.37,1,smoothstep(.08,.38,age)),1))
  // Awn tips gather towards the ear as they become subpixel. Keep the
  // basal attachment fixed, including during the detail-level transition.
  if(name==='barley')emerge=emerge.mul(float(1).sub(whisker.mul(t).mul(smoothstep(.86,6.35,screen)).mul(.46)))
  const anchor=profile.branched||rape||flowers||understory?attribute('anchor','vec3'):hinge.xyz
  let form=positionGeometry,surface=normalGeometry
  if(maize){
    const ripeness=u.ripe.add(individual.mul(.06)).sub(vigor.sub(.5).mul(.09))
    const dy=u.eye.y.sub(root.y).sub(root.w.mul(u.height).mul(.49))
    const fine=float(1).sub(smoothstep(close*.54,close,length(vec2(screen,dy))))
    const peel=smoothstep(.682,.99,ripeness).mul(smoothstep(.68,.92,stage)).mul(mix(.29,1,fine))
    form=positionGeometry.add(attribute('curl','vec3').mul(peel))
    surface=normalGeometry.add(attribute('curlNormal','vec3').mul(peel))
    level=hinge.w.greaterThan(2.5).select(fine,level)
  }
  if(sunflower){
    const nod=smoothstep(.62,1,age).mul(smoothstep(.68,.92,stage))
    form=positionGeometry.add(attribute('curl','vec3').mul(nod))
    surface=normalGeometry.add(attribute('curlNormal','vec3').mul(nod))
  }
  if(name==='bramble'){
    const dy=u.eye.y.sub(root.y).sub(root.w.mul(u.height).mul(.78))
    const fine=float(1).sub(smoothstep(close*.63,close,length(vec2(screen,dy))))
    level=hinge.w.greaterThan(2.5).select(fine,level)
  }
  if(flowers){
    // Cup each flower a little differently. Warp around the blade's own
    // attachment so petals, anthers and the centre stay together.
    const head=kind.equal(3).select(1,0)
    const offset=form.sub(hinge.xyz)
    const tilt=offset.x.mul(individual).add(offset.z.mul(vigor.sub(.5))).mul(.42)
    form=form.add(vec3(0,tilt.mul(head),0))
    surface=surface.sub(vec3(individual,0,vigor.sub(.5)).mul(surface.y).mul(head).mul(.42))
  }
  const pos=mix(anchor,mix(hinge.xyz,form,emerge),level)
  const f=pos.y.div(profile.height).saturate()
  const size=root.w.mul(u.height).div(profile.height)
  const height=size.mul(stage).mul(float(1).sub(stress.mul(.09)))
  const open=mix(.25,1,smoothstep(0,.64,stage))
  let width=keep.mul(size).mul(open).mul(individual.mul(.35).add(1))
    .mul(far.mul(profile.spread??(maize||sunflower?.20:reeds?.37:flowers?.52:hay?.79:rape?.82:1.3)).add(1))
  // A second falloff beyond the normal field envelope lets sparse,
  // broad silhouettes cover the horizon without adding a draw pass.
  if(wide)width=width.mul(smoothstep(20,50,screen).mul(.64).add(1))
  const rotate=v=>vec2(v.x.mul(habit.x).sub(v.y.mul(habit.y)),v.x.mul(habit.y).add(v.y.mul(habit.x)))
  const gust=gustNode(root,u,individual.mul(.07).add(maize?.28:rape?.18:.24),maize||sunflower?.70:reeds?.47:hay?.74:flowers?.55:rape?.63:.36)
  const wind=u.wind.mul(zone.x)
  const delta=p.sub(u.contact),r=length(delta)
  const push=float(1).sub(smoothstep(.02,u.radius,r)).mul(u.press)
  const force=u.direction.mul(gust.mul(wind).mul(profile.flex).mul(mix(.36,1,stage)))
  const load=force.add(zone.zw).add(delta.div(max(r,.04)).mul(push.mul(maize||sunflower?.53:reeds?.84:1.25)))
  const bend=load.div(float(1).add(dot(load,load).mul(.55)))
  // A cantilever profile keeps the stem planted. Extra movement starts at
  // the leaf attachment, so gusts don't detach grain, silks or flowers.
  const wave=sin(u.time.mul(3.54).add(habit.w.mul(6.28)).add(birth.mul(13)).sub(t.mul(2.4)))
  const blade=t.mul(t).mul(leaf).mul(emerge).mul(level)
  const droop=blade.mul(stress.mul(.082).add(u.wet.mul(.025))
    .add(wave.mul(wind.clamp(-1,1)).mul(u.gusts).mul(.031).mul(float(1).sub(far))))
  const radial=rotate(pos.xz).mul(width)
  const y=pos.y.mul(height)
  const footprint=keep.mul(float(2).sub(keep))
  const xz=p.add(radial).add(bend.mul(y.mul(f).mul(footprint)))
  const shorten=dot(bend,bend).mul(f.mul(f)).mul(.59)
  const vertical=y.mul(float(1).sub(shorten)).sub(droop.mul(size).mul(profile.height).mul(stage))
  const m=new LeafMaterial({side:T.DoubleSide})
  m.positionNode=vec3(xz.x,root.y.add(vertical),xz.y)

  const rotated=rotate(surface.xz)
  const slope=bend.mul(f.mul(1.45))
  const n=rotated.add(slope.mul(surface.y))
  const ny=surface.y.sub(dot(rotated,slope))
  const blend=mix(maize||sunflower?.24:rape?.46:.53,1.76,far).add(kind.equal(5).select(.85,0))
  const normal=vec3(n.x,ny.add(blend),n.y)
  m.normalNode=normalize(centroid(transformNormalToView(normal)))
  // Lower leaves cure first. The ears and upper leaves retain independent
  // pigment, while wetness only changes the surface film.
  const edge=abs(side)
  const low=float(1).sub(f)
  const drying=stress.mul(low.mul(.31).add(.63).add(edge.mul(.15)))
  const ripen=smoothstep(maize?.61:leafy?.74:blooming?.71:reeds?.54:hay?.28:.22,maize?1.12:leafy?1.19:blooming||reeds?1.02:.86,age.add(low.mul(.11)))
    .mul(smoothstep(.12,.82,stage))
  const amber=mix(ripen,1,drying.saturate())
  // Upper leaves get sky light. A spike rising through its neighbors also
  // picks up direct sun, while a folded stalk drops into the cooler canopy.
  const tall=f.mul(float(1).sub(shorten)).mul(individual.mul(.105).add(1))
  const exposure=smoothstep(.08,1.02,tall)
  const crown=smoothstep(maize||sunflower||reeds?.48:understory||leafy?.29:flowers?.49:rape?.63:.73,
    maize||sunflower?1.04:understory||leafy?.87:flowers?.82:1.02,tall)
  const mass=max(max(far,aerial),smoothstep(.75,4.25,screen).mul(maize?.05:rape?.31:.37))
  const openingSky=mix(mix(understory||leafy?.29:.16,1,exposure).mul(crown.mul(.43).add(.65)),.98,mass.mul(.89))
  const sunAccess=mix(crown.mul(.74).add(.29),.94,mass.mul(.81)).mul(push.mul(-.53).add(1))

  const wet=u.wet.mul(exposure.mul(.43).add(.57)).mul(vigor.mul(.20).add(.8))
  const ear=maize?kind.greaterThan(5.5).select(float(1).sub(smoothstep(.93,3.8,screen).mul(.89)),0):float(0)
  const occ=mix(openingSky,.88,ear).mul(smoothstep(.055,.91,vigor).mul(.61).add(.56)).mul(float(1).sub(push.mul(.42)))
  const variation=individual.mul(.15).add(1).mul(float(1).sub(whisker.mul(.12)))
  let tint=mix(green.rgb,ripe,amber).mul(mix(vec3(.83,.94,1.18),vec3(1),mix(crown,1,mass)))
  if(rape){
    // Reflected flower color on upper pedicels softens the transition
    // between yellow petals and the green structure immediately below.
    const bloom=smoothstep(.12,.4,age).mul(float(1).sub(smoothstep(.69,.93,age)))
    const bounce=bloom.mul(crown).mul(smoothstep(.57,.85,stage))
    tint=mix(tint,vec3(.69,.53,.058),bounce.mul(kind.equal(3).select(.12,.31)))
  }
  if(understory||leafy){
    const flush=smoothstep(.14,.86,vigor.add(tall.mul(.26)))
    const foliage=mix(vec3(1,.90,.70),vec3(.78,1.10,1.01),flush)
    tint=tint.mul(mix(vec3(1),foliage,leaf))
    if(name==='bramble'){
      const berry=kind.equal(4)
      const dark=smoothstep(.61,.95,age.add(t.mul(.055)))
      tint=berry.select(mix(green.rgb,ripe,dark),tint)
    }
  }
  // Average small, bright organs toward their own stand as their projected
  // width approaches a pixel. Use the actual viewport and lens so a
  // magnified study holds its colour without a temporal history buffer.
  if(prefilter&&(rape||ivory||name==='oats'||name==='barley'||name==='wheat'||name==='rye')){
    const px=viewportSize.y.mul(cameraProjectionMatrix.element(1).y).mul(.5).mul(size)
    const depth=mix(range,1,cameraProjectionMatrix.element(3).w)
    const filter=smoothstep(px.mul(.00082),px.mul(.00385),depth)
    const opening=rape||ivory
    const group=filter.mul(opening?.7:.67)
    let mean=mix(pigment(0x91aa52),pigment(name==='barley'?0xd4aa62:name==='rye'?0xb78a48:0xcfa259),amber)
    if(opening){
      const cover=smoothstep(.12,.4,age).mul(float(1).sub(smoothstep(.69,.93,age)))
      const seed=mix(pigment(0x61843e),pigment(0x9b803d),amber)
      mean=mix(seed,pigment(rape?0xe9c425:0xe9dacb),cover.mul(rape?.65:.43))
    }
    tint=mix(tint,mean,group.mul(exposure))
  }
  const albedo=tint.mul(occ).mul(variation).mul(float(1).sub(wet.mul(.30)))
  const uv=centroid(vec3(side,t,maize?leaf.add(kind.equal(6).select(.69,0)):leaf))
  const rib=float(1).sub(smoothstep(.015,.14,abs(uv.x)))
  const filter=float(1).sub(smoothstep(.15,.83,fwidth(uv.x)))
  let detailColor=rib.mul(maize?.41:.20).add(abs(uv.x).mul(.095))
  if(maize){
    const fibers=cos(uv.x.mul(41).add(uv.y.mul(2))).mul(.042)
    detailColor=detailColor.add(fibers.mul(float(1).sub(smoothstep(.023,.078,fwidth(uv.x)))))
  }
  m.colorNode=centroid(albedo).mul(detailColor.mul(filter).mul(uv.z).add(1))
  if(sunflower)attachSunflowerDetail(m,organ,age,stage)
  if(understory||leafy||ivory||blue)attachLeafDetail(m,organ)
  if(name==='hollyhock'){
    const throat=centroid(vec2(t,kind.equal(3).and(green.w.greaterThan(.7)).select(1,0)))
    const depth=float(1).sub(smoothstep(.07,.55,throat.x)).mul(throat.y)
    m.colorNode=m.colorNode.mul(mix(vec3(1),vec3(.46,.13,.24),depth))
  }
  const thin=green.w.mul(mix(.28,.99,crown)).mul(float(1).sub(stress.mul(.33)))
  const film=name==='bramble'?kind.equal(4).select(wet.mul(.4).add(.56),wet):wet
  m.surface(thin,mix(sunAccess,.86,ear),far.mul(.36),film.mul(float(1).sub(far.mul(.68))))
  m.fieldNode=maps(u,gust.mul(wind),vigor,push,wet,stress,age)
  return m
}

function rowCover(profile,u,xz,spacing){
  const age=u.ripe.add(u.stress.mul(.53))
  const pattern=sin(xz.y.mul(1.22).add(sin(xz.x.mul(.73)))).mul(.18).add(.81)
  const slope=cos(xz.y.mul(.54).add(xz.x.mul(1.10))).mul(.08).add(.93)
  const far=smoothstep(3,14,length(xz.sub(u.eye.xz)))
  const late=profile.spread!=null&&profile!==cropProfiles.oats||profile===tallGrassProfiles.reeds||profile===cropProfiles.maize||profile===cropProfiles.rapeseed||profile===cropProfiles.sunflower
  let tint=mix(pigment(profile.green),pigment(profile.gold),
    smoothstep(late?.58:.19,late?1.03:.86,age.add(pattern.sub(.81).mul(.42))))
  if(profile===cropProfiles.rapeseed||profile===cropProfiles.sunflower||profile===cropProfiles.flax||profile===cropProfiles.buckwheat){
    const flower=smoothstep(.15,.43,u.ripe).mul(float(1).sub(smoothstep(.72,.93,u.ripe)))
    const color=profile===cropProfiles.flax?0x7797f2:profile===cropProfiles.buckwheat?0xffefdf:0xe4c229
    tint=mix(tint,pigment(color),flower.mul(far).mul(profile===cropProfiles.rapeseed?.42:.17))
  }
  const cover=smoothstep(0,.84,u.growth).mul(far.mul(.43).add(.51))
  const low=profile===cropProfiles.potato||profile===cropProfiles.beet
  const crop=mix(pigment(profile.earth),tint,cover)
  const rows=cos(xz.x.mul(2*Math.PI/spacing)).mul(-.095).add(.90)
  const lift=far.mul(.50).add(.48).mul(float(1).sub(u.wet.mul(.32)))
  if(low){
    // Raised beds read as soil between the crowns. The receiving
    // surface takes on the canopy colour only at a distance.
    const earth=mix(pigment(0x826145),pigment(0x3f301d),smoothstep(.83,.986,rows))
    const color=mix(earth,tint,far.mul(cover).mul(.64))
    return centroid(color.mul(pattern).mul(slope).mul(float(1).sub(u.wet.mul(.42))))
  }
  return centroid(crop.mul(pattern).mul(slope).mul(spacing>.55?rows:1).mul(lift))
}

// The row and plant number own all random traits. A tile is just a streaming
// unit. Moving the camera or hiding rows never changes a surviving stalk.
export function createCrop(options={}){
  const species=options.species??'wheat'
  if(!Object.hasOwn(cropProfiles,species))throw new RangeError('Unknown crop')
  return createStand(species,cropProfiles[species],options)
}

const wildProfile={height:.72,rowSpacing:.191,spacing:.197,flex:.37,detail:4,mid:8,
  earth:0x493622,green:0x507539,gold:0xb79a4d}
export function createWildflowers(options={}){
  return createStand('wildflowers',wildProfile,{heightVariation:.23,jitter:1,maturity:.5,...options})
}

export function createTallGrass(options={}){
  const species=options.species??'hay'
  if(!Object.hasOwn(tallGrassProfiles,species))throw new RangeError('Unknown tall grass')
  return createStand(species,tallGrassProfiles[species],{heightVariation:.24,jitter:1,maturity:.5,...options})
}

export function createUnderstory(options={}){
  const species=options.species??'bramble'
  if(!Object.hasOwn(understoryProfiles,species))throw new RangeError('Unknown understory plant')
  return createStand(species,understoryProfiles[species],{heightVariation:.21,jitter:1,maturity:.49,...options})
}

function createStand(species,profile,options){
  const understory=Object.hasOwn(understoryProfiles,species)
  const flowers=species==='wildflowers'
  const reeds=species==='reeds',hay=species==='hay',natural=flowers||reeds||hay||understory
  const mixAt=flowers?options.mixAt:null
  const cattailAt=reeds?options.cattailAt:null
  const vigorAt=options.vigorAt
  const {
    seed=713,extent=18,distance=22,quality=1,density=1,
    heightAt,densityAt,heightScaleAt,windExposureAt,windDirection=[.93,.36],
    heightVariation=.16,jitter=.6,receiveShadow=true,castShadow=false,growth=1
  }=options
  const row=positive(options.rowSpacing??profile.rowSpacing,'rowSpacing')
  const pitch=positive(options.spacing??profile.spacing,'spacing')/positive(density,'density')
  const height=positive(options.height??profile.height,'height')
  const space=finite(options.clearance??rootGap[species],'clearance')
  if(space<0)throw new RangeError('clearance must be nonnegative')
  // Adjacent cells each reserve half of the same gap. The per-axis
  // constants are computed once. No hash grid or extra lookup per stalk.
  const clearance=Math.min(space,Math.min(row,pitch)*.94)
  const swayX=Math.min(row*(natural?.97:.49),row-clearance)*jitter
  const swayZ=(pitch-clearance)*jitter
  const rootX=(i,h)=>Math.fround((i+.5)*row+swayX*((h&1023)/1023-.5))
  const rootZ=(j,h)=>Math.fround((j+.5)*pitch+swayZ*(((h>>>10)&1023)/1023-.5))
  finite(seed,'seed')
  positive(extent,'extent')
  positive(distance,'distance')
  unit(jitter,'jitter')
  unit(heightVariation,'heightVariation')
  unit(growth,'growth')
  for(const [key,fn] of Object.entries({heightAt,densityAt,heightScaleAt,windExposureAt,mixAt,cattailAt,vigorAt})){
    if(fn!=null&&typeof fn!=='function')throw new TypeError(key+' must be a function')
  }
  const maize=species==='maize',rape=species==='rapeseed',sunflower=species==='sunflower'
  const group=new T.Group()
  group.name=understory?'Understory · '+species:flowers?'Wildflowers':reeds?'Reed bed':hay?'Hay meadow':'Crop · '+species
  const state=fieldState(group,windDirection,height,{...options,maturity:options.maturity??.60})
  const {u,setConditions}=state
  u.growth.value=growth
  const detail=profile.detail*(quality?1:.66),mid=profile.mid*(quality?1:.76)
  const close=maize?(quality?1.82:1.16):species==='bramble'?(quality?1.94:1.46):0
  const focusHeight=maize?.49:.78
  const wide=distance>22
  const material=cropMaterial(species,profile,u,detail,mid,close,wide,options.prefilter!==false)
  const templates=Array.from({length:3},(_,i)=>plantShape(species,i))
  const side=tileSize,limit=Math.ceil(extent/side)
  const cols=Math.ceil(side/row)+1,rows=Math.ceil(side/pitch)+1
  const area=cols*rows
  const retention=quality?1:profile.retention??(maize||sunflower?.87:.65)
  const floor=profile.floor??(maize||sunflower?.43:reeds?.36:flowers?.44:hay?.21:rape?.27:.185)
  const thin=profile.thin??(maize||sunflower?.060:reeds?.084:flowers?.046:hay?.13:rape?.146:.173)
  const scatter=new Float32Array(area*12),order=[]
  const colors=species==='hollyhock'
  const families=mixAt||reeds||colors?new Uint8Array(area):null
  const active=new Map(),free=[],pages=[]
  const frustum=new T.Frustum(),clip=new T.Matrix4(),previous=new T.Matrix4()
  const probe=new T.Vector3(),box=new T.Box3()
  let ax,az,groundMap,valid=false,disposed=false

  // Each plant fits inside a vertical cylinder. Bound the combination of
  // model width and full deflection at each vertex, including the hinge.
  // The maximum of v/(1+.55*v²) is 1/(2*sqrt(.55)), independent of gusts.
  let radius=0,top=0,bottom=0
  for(const {attributes:{position,hinge}} of templates){
    for(const a of [position,hinge])for(let i=0;i<a.count;i++){
      const y=a.getY(i),r=Math.hypot(a.getX(i),a.getZ(i))
      const w=(wide?1.64:1)*1.175*(profile.spread!=null?1+profile.spread:maize||sunflower?1.20:reeds?1.37:flowers?1.52:hay?1.79:rape?1.82:2.3)
      radius=Math.max(radius,w*r+.675*Math.max(0,y)*T.MathUtils.clamp(y/profile.height,0,1))
      top=Math.max(top,y)
      bottom=Math.min(bottom,y)
    }
  }
  top+=profile.height*.034
  bottom-=profile.height*.14

  // Gather visible stalks in fixed pages per silhouette and detail tier.
  // Wind, contact, light and growth never re-upload the instance stream.
  let macro=false
  const batches=templates.map(template=>template.ranges.map((range,level)=>({template,level,range,pool:[],used:0})))
  function setRange(geometry,batch){
    geometry.setDrawRange(0,batch.level===3&&!macro?batch.template.ranges[2]:batch.range)
  }
  function showMacro(){
    // Before the earliest husk can open, omit the microgeometry entirely.
    // Site and stalk variation add at most .075 maturity and .099 growth.
    const enabled=maize?u.ripe.value>.60&&u.growth.value>.58:
      u.ripe.value>.17&&u.growth.value>.40
    if(enabled===macro)return
    macro=enabled
    for(const variant of batches)for(const page of variant[3].pool)setRange(page.geometry,variant[3])
  }
  const pageSize=T.MathUtils.clamp(2**Math.ceil(Math.log2(area*3)),128,2048)
  function allocate(batch){
    const geometry=new T.InstancedBufferGeometry()
    const {attributes,index}=batch.template
    for(const [name,attr] of Object.entries(attributes))geometry.setAttribute(name,attr)
    geometry.setIndex(index)
    setRange(geometry,batch)
    const data=new T.InstancedInterleavedBuffer(new Float32Array(pageSize*12),12)
    data.setUsage(T.DynamicDrawUsage)
    for(const [i,name] of ['root','habit','zone'].entries()){
      geometry.setAttribute(name,new T.InterleavedBufferAttribute(data,4,i*4))
    }
    geometry.boundingBox=new T.Box3()
    geometry.boundingSphere=new T.Sphere()
    const mesh=new T.Mesh(geometry,material)
    mesh.raycast=()=>{}
    mesh.receiveShadow=receiveShadow
    mesh.castShadow=castShadow
    if(understory)mesh.name=species+' '+templates.indexOf(batch.template)
    else if(natural){
      const names=flowers?['Poppy','Cornflower','Chamomile']:reeds?['Reed','Reed','Cattail']:['Foxtail','Plume','Oat']
      mesh.name=names[templates.indexOf(batch.template)]
    }
    group.add(mesh)
    const page={mesh,geometry,data,count:0,scale:0}
    pages.push(page)
    batch.pool.push(page)
    return page
  }
  function include(batch,array,k,scale){
    const page=batch.pool[Math.floor(batch.used++/pageSize)]??allocate(batch)
    const dst=page.data.array,j=12*page.count++
    for(let i=0;i<12;i++)dst[j+i]=array[k+i]
    page.geometry.boundingBox.expandByPoint(probe.set(array[k],array[k+1],array[k+2]))
    page.scale=Math.max(scale,page.scale)
  }
  function expand(b,scale){
    const pad=radius*scale
    b.min.x-=pad;b.min.z-=pad;b.max.x+=pad;b.max.z+=pad
    b.min.y+=bottom*scale
    b.max.y+=top*scale
    return b
  }

  // Probe the same lattice before a smaller species takes root. Evaluate
  // only cells within reach, including across chunk boundaries. Reservations
  // describe the full planting, independent of camera, quality and season.
  function hasRootNear(x,z,radius){
    finite(x,'x');finite(z,'z')
    positive(radius,'radius')
    const left=Math.floor(Math.max(x-radius,-extent)/row)
    const right=Math.floor(Math.min(x+radius,extent)/row)
    const front=Math.floor(Math.max(z-radius,-extent)/pitch)
    const back=Math.floor(Math.min(z+radius,extent)/pitch)
    for(let i=left;i<=right;i++)for(let j=front;j<=back;j++){
      const h=cellSeed(seed,i,j)
      const a=rootX(i,h),b=rootZ(j,h)
      if((x-a)**2+(z-b)**2>=radius*radius||Math.max(Math.abs(a),Math.abs(b))>extent)continue
      if(densityAt&&((cellSeed(seed^0x73c36a81,i,j)>>>16)/65536)>=finite(densityAt(a,b),'densityAt result'))continue
      if(heightScaleAt&&finite(heightScaleAt(a,b),'heightScaleAt result')<=0)continue
      if(mixAt){
        const weights=mixAt(a,b)
        if(!weights||!(weights.poppy||weights.cornflower||weights.chamomile))continue
      }
      return true
    }
    return false
  }
  function plant(slot,x,z,ring,extend){
    const first=extend?slot.count:0
    const oldRank=extend?slot.rank:0
    if(!extend){slot.bounds.makeEmpty();slot.reach=0}
    slot.x=x;slot.z=z;slot.ring=ring
    // Invert the two extinction curves once per tile. Reject seeds
    // before visiting terrain and habitat functions, including on an
    // inward crossing where nearer members of this tile become visible.
    const delta=Math.max(0,ring-2.3)
    let limit=floor+(1-floor)/(1+delta*delta*thin)
    if(wide&&ring>14)limit=Math.min(limit,81*floor/((ring-14)**2))
    const keepRank=retention*limit
    slot.rank=keepRank
    const box=slot.bounds
    order.length=0
    const firstRow=Math.ceil(x*side/row-.5),lastRow=Math.ceil((x+1)*side/row-.5)
    const firstIndex=Math.ceil(z*side/pitch-.5),lastIndex=Math.ceil((z+1)*side/pitch-.5)
    for(let i=firstRow-1;i<=lastRow;i++)for(let j=firstIndex-1;j<=lastIndex;j++){
      const bits=cellSeed(seed^0x73c36a81,i,j)
      const rank=((bits&65535)+.5)/65536
      if(rank>=keepRank||rank<oldRank)continue
      const h=cellSeed(seed,i,j)
      const a=rootX(i,h),b=rootZ(j,h)
      if(Math.floor(a/side)!==x||Math.floor(b/side)!==z)continue
      if(Math.max(Math.abs(a),Math.abs(b))>extent)continue
      const chance=(bits>>>16)/65536
      if(densityAt&&chance>=finite(densityAt(a,b),'densityAt result'))continue
      if(mixAt){
        const weights=mixAt(a,b)
        if(!weights)continue
        const {poppy=0,cornflower=0,chamomile=0}=weights
        const total=poppy+cornflower+chamomile
        if(!Number.isFinite(total)||Math.min(poppy,cornflower,chamomile)<0)throw new RangeError('Invalid flower weights')
        if(!total)continue
        const pick=(cellSeed(seed^0x19526d7f,i,j)>>>0)/4294967296*total
        families[order.length]=pick<poppy?0:pick<poppy+cornflower?1:2
      }
      if(reeds){
        const cattail=cattailAt?unit(cattailAt(a,b),'cattailAt result'):.18
        const pick=cellSeed(seed^0x19526d7f,i,j)>>>0
        families[order.length]=pick/4294967296<cattail?2:pick&1
      }
      if(colors){
        // Neighbours often share a colour, with occasional outliers at
        // the edge of a drift. The same choice survives every detail tier.
        const patch=.62*Math.sin(a*1.14+b*.53+1.32*Math.cos(b*.84+seed))+
          .38*Math.cos(b*1.41-a*.68+seed*.23)
        const pick=(cellSeed(seed^0x19526d7f,i,j)>>>0)/4294967296
        const paint=patch+(pick-.5)*.81
        families[order.length]=paint>.36?1:paint<-.43?2:0
      }
      const heightScale=heightScaleAt?finite(heightScaleAt(a,b),'heightScaleAt result'):1
      if(heightScale<0)throw new RangeError('heightScaleAt must be nonnegative')
      if(heightScale===0)continue
      const y=heightAt?finite(heightAt(a,b),'heightAt result'):0
      const w=windExposureAt?T.MathUtils.clamp(finite(windExposureAt(a,b),'windExposureAt result'),0,1):1
      const grain=cellSeed(seed^0x6465df31,i,j)
      const variation=((grain&65535)+.5)/65536
      const heading=(h>>>20)*(Math.PI/2048)
      const broad=Math.sin(a*1.19+Math.sin(b*1.6)+seed*.034)
      const drift=Math.cos(b*1.33+a*.77+seed*.007)
      // Long ears share a loose lay in a stand. Rare cross-stems and the
      // slower field direction keep neighboring rows from marching in lockstep.
      const angle=sunflower?.13*broad+.14*drift+(heading-Math.PI)*.16:species==='barley'&&variation>.105?
        -.73+.62*broad-.39*drift+(heading-Math.PI)*.34:heading
      const vitality=.5+.24*broad+.17*drift+.09*Math.sin(3.2*a-4.1*b)
      const vigor=vigorAt?unit(vigorAt(a,b,vitality),'vigorAt result'):vitality
      const scale=heightScale*Math.max(.32,1+heightVariation*((variation-.5)*1.27+(vigor-.5)*.89))
      const bias=maize||sunflower?.043:.079
      const tx=(.61*drift+((grain>>>16)&255)/255-.5)*bias
      const tz=(.61*broad+(grain>>>24)/255-.5)*bias
      // An ordered prefix survives at long range. The last members taper
      // to zero on the GPU before we shorten the draw on the CPU.
      const q=rank/retention
      let end=q<=floor?distance:Math.min(distance,2.3+Math.sqrt((1-q)/((q-floor)*thin)))
      if(wide)end=Math.min(end,14+9*Math.sqrt(floor/q))
      const k=order.length*12
      scatter.set([a,y,b,scale,Math.cos(angle),Math.sin(angle),vigor,variation,w,end,tx,tz],k)
      order.push(k)
      box.expandByPoint(probe.set(a,y,b))
      slot.reach=Math.max(slot.reach,scale)
    }
    // The newly admitted ranks always expire before the retained prefix.
    // Append them without resampling any existing plant or sorting it again.
    slot.count=first+order.length
    if(!slot.count)return
    order.sort((i,j)=>scatter[j+9]-scatter[i+9])
    const capacity=Math.min(area,2**Math.ceil(Math.log2(Math.max(4,slot.count))))
    if(!slot.array||capacity*12>slot.array.length||!extend&&capacity*48<slot.array.length){
      const array=new Float32Array(12*capacity)
      if(first)array.set(slot.array.subarray(0,12*first))
      slot.array=array
    }
    for(let i=0;i<order.length;i++){
      const k=order[i]
      if(families)slot.families[first+i]=families[k/12]
      for(let j=0;j<12;j++)slot.array[(first+i)*12+j]=scatter[k+j]
    }
  }

  const margin=side*Math.SQRT2+.002
  const reach=distance+margin
  function move(x,z){
    ax=x;az=z
    const windowRadius=reach/side
    for(const [key,slot] of active){
      if(Math.hypot(slot.x-x,slot.z-z)<=windowRadius)continue
      free.push(slot)
      active.delete(key)
    }
    const cells=Math.ceil(windowRadius)
    for(let i=Math.max(-limit,x-cells);i<=Math.min(limit-1,x+cells);i++){
      for(let j=Math.max(-limit,z-cells);j<=Math.min(limit-1,z+cells);j++){
        const key=i+':'+j
        const radius=Math.hypot(i-x,j-z)
        if(radius>windowRadius)continue
        // Both the camera and the plant can approach a tile corner.
        // Reserve a full diagonal before rounding down to a five-meter band.
        const ring=Math.max(0,Math.floor((radius-Math.SQRT2-.01)*.5))*2*side
        const current=active.get(key)
        if(current&&current.ring<=ring)continue
        const slot=current??free.pop()??{bounds:new T.Box3(),families:families?new Uint8Array(area):null}
        plant(slot,i,j,ring,!!current)
        if(!current)active.set(key,slot)
      }
    }
  }
  function update(camera,time,wind=.65,contact=null,debug=false){
    if(disposed)return
    const eye=state.update(camera,time,wind,contact,debug)
    if(u.growth.value===0){
      for(const page of pages)page.mesh.visible=false
      valid=false
      return
    }
    if(close)showMacro()
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld)
    if(valid&&clip.equals(previous))return
    const x=Math.floor(eye.x/side),z=Math.floor(eye.z/side)
    if(ax!==x||az!==z)move(x,z)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    for(const p of pages){
      p.count=p.scale=0
      p.geometry.boundingBox.makeEmpty()
    }
    for(const variant of batches)for(const batch of variant)batch.used=0
    const scale=u.height.value/profile.height
    const planes=frustum.planes
    for(const a of planes){
      a.pad=radius*Math.hypot(a.normal.x,a.normal.z)+a.normal.y*(a.normal.y>0?top:bottom)
    }
    for(const slot of active.values()){
      if(!slot.count||!frustum.intersectsBox(expand(box.copy(slot.bounds),scale*slot.reach)))continue
      const tile=Math.max(0,Math.hypot((slot.x+.5)*side-eye.x,(slot.z+.5)*side-eye.z)-side*Math.SQRT1_2-.002)
      const array=slot.array
      stalk:for(let k=0;k<12*slot.count;k+=12){
        const end=array[k+9]
        if(end<=tile)break
        const a=array[k],h=array[k+1],b=array[k+2],size=array[k+3]*scale
        const dx=eye.x-a,dz=eye.z-b,d2=dx*dx+dz*dz
        if(d2>(end+.002)**2)continue
        for(let i=0;i<6;i++){
          const plane=planes[i],n=plane.normal
          if(n.x*a+n.y*h+n.z*b+plane.constant+plane.pad*size<-.002)continue stalk
        }
        // Use the low bits of the plant's immutable 16-bit variation seed.
        // Mixing shapes inside each tile avoids a visible landscape grid.
        const variant=batches[families?slot.families[k/12]:Math.floor(array[k+7]*65536)%batches.length]
        const above=Math.max(0,eye.y-h-u.height.value)
        const range2=d2+above*above
        let level=range2<(detail+.002)**2?2:range2<(mid+.002)**2?1:0
        if(close&&level===2){
          const dy=eye.y-h-size*profile.height*focusHeight
          if(d2+dy*dy<(close+.002)**2)level=3
        }
        include(variant[level],array,k,size)
      }
    }
    for(const p of pages){
      const {geometry:g,data,count}=p
      p.mesh.visible=count>0
      g.instanceCount=count
      if(!count)continue
      expand(g.boundingBox,p.scale).getBoundingSphere(g.boundingSphere)
      data.clearUpdateRanges()
      data.addUpdateRange(0,count*12)
      data.needsUpdate=true
    }
    previous.copy(clip)
    valid=true
  }
  function setHeight(meters){
    positive(meters,'height')
    if(u.height.value===meters)return
    u.height.value=meters
    valid=false
  }
  function setGrowth(stage){u.growth.value=unit(stage,'growth')}
  function dispose(){
    if(disposed)return
    disposed=true
    group.removeFromParent()
    for(const page of pages){
      page.mesh.removeFromParent()
      page.geometry.dispose()
    }
    material.dispose()
    if(groundMap)releaseGroundDetail()
    groundMap=null
    active.clear()
    pages.length=free.length=0
    for(const variant of batches)for(const b of variant)b.pool.length=0
  }
  return {group,update,setHeight,setGrowth,setConditions,dispose,clearance,hasRootNear,
    groundColorNode(xz){
      const cover=rowCover(profile,u,xz,row)
      if(species!=='potato'&&species!=='beet')return cover
      groundMap??=groundDetail()
      const litter=texture(groundMap,centroid(xz.mul(.52))).r
      return cover.mul(litter.mul(1.35).add(.24))
    }
  }
}
