import { BufferAttribute, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'
import { readPlant } from '../plant-data.js'

export async function meadowPack(signal, layout = 'meadow') {
  const url = layout === 'corals' ? new URL('../land/corals.bin', import.meta.url) :
    layout === 'garden' ? new URL('../land/garden.bin', import.meta.url) :
    layout === 'reef' ? new URL('../land/reef.bin', import.meta.url) : new URL('../land/lagoon.bin', import.meta.url)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Could not load the lagoon plants')
  return response.arrayBuffer()
}

// Sparse macro meshes in bed order, followed by one tileable RGBA map.
// This payload contains no site data and is only used for close inspection.
export function readCorals(packed, Geometry, count) {
  const view=new DataView(packed)
  const mask=view.getUint16(2,true), w=view.getUint16(4,true), h=view.getUint16(6,true)
  if(view.getUint16(0,true)!==1||!mask||mask>=2**count||!w||!h)throw Error('Invalid coral header')
  let offset=8
  const shapes=[]
  for(let i=0;i<count;i++)if(mask&(1<<i)){
    const geometry=new Geometry()
    offset=readPlant(packed,offset,geometry)
    geometry.name='Canopy '+(i+1)+' · Macro'
    shapes.push({i,geometry})
  }
  if(offset+w*h*4!==packed.byteLength)throw Error('Invalid coral texture')
  const map=new DataTexture(new Uint8Array(packed,offset),w,h)
  map.wrapS=map.wrapT=RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return {shapes,map}
}

// Version 2 tags the stands that carry a pair of normalized UV bytes.
// The dive uses its own height coordinates and skips these streams.
export const reefForms = Object.freeze(['plain', 'antlerAlga', 'coralWeed', 'cushionSponge'])

// A soft depth transition between compact cushions and taller forms.
// Remap the stored yaw byte before using it as a stable sample. Keeping
// the raw yaw would make the last few shallow fronds all face one way.
function cushionLimit(x,z,yaw,form) {
  const sample=((yaw*73)&255)/255
  const edge=.126*Math.sin(x*2.7+z*1.6)+.071*Math.cos(x*3.1-z*2.8)
  const start=form==='plain'?.59:.2
  return start+.68*sample+edge
}

export function readBeds(packed, Geometry, {standsOnly = false, depthAt} = {}) {
  const data = new DataView(packed)
  const version = data.getUint8(0)
  if (version !== 1 && version !== 2) throw Error('Unsupported meadow pack')
  const beds=[]
  let offset = 2
  for (let i=0; i<data.getUint8(1); i++) {
    const count=data.getUint16(offset,true), height=data.getFloat32(offset+2,true), flex=data.getFloat32(offset+6,true)
    offset+=10
    const levels=[]
    for (const tier of ['Near','Mid','Stand']) {
      const geometry=standsOnly && tier!=='Stand' ? null : new Geometry()
      offset=readPlant(packed,offset,geometry)
      if (geometry) {
        geometry.name='Canopy '+(i+1)+' · '+tier
        levels.push(geometry)
      }
    }
    const form=version===2?reefForms[data.getUint16(offset,true)]:'plain'
    if (version===2) offset+=2
    if (!form) throw Error('Unknown reef form')
    if (form!=='plain') {
      const stand=levels.at(-1), size=2*stand.attributes.position.count
      if (standsOnly) {
        const uv=new Uint8Array(packed,offset,size)
        stand.setAttribute('uv',new BufferAttribute(Float32Array.from(uv,v=>v/255),2))
      }
      offset+=size
    }
    const start=offset
    offset+=count*8
    if (offset>packed.byteLength) throw Error('Truncated meadow pack')
    const sites=[]
    function roots(visit) {
      for (const {x,z,depth,index,source} of sites) {
        visit(x,z,data.getUint8(index+4)/128,data.getUint8(index+5)*Math.PI/128,
          data.getUint8(index+6)/255,data.getUint8(index+7)/255,depth,source)
      }
    }
    beds.push({height,flex,levels,form,start,end:offset,roots,sites})
  }
  if (offset!==packed.byteLength) throw Error('Invalid meadow pack')

  // Place each root once, using the local seabed. The same colonies
  // become a cushion carpet near shore and taller algae at depth.
  const cushions=beds.find(b=>b.form==='cushionSponge')
  for (const bed of beds) {
    for (let j=bed.start; j<bed.end; j+=8) {
      const x=data.getInt16(j,true)/1024, z=data.getInt16(j+2,true)/1024
      const depth=depthAt?.(x,z)
      const low=cushions && depth<cushionLimit(x,z,data.getUint8(j+5),bed.form)
      const target=low?cushions:bed
      target.sites.push({x,z,depth,index:j,source:bed.form})
    }
  }
  return beds.map(({height,flex,form,levels,roots,sites})=>
    ({height,flex,form,levels,roots,capacity:sites.length}))
}
