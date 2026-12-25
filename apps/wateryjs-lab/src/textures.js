import {
  DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping
} from 'three'
import { currentMap } from './current.js'

// The phase, impact centre and foam channels share a lookup. Levels must
// have wrapped borders so a moving eddy never reveals the edge of a tile.
function noise(seed) {
  let bits = seed | 0
  function roll() {
    bits = (Math.imul(bits, 1664525) + 1013904223) | 0
    return (bits >>> 0) / 4294967296
  }
  const pixels = new Uint8Array(256 * 256 * 4)
  const foam = new Float32Array(256 * 256)
  for (let n = 0; n < pixels.length; n += 4) {
    pixels[n] = roll() * 256
    pixels[n + 1] = roll() * 256
    pixels[n + 2] = roll() * 256
  }
  for (let k = 0; k < 6; k++) {
    const m = 8 << k, mask = m - 1
    const lattice = Float32Array.from({ length: m * m }, roll)
    const amplitude = [0.26, 0.21, 0.18, 0.14, 0.12, 0.09][k]
    for (let y = 0, i = 0; y < 256; y++) {
      const t = y * m / 256, a = Math.floor(t), b = (a + 1) & mask
      const f = t - a, v = f * f * (3 - 2 * f)
      for (let x = 0; x < 256; x++, i++) {
        const s = x * m / 256, l = Math.floor(s), r = (l + 1) & mask
        const g = s - l, u = g * g * (3 - 2 * g)
        const top = lattice[a * m + l] * (1 - u) + lattice[a * m + r] * u
        const bottom = lattice[b * m + l] * (1 - u) + lattice[b * m + r] * u
        foam[i] += amplitude * (top * (1 - v) + bottom * v)
      }
    }
  }
  for (let i = 0; i < foam.length; i++) {
    pixels[4 * i + 3] = 255 * Math.max(0, Math.min(1, (foam[i] - 0.5) * 1.65 + 0.5))
  }
  return new DataTexture(pixels, 256, 256)
}

function tile(texture) {
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

// A tile of close-packed air cells, largest first. The distance remaining
// in the gaps limits each subsequent radius. Wrapped splats give seamless
// minification without a per-fragment neighbourhood search.
export function foamCells(seed) {
  let bits=seed^0x42311577
  const roll=()=>((bits=Math.imul(1664525,bits)+1013904223|0)>>>0)/4294967296
  const n=256, gap=new Float32Array(n*n).fill(14), pixels=new Uint8Array(4*n*n)
  for(let i=0;i<gap.length;i++) pixels[4*i+3]=255*roll()
  for(let i=0;i<9800;i++){
    const cx=roll()*n|0,cy=roll()*n|0
    const radius=Math.min(gap[cx+n*cy]-.22,(.89+.31*roll())*(1.15+11.7/(1+i*.012)))
    if(radius<1.17)continue
    const span=Math.ceil(radius+12), gloss=.37+.63*roll()
    for(let y=-span;y<=span;y++)for(let x=-span;x<=span;x++){
      const k=((cx+x)&255)+n*((cy+y)&255), d=Math.sqrt(x*x+y*y)-radius
      if(d>=gap[k])continue
      gap[k]=d
      if(d>1.3)continue
      const rim=Math.max(0,1-Math.abs(d+.16)*.79)
      const core=Math.max(0,Math.min(1,-d*.84))*(.33+.67*Math.min(1,radius*.21))
      pixels[4*k]=255*core
      pixels[4*k+1]=255*rim*(.52+.46*(x*.6+y*.8)/(radius+1.3))
      pixels[4*k+2]=255*gloss*Math.max(0,Math.min(1,1-d))
    }
  }
  return tile(new DataTexture(pixels,n,n))
}

export function makeTextures({ data, layout }, seed) {
  const { n, layers } = layout
  const waves = tile(new DataArrayTexture(data, n, n, layers))
  const phase = tile(noise(seed))
  const sky = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  sky.minFilter = sky.magFilter = LinearFilter
  sky.needsUpdate = true
  return { waves, phase, sky }
}

export const still = currentMap({ minX: 0, maxX: 1, minZ: 0, maxZ: 1, width: 2, sample() {} })

export function fieldTexture(field) {
  const { width, height, data, minX, minZ, maxX, maxZ, range } = field
  if(field.mobility!=null&&(!(field.mobility instanceof Uint8Array)||field.mobility.length!==width*height))
    throw new TypeError('Expected one mobility byte per cell')
  if (field.depth != null && (!(field.depth instanceof Uint8Array) || field.depth.length !== width*height))
    throw new TypeError('Expected one depth byte per cell')
  if (!(data instanceof Uint8Array) || data.length !== width * height * 4 ||
      ![width, height].every(n => Number.isInteger(n) && n >= 2) ||
      ![minX, minZ, maxX, maxZ, range].every(Number.isFinite) ||
      !(maxX > minX && maxZ > minZ && range > 0)) throw new TypeError('Expected a currentMap')
  const map = new DataTexture(data, width, height)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}
