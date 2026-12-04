import { DISTRICT_LEGEND } from "@/lib/zoning"

export function ZoningLegend() {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs" aria-label="District legend">
      {DISTRICT_LEGEND.map((d) => (
        <li key={d.id} className="flex items-center gap-2">
          <span
            className="inline-block size-3 rounded-sm border border-border/60"
            style={{ backgroundColor: d.color }}
            aria-hidden
          />
          <span>{d.label}</span>
        </li>
      ))}
    </ul>
  )
}