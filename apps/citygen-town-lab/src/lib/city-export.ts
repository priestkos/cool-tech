import type { CityData } from "citygen"

export function cityToExport(city: CityData) {
  return {
    settings: city.settings,
    bounds: city.bounds,
    counts: {
      roads: city.layout.roads.length,
      junctions: city.layout.junctions.length,
      blocks: city.blocks.length,
      buildings: city.buildings.length,
      trees: city.trees.length,
    },
    blocks: city.blocks.map((b) => ({
      key: b.shape.key,
      district: b.district,
      parking: b.parking ?? false,
      area: b.shape.area,
      centre: b.shape.centre,
      outline: b.shape.outline,
    })),
    buildings: city.buildings.map((b) => ({
      id: b.id,
      kind: b.kind,
      district: b.district,
      block: b.block,
      x: b.x,
      y: b.y,
      z: b.z,
      yaw: b.yaw,
      width: b.width,
      depth: b.depth,
      height: b.height,
    })),
    plan: {
      nodes: city.plan.nodes.length,
      streets: city.plan.streets.length,
    },
  }
}

export type CityExport = ReturnType<typeof cityToExport>

export function stableStringify(value: unknown): string {
  return JSON.stringify(value)
}