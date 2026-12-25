import {
  DataArrayTexture,HalfFloatType,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping
} from 'three'
import {createOceanReference} from './spectrum.js'

// Float bits to half bits by sign and exponent, the whole grid in one loop.
const base=new Uint16Array(512),shift=new Uint8Array(512)
for(let i=0;i<256;i++){
  const e=i-127
  let b=0,s=24
  if(e>15){b=0x7c00;if(e===128)s=13}
  else if(e>=-14){b=(e+15)<<10;s=13}
  else if(e>=-24){b=0x400>>(-e-14);s=-e-1}
  base[i]=b;base[i|256]=b|0x8000;shift[i]=shift[i|256]=s
}
export function encodeHalf(values,out){
  const bits=new Uint32Array(values.buffer,values.byteOffset,values.length)
  for(let i=0;i<bits.length;i++){const f=bits[i],e=f>>>23;out[i]=base[e]+((f&0x7fffff)>>shift[e])}
  return out
}

// Standalone and ship-relative seas share the exact same layer layout,
// Fourier phases, whitecap history, mip filter and fallback.
export async function createOceanFields(renderer,s,compute,signal){
  const n=s.n
  const tiles=compute?new (await import('three/webgpu')).StorageArrayTexture(n,n,9):
    new DataArrayTexture(new Uint16Array(n*n*36),n,n,9)
  tiles.name='WateryJS displacement, gradients, whitecaps and slope moments'
  tiles.wrapS=tiles.wrapT=RepeatWrapping
  tiles.type=HalfFloatType;tiles.flipY=false
  tiles.generateMipmaps=true;tiles.mipmapsAutoUpdate=false
  tiles.minFilter=LinearMipmapLinearFilter;tiles.magFilter=LinearFilter
  tiles.needsUpdate=true
  if(compute){
    try{
      const {createOceanTransform}=await import('./transform.js')
      renderer.initTexture(tiles)
      const gpu=renderer.backend
      const sim=await createOceanTransform(gpu.device,s,gpu.get(tiles).texture,{signal})
      return {tiles,sim}
    }catch(error){tiles.dispose();throw error}
  }
  const ref=createOceanReference(s),data=tiles.image.data
  let version=0
  return {tiles,sim:{update(seconds,wind,swell){
    const grid=ref.update(seconds,wind,swell)
    if(ref.version===version)return
    encodeHalf(grid,data)
    tiles.needsUpdate=true;version=ref.version
  },get version(){return version},get time(){return ref.time},step:.2,bytes:ref.grid.byteLength,dispose(){}}}
}
