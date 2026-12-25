export * from './basin.js';
export * from './capture.js';
export * from './column.js';
export * from './drainage.js';
export * from './footprints.js';
export * from './optics.js';
export * from './reach.js';
export * from './reflected-ray.js';
export * from './runup.js';
export * from './sediment.js';
export * from './spectrum.js';
export * from './stone.js';
export * from './surface.js';
export * from './wave-compute.js';
export * from './current.js';
export { stoneCurrent } from './stone-current.js'
export { obstacleHead, stoneHead } from './stone-head.js'
export { createThicket } from './thicket.js'
export * from './water.js';
export {createBuoyancy,createWaterInteractions} from './interaction.js'
export * from './sound.js';
export * from './ear.js';
export * from './bodies.js';
export { createWaterNetwork } from './network.js'
export {createWaterWeather,readWeather} from './weather.js'
export * from './mirror.js';
export { createWaterSheet } from './sheet.js';

export { createBedSurvey } from './bed.js'

export { createWaterSpray } from './spray.js'
export { createSplash, createSurfSplash, createShoreSplash, splashKinds } from './splash.js'

export { createBreaker } from './breaker.js'
export { createRapids } from './rapids.js'
export { createSurfZone } from './surf-zone.js'
export { createCoastalForcing } from './offshore/forcing.js'
export { createOceanProbes } from './offshore/probes.js'
export { createRunout, surfBoundary } from './runout.js'
export { createIceEdge, createIceContact, iceColumn, thermalStep, winterGrid } from './ice/index.js'
export { createSwash, createSwashSimulation, createSwashWater, createWaveTrain } from './swash/index.js'
export { createLagoon } from './lagoon/index.js'
export { createSkiffWater, createWake, createCraft } from './skiff/index.js'
export { createSea, createOcean, createOpenSea, createOceanSpectrum, createHullDynamics, createShipSimulation } from './offshore/index.js'
export { createSpillway, createCascade } from './plunge.js'
export { createDropletCloud } from './droplets.js'
export { createCascadeIce } from './ice/cascade.js'
export { createIceView } from './ice/view.js'

export { createAirProbe } from './air-probe.js'

export { shoreField, shoreStages } from './shore-field.js'

export { createShoreMemory, filmLife } from './shore-memory.js'

export { packShades, shadeCover, sunOpen, sunEntry, sunFocus, sunBend, reflectance as waterReflectance,
  refract as waterRefract, extinction as waterExtinction, waterIndex, airToWater, sunRadius } from './transit.js'

export {
  WATER_VERTEX_GLSL,
  WATER_FRAGMENT_GLSL,
  createWaterUniforms,
  syncWaterUniforms,
  createWaterSurface,
} from './water-surface.js'

export {
  sampleWaveHeight,
  createBuoyancySolver,
} from './buoyancy.js'

export {
  WATER_PRESETS,
  getWaterPreset,
} from './presets.js'

export {
  MAX_IMPACTS,
  IMPACT_RIPPLE_GLSL,
  SHORE_WETNESS_GLSL,
  createImpactRing,
  createSplashPool,
  computeShoreWetness,
} from './impacts.js'

export {
  MAX_SWE_IMPULSES,
  KELVIN_HALF_ANGLE_RAD,
  KELVIN_TAN_ANGLE,
  SWE_STEP_GLSL,
  createSWERippleField,
  KELVIN_WAKE_GLSL,
  sampleKelvinWake,
  createWetnessTracker,
  createWaterAudioBus,
} from './sota-water.js'

/**
 * Create a FeldenEngine-compatible water module implementing the createModuleHost contract.
 *
 * @param {object} [options]
 * @param {string} [options.id='wateryjs']
 * @param {number} [options.baseLevel=0]
 */
export function createWaterModule({ id = 'wateryjs', baseLevel = 0 } = {}) {
  let waterLevel = baseLevel
  let initialized = false
  let disposed = false
  let lastState = {
    windSpeed: 0,
    rainIntensity: 0,
    temperatureC: 15,
    snowDepth: 0,
    waterLevel: baseLevel,
  }

  return {
    id,
    version: '0.8.4',
    cadence: 1,

    init(ctx) {
      disposed = false
      initialized = true
      waterLevel = baseLevel
      if (ctx?.signals && typeof ctx.signals.set === 'function') {
        ctx.signals.set('waterLevel', waterLevel)
      } else if (ctx?.signals && typeof ctx.signals === 'object') {
        ctx.signals.waterLevel = waterLevel
      }
      lastState = {
        windSpeed: 0,
        rainIntensity: 0,
        temperatureC: 15,
        snowDepth: 0,
        waterLevel,
      }
    },

    update(dt, ctx) {
      if (disposed || !initialized) return
      const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0
      const signals = ctx?.signals
      const read = (key, fallback) => {
        if (!signals) return fallback
        const val = typeof signals.get === 'function' ? signals.get(key) : signals[key]
        return Number.isFinite(val) ? val : fallback
      }

      const windSpeed = read('windSpeed', 0)
      const rainIntensity = read('rainIntensity', 0)
      const temperatureC = read('temperatureC', 15)
      const snowDepth = read('snowDepth', 0)

      // Rain raises water level; warm temperatures with snowpack add meltwater;
      // gentle drainage relaxes water level back toward baseLevel.
      const meltRate = temperatureC > 0 && snowDepth > 0
        ? Math.min(snowDepth, temperatureC * 0.002 * safeDt)
        : 0
      const rainGain = Math.max(0, rainIntensity) * 0.05 * safeDt
      const windEvap = Math.max(0, windSpeed) * 0.001 * safeDt
      const drainage = (waterLevel - baseLevel) * 0.02 * safeDt

      waterLevel = Math.max(baseLevel - 0.5, waterLevel + rainGain + meltRate - windEvap - drainage)

      if (signals && typeof signals.set === 'function') {
        signals.set('waterLevel', waterLevel)
      } else if (signals && typeof signals === 'object') {
        signals.waterLevel = waterLevel
      }

      lastState = { windSpeed, rainIntensity, temperatureC, snowDepth, waterLevel }
    },

    getState() {
      return { ...lastState }
    },

    dispose() {
      disposed = true
      initialized = false
    },
  }
}
