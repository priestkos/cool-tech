import type { CityData } from "citygen"
import type { District } from "citygen"

export function cityStats(city: CityData) {
  const districts: Partial<Record<District | "parking", number>> = {}
  for (const block of city.blocks) {
    const key = block.parking ? "parking" : block.district
    districts[key] = (districts[key] ?? 0) + 1
  }
  return {
    roads: city.layout.roads.length,
    junctions: city.layout.junctions.length,
    blocks: city.blocks.length,
    buildings: city.buildings.length,
    trees: city.trees.length,
    districts,
  }
}