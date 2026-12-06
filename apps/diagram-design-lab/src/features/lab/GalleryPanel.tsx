import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DIAGRAM_TYPES } from "@/lib/diagram-types"
import type { GalleryEntry } from "@/lib/gallery-filter"
import type { DiagramLabApi } from "@/features/lab/useDiagramLab"

export function GalleryPanel({ api }: { api: DiagramLabApi }) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle>Template gallery</CardTitle>
        <p className="text-[10px] text-muted-foreground">
          Real upstream <code>example-*.html</code> fixtures @{" "}
          <code className="text-[9px]">8a6398c</code>
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="text-[10px] font-medium" htmlFor="type-filter">
              Diagram type
            </label>
            <select
              id="type-filter"
              className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
              value={api.typeFilter}
              onChange={(e) =>
                api.setTypeFilter(e.target.value as typeof api.typeFilter)
              }
            >
              <option value="all">All types ({DIAGRAM_TYPES.length})</option>
              {DIAGRAM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-medium" htmlFor="gallery-search">
              Search
            </label>
            <input
              id="gallery-search"
              className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
              placeholder="variant, file name…"
              value={api.search}
              onChange={(e) => api.setSearch(e.target.value)}
            />
          </div>
        </div>

        <ul className="max-h-[280px] space-y-1 overflow-y-auto pr-1 text-xs">
          {api.filtered.slice(0, 120).map((entry: GalleryEntry) => {
            const active = api.selectedFile === entry.file
            return (
              <li key={entry.file}>
                <button
                  type="button"
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted ${
                    active ? "bg-muted font-medium" : ""
                  }`}
                  onClick={() => api.selectEntry(entry)}
                >
                  <span className="truncate">{entry.type}</span>
                  <Badge variant="outline" className="shrink-0">
                    {entry.variant}
                  </Badge>
                </button>
              </li>
            )
          })}
          {api.filtered.length > 120 ? (
            <li className="px-2 py-1 text-[10px] text-muted-foreground">
              Showing first 120 of {api.filtered.length} matches — narrow the filter.
            </li>
          ) : null}
        </ul>
      </CardContent>
    </Card>
  )
}