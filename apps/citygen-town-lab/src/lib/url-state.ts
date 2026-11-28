import type { TownCharacter } from "citygen"
import { TOWN_CHARACTERS } from "citygen"
import type { LabMeshToggles, LabSettings } from "../features/citylab/defaults"
import {
  applyCharacterKnobs,
  DEFAULT_LAB,
  labToCitySettings,
  parseBool,
  parseNumber,
} from "../features/citylab/defaults"

function parseCharacter(raw: string | null): TownCharacter | undefined {
  if (!raw) return undefined
  return (TOWN_CHARACTERS as readonly string[]).includes(raw) ? (raw as TownCharacter) : undefined
}

export function settingsFromSearchParams(search: string): Partial<LabSettings> {
  const p = new URLSearchParams(search)
  const partial: Partial<LabSettings> = {}

  const seed = parseNumber(p.get("seed"))
  if (seed !== undefined) partial.seed = Math.round(seed)
  const character = parseCharacter(p.get("character"))
  if (character) partial.character = character

  for (const key of [
    "width",
    "depth",
    "block",
    "irregular",
    "angle",
    "lots",
    "parks",
    "parking",
    "downtown",
    "minHeight",
    "maxHeight",
    "curvy",
    "culdesacs",
    "density",
    "core",
  ] as const) {
    const n = parseNumber(p.get(key))
    if (n !== undefined) partial[key] = n
  }

  const crossStreet = parseBool(p.get("crossStreet"))
  if (crossStreet !== undefined) partial.crossStreet = crossStreet
  const crossings = parseBool(p.get("crossings"))
  if (crossings !== undefined) partial.crossings = crossings
  const trees = parseBool(p.get("trees"))
  if (trees !== undefined) partial.trees = trees

  const showZoning = parseBool(p.get("zoning"))
  if (showZoning !== undefined) partial.showZoning = showZoning

  const mesh: Partial<LabMeshToggles> = {}
  const lane = parseBool(p.get("markings"))
  if (lane !== undefined) mesh.laneMarkings = lane
  const walks = parseBool(p.get("sidewalks"))
  if (walks !== undefined) mesh.sidewalks = walks
  const buildings = parseBool(p.get("buildings"))
  if (buildings !== undefined) mesh.buildings = buildings
  if (Object.keys(mesh).length) partial.mesh = { ...DEFAULT_LAB.mesh, ...mesh }

  return partial
}

export function settingsToSearchParams(settings: LabSettings): string {
  const p = new URLSearchParams()
  const city = labToCitySettings(settings)
  p.set("seed", String(city.seed))
  p.set("character", city.character)
  p.set("width", String(city.width))
  p.set("depth", String(city.depth))
  p.set("block", String(city.block))
  p.set("irregular", String(city.irregular))
  p.set("angle", String(city.angle))
  p.set("lots", String(city.lots))
  p.set("parks", String(city.parks))
  p.set("parking", String(city.parking))
  p.set("downtown", String(city.downtown))
  p.set("minHeight", String(city.minHeight))
  p.set("maxHeight", String(city.maxHeight))
  p.set("crossings", String(city.crossings))
  p.set("trees", String(city.trees))
  if (city.crossStreet !== undefined) p.set("crossStreet", String(city.crossStreet))
  if (city.curvy !== undefined) p.set("curvy", String(city.curvy))
  if (city.culdesacs !== undefined) p.set("culdesacs", String(city.culdesacs))
  if (city.density !== undefined) p.set("density", String(city.density))
  if (city.core !== undefined) p.set("core", String(city.core))

  p.set("markings", String(settings.mesh.laneMarkings))
  p.set("sidewalks", String(settings.mesh.sidewalks))
  p.set("buildings", String(settings.mesh.buildings))
  p.set("zoning", String(settings.showZoning))

  return p.toString()
}

export function mergeSettingsFromUrl(search: string): LabSettings {
  const partial = settingsFromSearchParams(search)
  let merged: LabSettings = { ...DEFAULT_LAB, ...partial }
  if (partial.character) {
    merged = applyCharacterKnobs(partial.character, merged)
  }
  return merged
}