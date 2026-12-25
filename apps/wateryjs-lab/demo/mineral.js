import { DataTexture, LinearMipmapLinearFilter, LinearFilter, RepeatWrapping } from 'three'
import { noise, random, sat, smooth, turn } from './seed.js'

export function tile(data, width, height = width) {
  const map = new DataTexture(data, width, height)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// Build the fine grain once at startup. Tint is supplied by each stone,
// the normal field follows its flaky seams and the chips on the bed.
export function mineral(gravel = false, neutral = false) {
  const n = 512, total = n * n, mask = n - 1
  const rand = random(gravel ? 1718 : 122)
  const colour = new Uint8ClampedArray(4 * total), height = new Float32Array(total)
  const normal = new Uint8ClampedArray(4 * total)
  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      const u = x / n, v = y / n, k = i * 4
      const a = noise(4 * u, 4 * v, 3)
      const b = noise(16 * u, 16 * v, 15)
      const c = noise(32 * (u + 0.04 * a), 32 * v, 31)
      const d = noise(64 * u, 64 * v, 63)
      const e = noise(128 * u, 128 * v, 127)
      const f = noise(256 * u, 256 * v, 255)
      const sand = rand() - 0.5
      const base = 0.29 * a + 0.21 * b + 0.19 * c + 0.13 * d + 0.1 * e + 0.08 * f
      const layers = 3 * v + 2 * u + 1.91 * a + 0.19 * c + 0.041 * e
      const streak = 1 - smooth(0.018, 0.16, Math.abs(Math.sin(turn * layers)))
      const fissure = 1 - smooth(0, 0.035, Math.abs(base - 0.425 + 0.019 * e))
      const lichen = smooth(0.49, 0.69, a * 0.43 + b * 0.27 + c * 0.19 + d * 0.17 + sand * 0.07)
      const quartz = (0.32 * streak * c + 0.28 * smooth(0.68, 0.86, 0.25 * e + 0.47 * f + 0.29 * d))
      const lum = 0.019 + 0.94 * base + 0.17 * sand + 0.24 * (d + f - 1) + quartz - 0.13 * fissure
      colour[k] = 255 * lum * (1.01 + 0.24 * (c - 0.5) - 0.13 * lichen)
      colour[k + 1] = 255 * lum * (1.02 - 0.17 * (b - 0.5) + 0.025 * lichen)
      colour[k + 2] = 255 * lum * (0.98 - 0.23 * (c - 0.5) - 0.42 * lichen)
      colour[k + 3] = 255
      height[i] = base * 2.2 + 0.19 * e + 0.16 * f + 0.081 * sand - 0.16 * fissure + 0.23 * quartz
    }
  }
  if (gravel) {
    // At this scale a rounded, partly buried chip only spans a few texels.
    // The coarser fractions above it have real occlusion and silhouettes.
    for (let stone = 0; stone < 14260; stone++) {
      const u = rand() * n, v = rand() * n
      const r = 1.12 + 6.2 * (rand() ** 4), w = r * (0.46 + 0.46 * rand())
      const angle = rand() * turn, co = Math.cos(angle), si = Math.sin(angle)
      const value = 0.094 + 0.73 * rand(), warmth = rand() - 0.5
      for (let y = Math.floor(v - r - 2); y < v + r + 2; y++) {
        for (let x = Math.floor(u - r - 2); x < u + r + 2; x++) {
          const i = (x & mask) + n * (y & mask)
          const dx = (co * (x - u) + si * (y - v)) / r, dy = (si * (x - u) - co * (y - v)) / w
          const d = dx * dx + dy * dy
          if (d >= 1.75) continue
          const z = Math.sqrt(sat(1 - d))
          const h = 0.92 + 0.29 * r * z + 0.068 * rand()
          const k = i * 4
          if (d > 1 || h < height[i]) {
            if (height[i] < 1.32) {
              const shadow = 0.71 + 0.29 * smooth(0.91, 1.75, d)
              colour[k] *= shadow; colour[k + 1] *= shadow; colour[k + 2] *= shadow
            }
            continue
          }
          height[i] = h
          const c = 255 * value * (0.42 + 0.49 * z + rand() * 0.19)
          colour[k] = c * (1.02 + warmth * 0.55)
          colour[k + 1] = c
          colour[k + 2] = c * (0.95 - warmth * 0.51)
        }
      }
    }
  }
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    const dx = height[y * n + ((x - 1) & mask)] - height[y * n + ((x + 1) & mask)]
    const dy = height[((y - 1) & mask) * n + x] - height[((y + 1) & mask) * n + x]
    const z = gravel ? 0.77 : 0.45, inv = 127 / Math.sqrt(dx * dx + dy * dy + z * z)
    if (neutral || gravel) {
      // Retain mineral value and grain, keep the spectral cast in the water.
      const grey=.25*colour[k]+.62*colour[k+1]+.13*colour[k+2]
      const tint=!neutral?.6:gravel?.16:.09
      for(let c=k;c<k+3;c++)colour[c]=grey+(colour[c]-grey)*tint
    }
    normal[k] = 128 + dx * inv
    normal[k + 1] = 128 + dy * inv
    normal[k + 2] = 128 + z * inv
    normal[k + 3] = 255
  }
  return { map: tile(new Uint8Array(colour.buffer), n), normalMap: tile(new Uint8Array(normal.buffer), n) }
}
