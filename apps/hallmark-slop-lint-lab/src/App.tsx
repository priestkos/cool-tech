import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { AuditReportView } from "@/features/lab/AuditReportView"
import { FixturePreview } from "@/features/lab/FixturePreview"
import { LintFindingsPanel } from "@/features/lab/LintFindingsPanel"
import { ThemeBrowser } from "@/features/lab/ThemeBrowser"
import { loadAllLintReports } from "@/lib/lint-loader"
import { groupFindingsByTier } from "@/lib/tier-grouping"
import {
  HALLMARK_VIEWPORT_WIDTHS,
  type FixtureId,
  type LintReport,
  type ViewportWidth,
} from "@/lib/lint-types"
import { filterFindingsForWidth } from "@/lib/width-scrubber"

type TabId = "gallery" | "lint" | "themes" | "audit"

const tabs: { id: TabId; label: string }[] = [
  { id: "gallery", label: "Gallery" },
  { id: "lint", label: "Lint findings" },
  { id: "themes", label: "Themes" },
  { id: "audit", label: "Audit report" },
]

export default function App() {
  const [reports, setReports] = useState<Record<FixtureId, LintReport> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabId>("gallery")
  const [fixture, setFixture] = useState<FixtureId>("sloppy")
  const [width, setWidth] = useState<ViewportWidth>(1280)
  const [activeGate, setActiveGate] = useState<string | null>(null)

  useEffect(() => {
    loadAllLintReports()
      .then(setReports)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
  }, [])

  const report = reports?.[fixture]
  const widthFindings = useMemo(
    () => (report ? filterFindingsForWidth(report.findings, width) : []),
    [report, width],
  )
  const grouped = useMemo(() => groupFindingsByTier(widthFindings), [widthFindings])

  if (error) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <p role="alert">Failed to load lint data: {error}</p>
      </main>
    )
  }

  if (!reports || !report) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <p>Loading sloplint results…</p>
      </main>
    )
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-4 md:p-6">
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Hallmark Slop-Lint Lab</h1>
          <Badge variant="secondary">static client-only</Badge>
          <Badge variant="outline">upstream 04977e1</Badge>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Real Hallmark sloplint output at build time, fixture gallery, eight viewport widths, theme catalog, and audit-style reporting — no API keys or runtime network calls.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lab sections">
        {tabs.map((item) => (
          <Button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            variant={tab === item.id ? "default" : "outline"}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-muted-foreground" htmlFor="fixture-select">
          Fixture
        </label>
        <select
          id="fixture-select"
          className="rounded-md border border-border bg-background px-2 py-1 text-sm"
          value={fixture}
          onChange={(e) => {
            setFixture(e.target.value as FixtureId)
            setActiveGate(null)
          }}
        >
          <option value="sloppy">Sloppy landing</option>
          <option value="cleaned">Cleaned landing</option>
        </select>
        <Separator className="hidden h-6 w-px sm:block" />
        <label className="text-sm text-muted-foreground" htmlFor="viewport-width">
          Viewport width
        </label>
        <input
          id="viewport-width"
          aria-label="Viewport width"
          type="range"
          min={0}
          max={HALLMARK_VIEWPORT_WIDTHS.length - 1}
          value={HALLMARK_VIEWPORT_WIDTHS.indexOf(width)}
          onChange={(e) => setWidth(HALLMARK_VIEWPORT_WIDTHS[Number(e.target.value)] ?? 1280)}
        />
        <span className="text-sm font-medium tabular-nums">{width}px</span>
        <span className="text-xs text-muted-foreground">
          {report.summary.fails} FAIL · {report.summary.reflex} REFLEX · {report.summary.warns} WARN · render{" "}
          {report.summary.render}
        </span>
      </div>

      {tab === "gallery" ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="grid gap-2">
            <h2 className="text-sm font-semibold">Sloppy fixture</h2>
            <FixturePreview fixture="sloppy" findings={reports.sloppy.findings} activeGate={null} />
          </div>
          <div className="grid gap-2">
            <h2 className="text-sm font-semibold">Cleaned fixture</h2>
            <FixturePreview fixture="cleaned" findings={reports.cleaned.findings} activeGate={null} />
          </div>
        </section>
      ) : null}

      {tab === "lint" ? (
        <section className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          <FixturePreview fixture={fixture} findings={widthFindings} activeGate={activeGate} />
          <LintFindingsPanel grouped={grouped} activeGate={activeGate} onSelectGate={setActiveGate} />
        </section>
      ) : null}

      {tab === "themes" ? <ThemeBrowser /> : null}
      {tab === "audit" ? <AuditReportView findings={widthFindings} /> : null}
    </main>
  )
}