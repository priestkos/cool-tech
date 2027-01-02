import { lenses, planar, sekor, sonnar, summicron, takumar, zuiko } from "ufo-lenses/r3f"
import type { Prescription } from "ufo-lenses/three"

export type LensKey = keyof typeof lenses

export const LENS_ORDER: LensKey[] = [
  "summicron",
  "sonnar",
  "takumar",
  "planar",
  "sekor",
  "zuiko",
]

export const LENS_BY_KEY: Record<LensKey, Prescription> = {
  summicron,
  sonnar,
  takumar,
  planar,
  sekor,
  zuiko,
}

export function lensLabel(key: LensKey): string {
  return LENS_BY_KEY[key].shortName || LENS_BY_KEY[key].name
}

export function widestFNumber(lens: Prescription): number {
  return lens.fNumber
}