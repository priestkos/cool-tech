import type { ViewQuery } from "@/lib/vendor-url"

export type SeaStatePreset = {
  id: string
  label: string
  description: string
  wind: number
  heading: number
  wavelength: number
  automatic: boolean
  fetchKm: number
  view?: ViewQuery
}

export const SEA_STATE_PRESETS: SeaStatePreset[] = [
  {
    id: "calm",
    label: "Calm",
    description: "0 m/s wind — flat water per upstream docs",
    wind: 0,
    heading: 45,
    wavelength: 38,
    automatic: false,
    fetchKm: 35,
  },
  {
    id: "fresh-breeze",
    label: "Fresh breeze",
    description: "8 m/s toward E, 28 m peak wavelength",
    wind: 8,
    heading: 90,
    wavelength: 28,
    automatic: false,
    fetchKm: 35,
  },
  {
    id: "storm",
    label: "Storm",
    description: "22 m/s toward W, shorter dominant seas",
    wind: 22,
    heading: 270,
    wavelength: 24,
    automatic: false,
    fetchKm: 35,
  },
  {
    id: "long-swell",
    label: "Long swell",
    description: "15 m/s toward 235° SW, 100 m swell (README benchmark scene)",
    wind: 15,
    heading: 235,
    wavelength: 100,
    automatic: false,
    fetchKm: 35,
  },
  {
    id: "fetch-jonswap",
    label: "Fetch-based JONSWAP",
    description: "Automatic peak from 80 km fetch at 13 m/s",
    wind: 13,
    heading: 45,
    wavelength: 38,
    automatic: true,
    fetchKm: 80,
  },
]

export const VIEW_PRESETS: Array<{ id: string; label: string; description: string; view: ViewQuery }> = [
  {
    id: "default",
    label: "Auto backend",
    description: "WebGPU when available, else WebGL2",
    view: {},
  },
  {
    id: "webgl2",
    label: "Force WebGL2",
    description: "?backend=webgl2",
    view: { backend: "webgl2" },
  },
  {
    id: "hide-objects",
    label: "Hide barge & island",
    description: "?hide=barge,island",
    view: { hide: ["barge", "island"] },
  },
  {
    id: "open-water",
    label: "Open water only",
    description: "?hide=foam,buoy,barge,island",
    view: { hide: ["foam", "buoy", "barge", "island"] },
  },
]