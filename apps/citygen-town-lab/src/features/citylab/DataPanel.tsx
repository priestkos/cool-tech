import { Button } from "@/components/ui/button"
import { cityToExport } from "@/lib/city-export"
import { ZoningLegend } from "./ZoningLegend"
import { StreetMinimap } from "./StreetMinimap"
import { cityStats } from "./stats"
import type { RefObject } from "react"
import type { CityLab } from "./useCityLab"
import type { CityViewportHandle } from "./CityViewport"

interface Props {
  lab: CityLab
  viewportRef: RefObject<CityViewportHandle | null>
}

export function DataPanel({ lab, viewportRef }: Props) {
  const stats = cityStats(lab.city)

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(cityToExport(lab.city), null, 2)], {
      type: "application/json",
    })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `citygen-seed-${lab.settings.seed}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const exportPng = () => {
    const data = viewportRef.current?.screenshotPng()
    if (!data) return
    const a = document.createElement("a")
    a.href = data
    a.download = `citygen-seed-${lab.settings.seed}.png`
    a.click()
  }

  const copyShare = async () => {
    const url = lab.shareUrl()
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      window.prompt("Share URL", url)
    }
  }

  const districtRows = Object.entries(stats.districts).sort(([a], [b]) => a.localeCompare(b))

  return (
    <div className="space-y-4 text-sm">
      <div className="grid grid-cols-2 gap-2 text-xs">
        <Stat label="Roads" value={stats.roads} />
        <Stat label="Junctions" value={stats.junctions} />
        <Stat label="Blocks" value={stats.blocks} />
        <Stat label="Buildings" value={stats.buildings} />
      </div>

      <div>
        <p className="mb-1 text-xs font-medium">Districts</p>
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {districtRows.map(([name, count]) => (
            <li key={name} className="flex justify-between gap-2">
              <span>{name}</span>
              <span className="tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      </div>

      <StreetMinimap city={lab.city} className="w-full max-w-full" />

      {lab.settings.showZoning ? (
        <div>
          <p className="mb-2 text-xs font-medium">Zoning legend</p>
          <ZoningLegend />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="button" size="sm" variant="outline" onClick={exportPng}>
          PNG screenshot
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={exportJson}>
          Export JSON
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={copyShare}>
          Copy share URL
        </Button>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border/60 bg-muted/40 px-2 py-1.5">
      <p className="text-muted-foreground">{label}</p>
      <p className="font-medium tabular-nums">{value}</p>
    </div>
  )
}