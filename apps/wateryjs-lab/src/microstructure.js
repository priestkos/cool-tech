import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'
import { createFFT } from './lagoon/fft.js'

// Periodic microstructure in material coordinates. XY are joint derivatives
// of one height spectrum, B is the local foam density and A resolves pores.
// Generate once. The caller chooses the speed, world scale and pixel footprint.
export function makeWaterGrain(seed=6138, size=256) {
  if (!Number.isInteger(size) || size < 64 || size > 1024 || (size & (size-1))) throw RangeError('Water grain size')
  const count=size*size, out=new Uint8Array(count*4), fft=createFFT(size)
  let state=(seed|0)^0x763af45d
  const rand=()=>{
    state=(Math.imul(state,1664525)+1013904223)|0
    return (state>>>0)/4294967296
  }
  // Real inverse transform of a complex random field. Its imaginary part
  // is an independent draw. Use an isotropic band for capillaries and
  // sloped broadband energy for the slower stretching of foam patches.
  const real=new Float64Array(count), imag=new Float64Array(count)
  const texture=(low,high,exponent)=>{
    for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k++){
      const x=i<size/2?i:i-size,z=j<size/2?j:j-size,f2=x*x+z*z
      const a=f2 ? Math.pow(f2,-exponent*.5)*Math.exp(-low*low/f2-f2/(high*high)) : 0
      real[k]=a*(rand()+rand()-1);imag[k]=a*(rand()+rand()-1)
    }
    fft.grid(real,imag)
  }
  const store=(k,value)=>{out[k]=Math.max(0,Math.min(255,Math.round(127.5+value)))}
  const mask=size-1
  texture(4.5,size*.155,1.9)
  let sum=0
  for(let i=0;i<count;i++){
    const a=real[i]-real[(i+size)%count]
    sum+=a*a
  }
  const slopeGain=23/Math.sqrt(sum/count)
  for(let y=0,k=0;y<size;y++)for(let x=0;x<size;x++,k++){
    const dx=real[y*size+((x+1)&mask)]-real[y*size+((x-1)&mask)]
    const dz=real[((y+1)&mask)*size+x]-real[((y-1)&mask)*size+x]
    store(4*k,dx*slopeGain);store(4*k+1,dz*slopeGain)
  }
  texture(2.2,size*.42,1.16)
  sum=0
  for(const x of real)sum+=x*x
  const gain=42/Math.sqrt(sum/count)
  for(let k=0;k<count;k++){
    store(4*k+2,real[k]*gain)
    out[4*k+3]=190+Math.min(42,Math.round(32*rand()))
  }
  // Variable-sized clear centres with a capillary rim. Coarse pores are
  // sparse, the small ones tile the foam film. No per-fragment cell search.
  const pore=new Float32Array(count)
  pore.fill(2)
  for(let i=0;i<count*.115;i++){
    const cx=rand()*size,cz=rand()*size
    const radius=.56+1.35*rand()**3+6.6*rand()**17
    const limit=radius+1
    for(let y=Math.ceil(cz-limit);y<=cz+limit;y++)for(let x=Math.ceil(cx-limit);x<=cx+limit;x++){
      const d=(Math.sqrt((x-cx)**2+(y-cz)**2)-radius)/Math.max(.7,.19*radius)
      const k=(y&mask)*size+(x&mask)
      if(d<pore[k])pore[k]=d
    }
  }
  for(let k=0;k<count;k++){
    const q=4*k+3,d=pore[k]
    const edge=44*Math.max(0,1-Math.abs(d-.18)*1.25)
    out[q]=Math.min(255,Math.round(out[q]*(.1+.9*Math.min(1,Math.max(0,d+1)))+edge))
  }
  return out
}

export function createWaterGrain(seed=6138, size=256) {
  const texture=new DataTexture(makeWaterGrain(seed,size),size,size)
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.generateMipmaps=true
  texture.minFilter=LinearMipmapLinearFilter
  texture.magFilter=LinearFilter
  texture.name='WateryJS · small slopes and aerated film'
  texture.needsUpdate=true
  return texture
}

// Projected bubble caps viewed through a frothy film. Large trapped air
// pockets displace the fine ones. Store openness, rim light, shadow and
// coverage separately so the shader can thin the foam as it drains.
export function makeCaps(size = 512, seed = 5491) {
  if (!Number.isInteger(size) || size < 128 || size > 1024 || (size & (size-1))) throw RangeError('Foam tile size')
  const mask = size - 1, n = size * size
  const out = new Uint8Array(4 * n), room = new Float32Array(n).fill(64)
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  for (const [radius, fraction] of [[11,.083],[6,.107],[3.3,.145],[2.1,.2],[1.24,.35],[.77,.5]]) {
    const attempts = n * fraction / (radius * radius)
    for (let i=0; i<attempts; i++) {
      const px=rand()*size,pz=rand()*size,x=Math.floor(px),z=Math.floor(pz)
      const r=radius*(.72+.48*rand())
      if (room[z*size+x] < r+.15) continue
      const strength = (.23+.77*rand())*Math.min(1,.27+.17*r)
      const extent=Math.ceil(2*r+2.5)
      for(let j=z-extent;j<=z+extent;j++) for(let k=x-extent;k<=x+extent;k++){
        const dx=k+.5-px,dz=j+.5-pz,d=Math.sqrt(dx*dx+dz*dz)
        const id=(j&mask)*size+(k&mask), p=4*id
        room[id]=Math.min(room[id],d-r)
        const edge=d-r
        if(edge>1.5) continue
        const cov=Math.min(1,Math.max(0,.35-edge))
        const rim=Math.max(0,1-Math.abs(edge-.12)*1.12)
        const light=.5+.5*(.9*dx+.39*dz)/Math.max(.5,d)
        out[p]=Math.max(out[p],Math.round(255*strength*cov))
        out[p+1]=Math.max(out[p+1],Math.round(255*rim*light))
        out[p+2]=Math.max(out[p+2],Math.round(255*rim*(1-light)))
        out[p+3]=Math.max(out[p+3],Math.round(255*cov))
      }
    }
  }
  return out
}

export function createCaps() {
  const tile = new DataTexture(makeCaps(),512,512)
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.generateMipmaps = true
  tile.minFilter = LinearMipmapLinearFilter
  tile.magFilter = LinearFilter
  tile.name = 'WateryJS · air pockets'
  tile.needsUpdate = true
  return tile
}
