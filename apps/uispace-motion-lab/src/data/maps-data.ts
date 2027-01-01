import countries from "world-atlas/countries-110m.json"
import land from "world-atlas/land-110m.json"
import type { MapValue } from "@uispace/maps/choropleth-map"
import type { GeoInput } from "@uispace/maps/map-kit"
import type { GlobeArc } from "@uispace/maps/globe-map"
import type { MapPoint } from "@uispace/maps/flow-map"

export const worldCountries = countries as unknown as GeoInput
export const worldLand = land as unknown as GeoInput

/** Illustrative life expectancy (years), rounded — demo only. */
const LIFE: Record<string, number> = {
  Japan: 84,
  Switzerland: 83,
  Spain: 83,
  Australia: 83,
  Canada: 82,
  France: 82,
  Germany: 81,
  "United States of America": 79,
  Brazil: 76,
  Mexico: 75,
  India: 71,
  China: 77,
  Nigeria: 55,
  "South Africa": 64,
  Egypt: 72,
  "United Kingdom": 81,
}

export const lifeExpectancy: MapValue[] = Object.entries(LIFE).map(([id, value]) => ({
  id,
  value,
}))

export const offices: MapPoint[] = [
  { id: "sf", label: "San Francisco", lng: -122.42, lat: 37.77, value: 420 },
  { id: "ny", label: "New York", lng: -74.0, lat: 40.71, value: 310 },
  { id: "ldn", label: "London", lng: -0.13, lat: 51.51, value: 280 },
  { id: "tyo", label: "Tokyo", lng: 139.69, lat: 35.69, value: 260 },
  { id: "sin", label: "Singapore", lng: 103.82, lat: 1.35, value: 220 },
  { id: "syd", label: "Sydney", lng: 151.21, lat: -33.87, value: 120 },
]

export const officeLinks: GlobeArc[] = [
  { from: "sf", to: "tyo" },
  { from: "sf", to: "ny" },
  { from: "ny", to: "ldn" },
  { from: "ldn", to: "sin" },
  { from: "sin", to: "syd" },
]