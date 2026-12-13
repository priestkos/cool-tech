import {
  CameraFlightOptions,
  ImmersiveMapCameraPosition,
} from '@artembobkin/immersive-map'

export type FlyPresetId = 'overview' | 'matterhorn' | 'manhattan' | 'rome'

export interface FlyPreset {
  readonly id: FlyPresetId
  readonly label: string
  readonly position: ImmersiveMapCameraPosition
  readonly flight: ReturnType<typeof CameraFlightOptions.make>
}

/** Matterhorn summit area (Mapterhorn / Zermatt). Not in ImmersiveMapCity. */
const MATTERHORN = ImmersiveMapCameraPosition.make(45.9763, 7.6586, 13.2, 0.35, 0.75)

/** Lower Manhattan for extruded buildings demo. */
const MANHATTAN = ImmersiveMapCameraPosition.make(40.7074, -74.0092, 15.2, -0.55, 0.92)

const ROME = ImmersiveMapCameraPosition.city('rome', 14.5, 0.2, 0.85)

const OVERVIEW = ImmersiveMapCameraPosition.make(25, 10, 2.4, 0, 0.45)

export const FLY_PRESETS: readonly FlyPreset[] = [
  {
    id: 'overview',
    label: 'Overview',
    position: OVERVIEW,
    flight: CameraFlightOptions.make(2.4, 'greatCircle', 'overviewFirst'),
  },
  {
    id: 'matterhorn',
    label: 'Matterhorn',
    position: MATTERHORN,
    flight: CameraFlightOptions.make(2.8, 'greatCircle', 'overviewFirst'),
  },
  {
    id: 'manhattan',
    label: 'Manhattan',
    position: MANHATTAN,
    flight: CameraFlightOptions.make(2.6, 'mercatorShortestPath', 'overviewFirst'),
  },
  {
    id: 'rome',
    label: 'Rome',
    position: ROME,
    flight: CameraFlightOptions.make(2.5, 'greatCircle', 'overviewFirst'),
  },
] as const

export function getFlyPreset(id: FlyPresetId): FlyPreset {
  for (const preset of FLY_PRESETS) {
    if (preset.id === id) return preset
  }
  throw new Error(`Unknown fly preset: ${id}`)
}