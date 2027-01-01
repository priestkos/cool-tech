import { Elevated } from "@/components/tahoeui/lib/elevated"
import { cn } from "@/components/tahoeui/lib/utils"
import { CHART_META, trendLabel, type ChartId, type Segment, type Weeks, seriesFor } from "@/lib/growth-data"

type ChartCardProps = {
  chartId: ChartId
  weeks: Weeks
  segment: Segment
  highlighted?: boolean
}

export function ChartCard({ chartId, weeks, segment, highlighted = false }: ChartCardProps) {
  const meta = CHART_META[chartId]
  const values = seriesFor(chartId, weeks, segment)
  const max = Math.max(...values, 1)

  return (
    <Elevated
      offset={2}
      data-testid={`chart-${chartId}`}
      className={cn(
        "space-y-3 p-4 transition-shadow",
        highlighted &&
          "ring-2 ring-[var(--highlight)] shadow-[0_0_0_4px_color-mix(in_oklab,var(--highlight)_35%,transparent)]",
      )}
    >
      <hgroup className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-reading font-medium">{meta.title}</h3>
          {highlighted ? (
            <span className="rounded-full bg-[color-mix(in_oklab,var(--highlight)_40%,transparent)] px-2 py-0.5 text-subtitle font-medium">
              Agent focus
            </span>
          ) : null}
        </div>
        <p className="text-muted-foreground text-subtitle">{meta.subtitle}</p>
      </hgroup>
      <div className="flex items-end gap-1.5" style={{ height: 112 }} aria-hidden>
        {values.map((v, i) => (
          <div
            key={i}
            className="flex-1 rounded-md bg-[color-mix(in_oklab,var(--highlight)_55%,var(--foreground)_10%)]"
            style={{ height: `${(v / max) * 100}%`, minHeight: 4 }}
            title={`${v}`}
          />
        ))}
      </div>
      <p className="text-muted-foreground text-subtitle">{trendLabel(chartId, weeks, segment)}</p>
      <p className="sr-only">
        {meta.title}: {values.join(", ")}
        {meta.unit ? ` ${meta.unit}` : ""}
      </p>
    </Elevated>
  )
}