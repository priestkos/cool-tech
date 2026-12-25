import {
  BoxGeometry, BufferGeometry, ClampToEdgeWrapping, Color, DoubleSide,
  Float32BufferAttribute, LinearFilter, PlaneGeometry, Vector3
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp, smooth, TAU, random, periodic } from './math.js'
import { sampleThermalColor } from './thermal.js'
import { metal, stipple, pixels } from './workshop.js'

// Contact time, fraction of a full blow and strike centre in metres.
// The short checking taps dissipate less energy than a drawing blow.
// One score is shared by the motion, sound, scale and offline film.
export const strikes=Object.freeze([
  [.557,.97,.019],[1.742,.81,.053],[2.539,.49,.078],[3.926,1,.038],
  [5.493,.92,.013],[6.563,.74,.056],[7.23,.42,.072],[8.574,.899,.058]
].map(Object.freeze))
export const strikePeriod=9.68

// Share each bevel profile across repeated fasteners, bricks and jaws.
// Dimensions are in metres, so the round-over remains the same width on
// every edge even on a long, thin workpiece.
export function eased(kit,parent,material,x,y,z,w,h,d,r=.004){
  const fillet=Math.min(r,.48*Math.min(w,h,d))
  const g=kit.share(['bevel',w,h,d,fillet].join(),()=>new RoundedBoxGeometry(w,h,d,2,fillet))
  return kit.mesh(parent,g,material,x,y,z)
}

// A soft footprint supplies the short-range occlusion underneath fixed
// pieces of tooling even in a host which has disabled shadow maps.
export function foot(kit,parent,x,y,z,w,d,strength=.77){
  const material=kit.share('tool shadow '+strength,()=>{
    const mask=kit.map(pixels(96,(s,t,c)=>{
      const u=Math.max(0,Math.abs(s-.5)-.271),v=Math.max(0,Math.abs(t-.5)-.303)
      const opacity=1-smooth(.027,.187,Math.hypot(u,v))
      c[0]=c[1]=c[2]=255;c[3]=opacity*255
    }),96,96)
    return kit.unlit(0x07070a,{transparent:true,map:mask,opacity:strength,depthWrite:false})
  })
  const patch=kit.mesh(parent,kit.share('tool base',()=>new PlaneGeometry(1,1)),material,x,y+.00038,z)
  patch.rotation.x=-Math.PI*.5
  patch.scale.set(w*1.72,d*1.56,1)
  patch.renderOrder=1
  return patch
}

export function grain(kit,kind='iron'){
  if(kind==='iron'&&kit.steel)return kit.steel
  return kit.share('shop '+kind,()=>{
    const noise=periodic(128,kit.seed+377),rng=random(418)
    const timber=kind==='wood'
    const texture=kit.map(pixels(384,(u,v,c)=>{
      const low=noise(u*8,v*8), fine=noise(u*128,v*128)
      const scrape=timber?noise(u*12+.7*low,v*128):noise(u*64,v*64)
      const grain=timber?Math.sin(514*v+low*13+2*scrape):noise(u*8,v*128)
      const q=timber?69+33*low+47*scrape+26*fine+21*grain+22*rng():
        86+46*low+36*scrape+40*fine+22*grain+24*rng()
      c[0]=q;c[1]=q*(timber?.59:.97);c[2]=q*(timber?.26:.94)
    }),384,384,true)
    texture.anisotropy=4
    return texture
  })
}

// One continuous surface. UV.x follows the heated axis even across the end
// caps. Reflectance and emitted light use separate linear data textures.
// A small transverse strip carries the mill scale and cooler rolled edges.
export function billet(kit,parent,{length=.74,height=.045,width=.087,cells=164,blade=false,bead=false}={}) {
  const rows=bead?9:31
  const pigment=new Uint8Array(cells*rows*4),light=new Uint8Array(cells*rows*4)
  const map=kit.map(pigment,cells,rows), emission=kit.map(light,cells,rows)
  for(const image of [map,emission]){
    image.minFilter=LinearFilter
    image.wrapS=image.wrapT=ClampToEdgeWrapping
    image.generateMipmaps=false
  }
  const m=kit.surface(0xffffff,bead?.324:blade?.294:.435,blade?.74:.63,{
    map,emissive:0xffffff,emissiveMap:emission,emissiveIntensity:7.4,
    bumpMap:grain(kit),bumpScale:bead?.000043:blade?.000036:.000139
  })
  const g=new BoxGeometry(length,height,width,cells,2,bead?4:12)
  const p=g.attributes.position,uv=g.attributes.uv
  const axis=new Float32Array(p.count),heightAt=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)/length+.5,v=p.getZ(i)/width,z=Math.abs(v*2)
    const side=Math.abs(g.attributes.normal.getZ(i))>.67
    uv.setXY(i,u,side?p.getY(i)/height+.5:v+.5)
    const tip=blade ? 1-.992*Math.pow(clamp((u-.69)/.31),2.72):1
    const spine=blade?1-.19*z-.068*Math.exp(-((z-.32)**2)/.027):1
    const relief=bead?.88+.163*Math.cos((u-.008*z*z)*TAU*28)+.04*Math.sin(u*TAU*14.21+v*7):spine
    p.setZ(i,p.getZ(i)*tip)
    const radius=1-smooth(.6,1,z)*(blade?.86:bead?.55:.19)
    p.setY(i,p.getY(i)*relief*radius*(blade?Math.sqrt(tip):1))
    axis[i]=u;heightAt[i]=p.getY(i)
  }
  g.computeVertexNormals()
  const mesh=kit.mesh(parent,g,m)
  const base=[0,0,0],radiance=[0,0,0]
  const temper=new Float32Array(cells),source=new Float32Array(cells)
  const scale=new Float32Array(cells*rows),noise=periodic(128,kit.seed+233),rng=random(613)
  for(let j=0;j<rows;j++)for(let i=0;i<cells;i++){
    const u=i/(cells-1),v=j/(rows-1)
    const plate=noise(u*41,v*9)*.58+noise(u*93,v*23)*.26+.16*rng()
    const oxide=smooth(.54,.784,plate)
    const edge=smooth(.68,1,Math.abs(2*v-1))
    scale[i+j*cells]=.951-oxide*(blade?.47:.607)-.236*edge+.082*rng()
  }
  // Evaluate the thermal ramp once per station. Thinner edges heat
  // sooner, so the oxide and incandescent fronts bow around the bevel.
  // Fixed offsets in material space keep scale attached during forging.
  const table=new Float32Array(cells*8)
  const indices=new Uint16Array(cells*rows)
  const fraction=new Float32Array(indices.length)
  for(let row=0;row<rows;row++)for(let i=0;i<cells;i++){
    const u=i/(cells-1),v=2*row/(rows-1)-1
    const irregular=noise(u*13+1.81*v,v*3.13+4)-.5
    const edge=blade?(.056*v*v+.013*v-.014):.008*v*v
    const f=clamp(u+edge+irregular*(blade?.028:.014))*(cells-1)
    const cell=i+row*cells
    indices[cell]=Math.min(cells-2,Math.floor(f))
    fraction[cell]=f-indices[cell]
  }
  function write(heat,oxide=temper) {
    for(let i=0;i<cells;i++){
      const t=heat[i], s=oxide[i], k=8*i
      sampleThermalColor('steel',0,s,base)
      sampleThermalColor('steel',t,s,radiance)
      const incandescent=smooth(.41,.69,t)
      for(let j=0;j<3;j++){
        table[k+j]=base[j]*(1-.93*incandescent)
        table[k+4+j]=radiance[j]-base[j]
      }
      table[k+3]=smooth(.01,.17,s)
    }
    for(let cell=0;cell<indices.length;cell++){
      const k=cell*4,wear=scale[cell],index=indices[cell]*8,f=fraction[cell]
      const edge=blade&&(cell<cells||cell>=indices.length-cells)
      const oxideWeight=table[index+3]*(1-f)+table[index+11]*f
      for(let j=0;j<3;j++){
        const c=index+j
        const tint=table[c]*(1-f)+table[c+8]*f
        const glow=table[c+4]*(1-f)+table[c+12]*f
        const channel=j===0?1.52:(j===1?.421:.119)*wear
        pigment[k+j]=clamp(tint*(wear+.07)*(edge?1.27:1))*255
        light[k+j]=clamp((glow*channel*wear*wear+tint*oxideWeight*(blade?.146:.19))/7.4)*255
      }
      pigment[k+3]=light[k+3]=255
    }
    map.needsUpdate=emission.needsUpdate=true
  }
  function hammerFace(impact) {
    for(let i=0;i<p.count;i++){
      const u=axis[i]
      const contact=smooth(.43,.69,u)*(1-smooth(.77,.98,u))
      const lowered=impact*contact
      p.setY(i,(heightAt[i]+height*.5)*(1-lowered)-height*.5)
    }
    p.needsUpdate=true
    g.computeVertexNormals()
  }
  return {mesh,write,temper,source,cells,hammerFace}
}

// Parabolic centreline between a moving lip and the casting bath. The
// stream stretches and narrows as it falls. No per-frame geometry rebuilds.
export function pouringMetal(kit,material) {
  const g=new BufferGeometry(),rings=29,sides=12,indices=[]
  const positions=new Float32BufferAttribute(new Float32Array(rings*sides*3),3)
  for(let i=0;i<rings-1;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides
    indices.push(a,b,a+sides,b,b+sides,a+sides)
  }
  g.setIndex(indices)
  g.setAttribute('position',positions)
  const uv=[]
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++)uv.push(.5+.12*Math.sin(TAU*j/sides),i/(rings-1))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const mesh=kit.mesh(kit.object,g,material)
  mesh.frustumCulled=false
  const p=new Vector3()
  function update(from,to,radius,time,start=0,end=1,travel=.29) {
    mesh.visible=radius>.00016 && end>start
    if(!mesh.visible)return
    for(let i=0;i<rings;i++) {
      const t=start+(end-start)*i/(rings-1)
      // Travel times separate the last drop from the closing lip.
      // Preserve the bulge of the leading edge and taper the inlet.
      const released=time-t*travel
      const feed=smooth(.846,.993,released)*(1-smooth(4.526,4.813,released))
      const neck=Math.sqrt(feed)
      const r=radius*neck*(.68+.37*(1-t))*(1+.087*Math.sin(released*24.1)+.042*Math.sin(released*37.27))
      p.set(from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t*t,from.z+(to.z-from.z)*t)
      p.z+=.014*Math.sin(t*16-time*9)*t*(1-t)
      const angle=Math.atan2(2*(to.y-from.y)*t,to.x-from.x)
      for(let j=0;j<sides;j++){
        const a=j*TAU/sides
        const rise=r*Math.cos(a)
        positions.setXYZ(i*sides+j,p.x-Math.sin(angle)*rise,p.y+Math.cos(angle)*rise,p.z+Math.sin(a)*r)
      }
    }
    positions.needsUpdate=true
    g.computeVertexNormals()
  }
  return {mesh,update}
}

export function forgeTable(kit,y=.78) {
  const base=kit.group(), iron=metal(kit,0x353439,.55,.69),top=kit.surface(0x918b87,.59,.63,{map:grain(kit),bumpMap:grain(kit),bumpScale:.00043})
  eased(kit,base,top,0,y-.039,0,1.48,.078,.833,.009)
  eased(kit,base,iron,0,y-.081,0,1.446,.023,.803,.004)
  for(const x of [-.695,.695])for(const z of [-.376,.376]){
    kit.cylinder(base,iron,x,y+.002,z,.017,.017,.006,6)
    kit.ring(base,iron,x,y+.001,z,.021,.0021,24)
  }
  for(const x of [-.658,.658])for(const z of [-.326,.326]){
    kit.box(base,iron,x,(y-.078)*.5,z,.082,y-.078,.082)
    kit.box(base,iron,x,.017,z,.13,.034,.13)
  }
  for(const z of [-.32,.32])kit.box(base,iron,0,.224,z,1.31,.062,.047)
  for(let i=0;i<7;i++){
    kit.rod(base,iron,[-.6+.2*i,y-.04,.412],[-.6+.2*i,y-.04,.424],.011,.011,7)
  }
  return base
}

export function crucible(kit,parent,r=.19,h=.26) {
  const refractory=kit.surface(0x87726b,.87,.09,{map:grain(kit),bumpMap:stipple(kit),bumpScale:.0026,side:DoubleSide})
  const iron=metal(kit,0x473d3a,.42,.71)
  const pot=kit.lathe(parent,refractory,[[0,0],[r*.71,0],[r*.77,.022],[r*.96,h*.82],[r,h*.94],
    [r,h],[r*.86,h],[r*.826,h*.83],[r*.68,.033],[0,.033]])
  kit.ring(parent,iron,0,h*.956,0,r*.988,.0068,64)
  for(const y of [.17,.72])kit.ring(parent,iron,0,y*h,0,r*(.79+.237*y),.012,48)
  for(const s of [-1,1]){
    kit.rod(parent,iron,[0,h*.6,s*r*.84],[0,h*.6,s*r*1.41],.028)
    kit.rod(parent,iron,[0,h*.6,s*r*1.32],[-.39,h*.6,s*r*1.42],.016)
    kit.rod(parent,iron,[-.39,h*.6,s*r*1.42],[-.39,h*.6,s*r*.02],.016)
  }
  return pot
}
