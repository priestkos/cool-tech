import type { CityBlock } from "citygen"
import type { District } from "citygen"

export const DISTRICT_LEGEND: { id: District | "parking"; label: string; color: string }[] = [
  { id: "downtown", label: "Downtown", color: "#c2410c" },
  { id: "shops", label: "Shops", color: "#ca8a04" },
  { id: "suburb", label: "Suburb", color: "#16a34a" },
  { id: "industrial", label: "Industrial", color: "#64748b" },
  { id: "park", label: "Park", color: "#22c55e" },
  { id: "empty", label: "Open", color: "#a8a29e" },
  { id: "parking", label: "Parking lot", color: "#475569" },
]

const districtColorMap = Object.fromEntries(
  DISTRICT_LEGEND.filter((d) => d.id !== "parking").map((d) => [d.id, d.color]),
) as Record<District, string>

const PARKING_COLOR =
  DISTRICT_LEGEND.find((d) => d.id === "parking")?.color ?? "#475569"

export function districtColor(block: CityBlock): string {
  if (block.parking) return PARKING_COLOR
  return districtColorMap[block.district] ?? "#888888"
}

export function legendKeyForBlock(block: CityBlock): District | "parking" {
  return block.parking ? "parking" : block.district
}