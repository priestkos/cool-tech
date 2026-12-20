export const SEASON_KEYS = ['summer', 'autumn', 'winter', 'spring'] as const
export type SeasonKey = (typeof SEASON_KEYS)[number]

export const SEASON_LABELS: Record<SeasonKey, string> = {
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
  spring: 'Spring',
}

export type StormLabControls = {
  season: SeasonKey
  windMps: number
  precipPercent: number
  snowMode: boolean
  stormFrontSeconds: number
  stormFrontActive: boolean
  stormFrontAutoplay: boolean
}

export const DEFAULT_STORM_FRONT_DURATION = 30

export function defaultStormLabControls(season: SeasonKey = 'autumn'): StormLabControls {
  return {
    season,
    windMps: 7.6,
    precipPercent: 55,
    snowMode: season === 'winter',
    stormFrontSeconds: 0,
    stormFrontActive: false,
    stormFrontAutoplay: false,
  }
}

/** Maps UI scrub seconds (0–duration) to normalized storm-front progress. */
export function stormFrontProgressFromSeconds(
  seconds: number,
  duration = DEFAULT_STORM_FRONT_DURATION,
): { progress: number; phase: number } {
  const clamped = Math.min(Math.max(0, seconds), duration)
  const progress = duration > 0 ? clamped / duration : 0
  return { progress, phase: 30 * progress }
}

/** Apply wind and precipitation sliders to AllWeatherJS weather patch objects. */
export function weatherPatchFromControls(controls: StormLabControls): Record<string, number> {
  const precip = controls.precipPercent / 100
  if (controls.snowMode) {
    return { speed: controls.windMps, snow: precip, rain: 0, storm: 0 }
  }
  return {
    speed: controls.windMps,
    rain: precip,
    storm: Math.min(1, precip * 0.85 + 0.05),
  }
}

export function seasonToSimulationIndex(season: SeasonKey): number {
  const map: Record<SeasonKey, number> = { summer: 0, spring: 1, autumn: 2, winter: 3 }
  return map[season]
}

export type WetnessReadout = {
  wetness: number
  leafWater: number
  fabric: number
  snowCover: number
  runoffDrops: number
  rainSkinWet: number
}

export function wetnessReadoutFromState(
  state: {
    wetness: number
    leafWater: number
    fabric: number
    snowCover: number
  },
  runoffCount = 0,
): WetnessReadout {
  return {
    wetness: state.wetness,
    leafWater: state.leafWater,
    fabric: state.fabric,
    snowCover: state.snowCover,
    runoffDrops: runoffCount,
    rainSkinWet: Math.max(state.leafWater, state.wetness),
  }
}