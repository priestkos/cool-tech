import { sin, abs, mix, smoothstep } from 'three/tsl'
import {
  createGrassWind,
  grassProfiles,
  cropProfiles,
  biomeProfiles,
  vineyardProfile,
  vineyardLayout,
} from 'weedsjs'

const grass = Object.values(grassProfiles)

function mownStrip(xz, progress) {
  const center = sin(xz.y.mul(0.91).sub(3.43)).mul(0.77)
  const edge = smoothstep(0.57, 0.74, abs(xz.x.sub(center)))
  return mix(progress, 1, edge)
}

const defaultTune = {
  height: 100,
  variation: 100,
  density: 100,
  clumping: 100,
  row: 100,
  jitter: 100,
  wear: 78,
  moisture: 43,
  disturbance: 56,
  flowers: 100,
  maturity: 50,
  wetness: 0,
  drought: 0,
  growth: 100,
  gusts: 35,
  cut: 3.5,
  patch: 1.2,
  clump: 42,
  band: 2.8,
}

export function createMeadowTuning({
  collection,
  habitat,
  cropKey,
  seedDefaults,
  onRebuild,
  requestRender,
}) {
  let mode = collection
  const preset = () =>
    mode === 'crop' ? (cropProfiles[cropKey] ?? vineyardProfile) : grass[0]
  const margin = () => mode === 'biome'
  const crops = () => mode === 'crop'
  let profile = biomeProfiles[habitat]
  let activeVine = crops && cropKey === 'vineyard'

  const tune = { ...defaultTune, ...seedDefaults }

  function applyBiomeDefaults(vine = false) {
    activeVine = vine
    profile = biomeProfiles[habitat]
    tune.moisture = Math.round((profile?.moisture ?? 0.43) * 100)
    tune.disturbance = Math.round((profile?.disturbance ?? 0.56) * 100)
    tune.maturity = Math.round(
      (crops() ? (vine ? 88 : 60) : margin() && profile ? profile.maturity : 0.5) * 100,
    )
  }

  applyBiomeDefaults(activeVine)

  let targetX = 0
  let targetZ = 0
  let growth = tune.growth / 100

  function target() {
    const a = (seedDefaults.windBearingDeg ?? 292) * (Math.PI / 180)
    const w = (seedDefaults.windStrength ?? 48) / 100
    targetX = Math.cos(a) * w
    targetZ = Math.sin(a) * w
  }
  target()

  const wind = createGrassWind(targetX, targetZ)

  return {
    wind,
    get heightScale() {
      return tune.height * 0.01
    },
    get growth() {
      return growth
    },
    get conditions() {
      const pct = (n) => Math.min(100, Math.max(0, n)) * 0.01
      return {
        wetness: pct(tune.wetness),
        drought: pct(tune.drought),
        maturity: pct(tune.maturity),
      }
    },
    setWind(strengthPercent, bearingDeg) {
      seedDefaults.windStrength = strengthPercent
      seedDefaults.windBearingDeg = bearingDeg
      target()
      requestRender?.()
    },
    setDensity(percent) {
      tune.density = percent
    },
    selectPlot(which, vine = false) {
      habitat = which
      applyBiomeDefaults(vine)
      requestRender?.()
    },
    switchCollection(next, key) {
      mode = next === 'biome' ? 'biome' : next === 'crop' ? 'crop' : 'grass'
      activeVine = next === 'crop' && key === 'vineyard'
      applyBiomeDefaults(activeVine)
      growth = 1
      tune.growth = 100
      requestRender?.()
    },
    placement() {
      const p = preset()
      const spacing = margin()
        ? {
            width: tune.band * 0.01 * 2.8,
            moisture: tune.moisture / 100,
            flowers: tune.flowers / 100,
            disturbance: tune.disturbance / 100,
            variation: tune.variation / 100,
          }
        : crops()
          ? {
              rowSpacing: p.rowSpacing * tune.row * 0.01,
              jitter: tune.jitter / 100,
              ...(p === vineyardProfile ? { wear: tune.wear / 100, alleys: 'alternate' } : {}),
              heightVariation: 0.16 * tune.variation / 100,
            }
          : {
              clumping: Math.min(1, p.clumping * tune.clumping / 100),
              patchSize: tune.patch,
              clumpSize: tune.clump / 100,
              heightVariation: p.heightVariation * tune.variation / 100,
            }
      return {
        ...spacing,
        density: tune.density / 100,
      }
    },
    update(dt, windStrength, windBearingDeg) {
      seedDefaults.windStrength = windStrength
      seedDefaults.windBearingDeg = windBearingDeg
      target()
      wind.advance(dt, targetX, targetZ)
      wind.gusts = tune.gusts / 100
      const steering =
        Math.abs(targetX - wind.x) + Math.abs(targetZ - wind.z) > 0.0001
      return steering || wind.gusts > 0
    },
    apply(field, styleIndex = 0) {
      if (mode === 'grass') field.setGrowthNode(null)
      field.setGrowth(growth, mode === 'grass' ? tune.cut * 0.01 : 0)
      const h =
        (margin() ? (profile?.height ?? 1) : preset(styleIndex).height) *
        this.heightScale
      field.setHeight(h)
      field.setConditions(this.conditions)
    },
  }
}

export { mownStrip }