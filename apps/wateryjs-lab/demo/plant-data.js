import { BufferAttribute } from 'three'

// Both the shore and lagoon bakes use 12 bytes per vertex, with linear
// colour encoded as a square root and indexed by 16-bit triangles.
export function readPlant(packed,offset,geometry){
  const view=new DataView(packed)
  const n=view.getUint32(offset,true), count=view.getUint32(offset+4,true)
  offset+=8
  if(!geometry)return offset+12*n+count*2
  const position=Float32Array.from(new Int16Array(packed,offset,n*3),v=>v/16000)
  const normal=Float32Array.from(new Int8Array(packed,offset+6*n,3*n),v=>v/127)
  const color=Float32Array.from(new Uint8Array(packed,offset+9*n,3*n),v=>(v/255)**2)
  geometry.setAttribute('position',new BufferAttribute(position,3))
  geometry.setAttribute('normal',new BufferAttribute(normal,3))
  geometry.setAttribute('color',new BufferAttribute(color,3))
  offset+=12*n
  geometry.setIndex(new BufferAttribute(new Uint16Array(packed,offset,count),1))
  return offset+count*2
}
