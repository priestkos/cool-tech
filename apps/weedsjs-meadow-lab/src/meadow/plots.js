import * as T from 'three/webgpu'
import {vec3,sin,mix,smoothstep,min,max,varying} from 'three/tsl'
import {
  createCrop,
  createGrass,
  createWildflowers,
  createMarginProfile,
  createVineyard,
  createBiome,
  vineyardProfile,
} from '../../vendor/weedsjs/field.js'

export const labHeight=(x,z)=>.19*Math.sin(.63*x+.26*z)+.115*Math.sin(z*.84)+.06*Math.cos(x*1.1-z*.6)
  -.014*Math.max(0,Math.hypot(x,z)-19)**2

// The lab reuses a single terrain. Replace edgeAt with a signed distance
// from a project's path or parcel, and moistureAt with its own soil map.
export function flowerStrip({width=2.8,moisture=.43,disturbance=.56,density=1,variation=1,
  windExposureAt,seed=713,heightAt,quality=1,distance=22,extent=18}={}){

  const edgeAt=(x,z)=>x+1.6-.62*Math.sin(z*.59+.65)-.72*Math.sin(z*.27-.35)
  const profile=createMarginProfile({seed,width,edgeAt,moisture,disturbance})
  const options={seed,heightAt,quality,windExposureAt,distance,extent}
  // The opposite shoulder stays meadow as the planted margin changes width.
  const grass=createGrass({...options,style:'meadow',density:.92,seedHeads:.048,
    heightVariation:.4*variation,
    densityAt(x,z){
      const other=-edgeAt(x,z)-1.08
      return other>0?.92*T.MathUtils.smoothstep(other,0,.33):profile.grass.densityAt(x,z)
    },
    heightScaleAt(x,z){
      const other=-edgeAt(x,z)-1.08
      return other>0?.19+.81*T.MathUtils.smoothstep(other,0,1.25):profile.grass.heightScaleAt(x,z)
    }})
  const flowers=createWildflowers({...options,seed:seed+31,heightVariation:.23*variation,
    ...profile.wildflowers,densityAt:(x,z)=>density*profile.wildflowers.densityAt(x,z)})
  const wheat=createCrop({...options,species:'wheat',seed:seed+71,heightVariation:.16*variation,...profile.crop})
  const fields=[grass,flowers,wheat],group=new T.Group()
  for(const field of fields)group.add(field.group)
  return {
    group,
    setGrowth(g){grass.setGrowth(g,.035);flowers.setGrowth(g);wheat.setGrowth(g)},
    setHeight(scale){grass.setHeight(.54*scale);flowers.setHeight(.72*scale);wheat.setHeight(.95*scale)},
    setConditions(c){for(const f of fields)f.setConditions(c)},
    update(...args){for(const f of fields)f.update(...args)},
    dispose(){for(const f of fields)f.dispose();group.removeFromParent()},
    groundColorNode(xz){
      const d=xz.x.add(1.6).sub(sin(xz.y.mul(.59).add(.65)).mul(.62)).sub(sin(xz.y.mul(.27).sub(.35)).mul(.72))
      const edge=max(d,min(d.negate().sub(1.08),.72))
      const verge=grass.groundColorNode(xz),grain=wheat.groundColorNode(xz)
      const earth=vec3(.31,.21,.115).mul(sin(xz.y.mul(2.4).add(xz.x.mul(4.5))).mul(.046).add(.97-moisture*.30))
      const bands=varying(vec3(smoothstep(-.075,.25,edge),smoothstep(width-.28,width+.33,d),0))
      return mix(mix(varying(earth),verge,bands.x),grain,bands.y)
    }
  }
}

// Living cover stays low in two tire tracks, grows along the spine of
// each aisle and tapers off at the foot of the vines.
export function vineRows(options={}){
  const {seed=713,heightAt,quality=1,windExposureAt,distance,extent}=options
  const row=options.rowSpacing??(options.training==='lyre'?vineyardProfile.lyreRowSpacing:vineyardProfile.rowSpacing)
  const vines=createVineyard(options)
  const cover=createBiome({biome:'tracks',rowSpacing:row,alleys:options.alleys??'alternate',seed,heightAt,quality,windExposureAt,distance,extent,
    disturbance:options.wear??.78,flowers:.68,moisture:.43})
  let dormant=false
  const group=new T.Group()
  group.add(vines.group,cover.group)
  return {
    group,layout:vines.layout,setHeight:vines.setHeight,
    setGrowth(g){dormant=g===0;vines.setGrowth(g);cover.setGrowth(.56+.44*g,0)},
    setConditions(c){vines.setConditions(c);cover.setConditions({...c,maturity:.47})},
    update(camera,time,wind,contact,debug){
      vines.update(camera,time,wind,contact,debug)
      cover.update(camera,time,dormant?0:wind,contact,debug)
    },
    dispose(){vines.dispose();cover.dispose();group.removeFromParent()},
    groundColorNode(xz){return cover.groundColorNode(xz,vines.groundColorNode(xz))}
  }
}

// A spaced sample row leaves room for the lens outside the maize plot.
export function observationRow(pitch=.74,density=1){
  const spacing=.225/density
  const front=Math.ceil(-18/spacing)
  const stride=Math.ceil(1.32/pitch)
  return (x,z)=>z>-16.55||Math.floor(z/spacing)===front&&Math.floor(x/pitch)%stride===0?1:0
}

// Choose an exposed flower or fruit on the outer edge of the actual
// stand. Inspect one vertex per attachment rather than every petal.
export function locateBloom(field,species,fruit=false){
  const stand=field.group.children.find(g=>g.name==='Understory · '+species)
  if(!stand)return null
  const scout=new T.PerspectiveCamera(64,3,.025,20)
  scout.position.set(0,2,20)
  scout.lookAt(0,1,16)
  field.setGrowth(1)
  field.update(scout,0,0)
  const berry=species==='bramble',nominal=berry?1.18:1.9
  let pick,score=-Infinity
  for(const mesh of stand.children){
    if(!mesh.visible)continue
    const {root,habit,zone,hinge,organ,normal}=mesh.geometry.attributes
    const joints=[]
    for(let i=0;i<organ.count;i++){
      if(organ.getX(i)!==(fruit?4:3)||hinge.getW(i)!==0)continue
      const x=hinge.getX(i),y=hinge.getY(i),z=hinge.getZ(i)
      if(y<nominal*.54||joints.some(v=>Math.abs(v.y-y)<.018))continue
      joints.push({x,y,z,nx:normal.getX(i),nz:normal.getZ(i)})
    }
    for(let i=0;i<mesh.geometry.instanceCount;i++){
      const rx=root.getX(i),rz=root.getZ(i),scale=root.getW(i)
      if(rz<10||rz>18||Math.abs(rx)>6)continue
      const co=habit.getX(i),si=habit.getY(i),lateral=scale*(1+.35*(habit.getW(i)-.5))
      for(const q of joints){
        const h=q.y*scale,bend=h*Math.min(1,q.y/nominal)
        const x=rx+(q.x*co-q.z*si)*lateral+zone.getZ(i)*bend
        const z=rz+(q.z*co+q.x*si)*lateral+zone.getW(i)*bend
        const y=root.getY(i)+h
        const facing=berry?(q.z*co+q.x*si)/Math.max(.06,Math.hypot(q.x,q.z)):
          (q.nz*co+q.nx*si)*.94-(q.nx*co-q.nz*si)*.19
        const rank=z+.34*y+(berry?.38:1.75)*facing-.05*Math.abs(x)
        if(rank>score){
          pick={x,y,z,rx,rz,h,scale}
          score=rank
        }
      }
    }
  }
  return pick
}

// Find a real front-row flower with a clear view over the neighbouring heads.
// Use the seed disc's own centre vertex, so row spacing, jitter, terrain and
// the three templates can change without a new set of camera coordinates.
export function locateSunflower(field){
  const scout=new T.PerspectiveCamera(54,4,.025,20)
  scout.position.set(0,2,20)
  scout.lookAt(0,1.8,16)
  field.setGrowth(1)
  field.update(scout,0,0)
  let pick,score=-Infinity
  for(const mesh of field.group.children){
    if(!mesh.visible)continue
    const {root,habit,zone,position,organ,normal}=mesh.geometry.attributes
    let disk=0
    while(disk<organ.count&&!(organ.getX(disk)===2&&organ.getY(disk)===.5&&organ.getZ(disk)===0))disk++
    if(disk===organ.count)continue
    for(let i=0;i<mesh.geometry.instanceCount;i++){
      const x=root.getX(i),z=root.getZ(i),scale=root.getW(i)
      if(z<16.2||z>18||Math.abs(x)>4)continue
      const cos=habit.getX(i),sin=habit.getY(i)
      const aim=z+.65*(root.getY(i)+position.getY(disk)*scale)
        +normal.getY(disk)*.14-.20*Math.abs(sin)-.028*Math.abs(x)
      if(aim<=score)continue
      score=aim
      const lateral=scale*(1+.35*(habit.getW(i)-.5))
      const h=position.getY(disk)*scale
      const bend=h*position.getY(disk)/1.9
      const px=position.getX(disk),pz=position.getZ(disk)
      pick={x:x+(px*cos-pz*sin)*lateral+zone.getZ(i)*bend,
        y:root.getY(i)+h,z:z+(pz*cos+px*sin)*lateral+zone.getW(i)*bend,
        h,bend:bend*zone.getX(i),scale:lateral}
    }
  }
  return pick
}

export function locateEar(field,pitch=.74){
  const scout=new T.PerspectiveCamera(57,5,.05,30)
  scout.position.set(0,1.3,-21)
  scout.lookAt(0,1.2,-17)
  field.setGrowth(1)
  field.update(scout,0,.65)
  const rows=new Map()
  for(const mesh of field.group.children){
    if(!mesh.visible)continue
    const {root,habit,zone}=mesh.geometry.attributes
    for(let i=0;i<mesh.geometry.instanceCount;i++){
      const x=root.getX(i),z=root.getZ(i),row=Math.floor(x/pitch)
      if(z>-16.6||z< -18||Math.abs(x)>8||rows.has(row)&&rows.get(row).z<=z)continue
      const heading=Math.atan2(habit.getY(i),habit.getX(i)),angle=heading+2.16
      const merit=-Math.sin(angle)-.016*Math.abs(x)-.10*Math.abs(habit.getZ(i)-.5)
      rows.set(row,{x,z,y:root.getY(i),scale:root.getW(i),width:1+.35*(habit.getW(i)-.5),
        heading,angle,merit,tx:zone.getZ(i),tz:zone.getW(i)})
    }
  }
  const ear=[...rows.values()].sort((a,b)=>b.merit-a.merit)[0]
  if(!ear)return null
  const {x,y,z,scale,width,angle,heading,tx,tz}=ear
  const a=angle+.15
  const cx=x+scale*(width*(.029*Math.cos(heading+.31)+.115*Math.cos(angle))+.61*tx+.04)
  const cz=z+scale*(width*(.029*Math.sin(heading+.31)+.115*Math.sin(angle))+.61*tz+.014)
  const px=cx+.515*scale*Math.cos(a),pz=cz+.515*scale*Math.sin(a)
  return {x,y,z,scale,cx,cz,px,pz,angle}
}
