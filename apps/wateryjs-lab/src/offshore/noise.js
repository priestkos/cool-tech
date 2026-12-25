import { makeWaterGrain } from '../microstructure.js'

// Wind roughness RG, broadband density B and foam pores A.
export function foamNoise(size = 256, seed = 1) {
  return makeWaterGrain(seed, size)
}
