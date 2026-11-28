import {
  DEFAULT_CITY,
  TOWN_CHARACTER_KNOBS,
  type CitySettings,
  type TownCharacter,
} from "citygen"

export interface LabMeshToggles {
  laneMarkings: boolean
  sidewalks: boolean
  buildings: boolean
}

export interface LabSettings {
  seed: number
  character: TownCharacter
  width: number
  depth: number
  block: number
  irregular: number
  angle: number
  lots: number
  parks: number
  parking: number
  downtown: number
  minHeight: number
  maxHeight: number
  crossings: boolean
  trees: boolean
  crossStreet: boolean
  curvy: number
  culdesacs: number
  density: number
  core: number
  mesh: LabMeshToggles
  showZoning: boolean
}

const knobs = TOWN_CHARACTER_KNOBS[DEFAULT_CITY.character]

export const DEFAULT_LAB: LabSettings = {
  seed: DEFAULT_CITY.seed,
  character: DEFAULT_CITY.character,
  width: DEFAULT_CITY.width,
  depth: DEFAULT_CITY.depth,
  block: DEFAULT_CITY.block,
  irregular: DEFAULT_CITY.irregular,
  angle: DEFAULT_CITY.angle,
  lots: DEFAULT_CITY.lots,
  parks: DEFAULT_CITY.parks,
  parking: DEFAULT_CITY.parking,
  downtown: DEFAULT_CITY.downtown,
  minHeight: DEFAULT_CITY.minHeight,
  maxHeight: DEFAULT_CITY.maxHeight,
  crossings: DEFAULT_CITY.crossings,
  trees: DEFAULT_CITY.trees,
  crossStreet: true,
  curvy: knobs.curvy,
  culdesacs: knobs.culdesacs,
  density: knobs.density,
  core: knobs.core,
  mesh: { laneMarkings: true, sidewalks: true, buildings: true },
  showZoning: false,
}

export function parseNumber(raw: string | null): number | undefined {
  if (raw == null || raw === "") return undefined
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

export function parseBool(raw: string | null): boolean | undefined {
  if (raw == null) return undefined
  if (raw === "1" || raw === "true") return true
  if (raw === "0" || raw === "false") return false
  return undefined
}

export function applyCharacterKnobs(character: TownCharacter, prev: LabSettings): LabSettings {
  const k = TOWN_CHARACTER_KNOBS[character]
  return {
    ...prev,
    character,
    curvy: k.curvy,
    culdesacs: k.culdesacs,
    density: k.density,
    core: k.core,
    crossStreet: character === "city",
  }
}

export function labToCitySettings(lab: LabSettings): CitySettings {
  return {
    seed: lab.seed,
    character: lab.character,
    width: lab.width,
    depth: lab.depth,
    block: lab.block,
    irregular: lab.irregular,
    angle: lab.angle,
    lots: lab.lots,
    parks: lab.parks,
    parking: lab.parking,
    downtown: lab.downtown,
    minHeight: lab.minHeight,
    maxHeight: lab.maxHeight,
    crossings: lab.crossings,
    trees: lab.trees,
    crossStreet: lab.crossStreet,
    curvy: lab.curvy,
    culdesacs: lab.culdesacs,
    density: lab.density,
    core: lab.core,
  }
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000)
}