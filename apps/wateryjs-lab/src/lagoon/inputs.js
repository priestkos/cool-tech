// Uniform layout shared by the GLSL and WGSL lagoon passes. Every entry is a
// vec4; the meaning of each component is documented where it is written.
export const lagoonInputs = Object.freeze([
  'lgSun', 'lgSunW', 'lgSunColor', 'lgSkyE', 'lgZenith', 'lgHorizon', 'lgAbsorb', 'lgDown',
  'lgLevel', 'lgTiles', 'lgLayers', 'lgSwellM', 'lgEye', 'lgFwd', 'lgRight', 'lgUp', 'lgScreen',
  'lgBedBox', 'lgCoverBox', 'lgSolidBox', 'lgBedInfo', 'lgLandA', 'lgLandP', 'lgKind'
])
export const stoneSlots = 6
export const landHarmonics = Object.freeze([2, 3, 5, 7])

// Sine of the elevation of a distant shoreline seen from near the origin,
// as a function of azimuth atan2(x, z). The site mesh and the sky use it.
export function landElevation(land, azimuth) {
  let s = land.base
  for (let i = 0; i < 4; i++) s += land.amplitudes[i] * Math.sin(landHarmonics[i] * azimuth + land.phases[i])
  return s
}
