import { ImmersiveMapSettings } from '@artembobkin/immersive-map'

const BUILDINGS_ON_ZOOM = 14
const BUILDINGS_OFF_ZOOM = 30

export type ProjectionMode = 'globe' | 'flat'

export function buildMapSettings(options: {
  terrainEnabled: boolean
  buildingsEnabled: boolean
  projection: ProjectionMode
}): ImmersiveMapSettings {
  let settings = ImmersiveMapSettings.default
  settings = settings.groundRelief({ isEnabled: options.terrainEnabled })
  settings = settings.buildingExtrusion({
    buildingsMinimumZoom: options.buildingsEnabled ? BUILDINGS_ON_ZOOM : BUILDINGS_OFF_ZOOM,
  })
  settings = settings.globe({ isEnabled: options.projection === 'globe' })
  return settings
}