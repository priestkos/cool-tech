import type { EnvironmentName, GemShape, SpeciesKey } from "procedural-gems"

export type GemLabOptions = {
  species: SpeciesKey
  shape: GemShape
  seed: number
  environment: EnvironmentName
  hue: number
  fire: number
  glow: number
}

export const DEFAULT_LAB: GemLabOptions = {
  species: "amethyst",
  shape: "brilliant",
  seed: 7,
  environment: "studio",
  hue: 0,
  fire: 0.5,
  glow: 0.2,
}