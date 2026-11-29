import type { SvgPathStats } from "@/lib/svg-stats"
import { sanitizeSvgMarkup } from "@/lib/svg-sanitize"

type Props = {
  svgMarkup: string
  stats: SvgPathStats
}

export function PathPreview({ svgMarkup, stats }: Props) {
  const safeSvg = sanitizeSvgMarkup(svgMarkup)

  return (
    <section aria-label="Curve-point paths view" className="space-y-3">
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted-foreground">Paths</dt>
          <dd className="font-mono text-lg">{stats.pathCount}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Points / cmds</dt>
          <dd className="font-mono text-lg">{stats.pointCount}</dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-muted-foreground">Commands</dt>
          <dd className="font-mono text-xs break-all">
            {Object.entries(stats.commands)
              .map(([k, v]) => `${k}:${v}`)
              .join(" ")}
          </dd>
        </div>
      </dl>
      {safeSvg ? (
        <div
          className="min-h-48 rounded-xl border bg-white p-4 [&_svg]:max-h-64 [&_svg]:w-full"
          dangerouslySetInnerHTML={{ __html: safeSvg }}
        />
      ) : (
        <p className="text-sm text-muted-foreground" role="status">
          SVG preview unavailable (invalid or empty markup).
        </p>
      )}
    </section>
  )
}