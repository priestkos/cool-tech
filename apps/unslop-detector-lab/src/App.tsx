import { useCallback, useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { detectCode, fetchRules, type DetectResponse, type RuleRow } from "@/lib/api"
import { copyText, downloadText } from "@/lib/format"
import { FIXTURES, fixtureById, type FixtureId } from "@/lib/fixtures"
import type { PlatformKind } from "../server/types.ts"

type PanelTab = "findings" | "score" | "rules" | "export"
type PreviewWidth = "desktop" | "mobile"

const PLATFORMS: PlatformKind[] = ["web", "mobile", "universal"]

function severityVariant(sev: string): "destructive" | "secondary" | "outline" {
  if (sev === "critical") return "destructive"
  if (sev === "noticeable") return "secondary"
  return "outline"
}

export default function App() {
  const [fixtureId, setFixtureId] = useState<FixtureId>("sloppy-web")
  const [code, setCode] = useState(() => fixtureById("sloppy-web").code)
  const [filename, setFilename] = useState(() => fixtureById("sloppy-web").filename)
  const [platform, setPlatform] = useState<PlatformKind>("web")
  const [compareId, setCompareId] = useState<FixtureId>("clean-web")
  const [compareResult, setCompareResult] = useState<DetectResponse | null>(null)
  const [tab, setTab] = useState<PanelTab>("findings")
  const [preview, setPreview] = useState<PreviewWidth>("desktop")
  const [rulesQuery, setRulesQuery] = useState("")
  const [rules, setRules] = useState<RuleRow[]>([])
  const [result, setResult] = useState<DetectResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const shellWidth = preview === "desktop" ? "max-w-[1440px]" : "max-w-[390px]"

  const runScan = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await detectCode({ code, filename, platform })
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [code, filename, platform])

  useEffect(() => {
    const t = setTimeout(() => {
      void runScan()
    }, 350)
    return () => clearTimeout(t)
  }, [runScan])

  useEffect(() => {
    fetchRules(rulesQuery, platform)
      .then((r) => setRules(r.rules))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
  }, [rulesQuery, platform])

  const applyFixture = (id: FixtureId) => {
    const f = fixtureById(id)
    setFixtureId(id)
    setCode(f.code)
    setFilename(f.filename)
    setPlatform(f.platform)
  }

  const loadCompare = async () => {
    const f = fixtureById(compareId)
    try {
      const data = await detectCode({ code: f.code, filename: f.filename, platform: f.platform })
      setCompareResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const sortedFindings = useMemo(
    () =>
      [...(result?.findings ?? [])].sort(
        (a, b) =>
          (a.severity === "critical" ? 0 : a.severity === "noticeable" ? 1 : 2) -
          (b.severity === "critical" ? 0 : b.severity === "noticeable" ? 1 : 2),
      ),
    [result],
  )

  return (
    <div className={`mx-auto grid gap-4 p-3 md:p-6 ${shellWidth}`} data-preview={preview}>
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
            unslop-anything Detector Lab
          </h1>
          <Badge variant="outline">unslop-anything@3.5.0</Badge>
          <Badge variant="secondary">local Bun API</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Real upstream detector rules over pasted code — platform context, live score, rules explorer, JSON/SARIF export. No API keys or third-party network calls.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium">Platform</span>
          {PLATFORMS.map((p) => (
            <Button
              key={p}
              size="sm"
              variant={platform === p ? "default" : "outline"}
              onClick={() => setPlatform(p)}
              aria-pressed={platform === p}
            >
              {p}
            </Button>
          ))}
          <span className="ml-2 text-xs font-medium">Preview width</span>
          <Button
            size="sm"
            variant={preview === "desktop" ? "default" : "outline"}
            onClick={() => setPreview("desktop")}
          >
            1440×900
          </Button>
          <Button
            size="sm"
            variant={preview === "mobile" ? "default" : "outline"}
            onClick={() => setPreview("mobile")}
          >
            390×844
          </Button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Source</CardTitle>
            <CardDescription>Paste code or pick a fixture; scans debounce as you type.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <label className="grid gap-1 text-xs">
              Fixture
              <select
                className="rounded-md border bg-background px-2 py-1.5 text-sm"
                value={fixtureId}
                onChange={(e) => applyFixture(e.target.value as FixtureId)}
              >
                {FIXTURES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              Filename
              <input
                className="rounded-md border bg-background px-2 py-1.5 font-mono text-sm"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                spellCheck={false}
              />
            </label>
            <textarea
              aria-label="Code input"
              className="min-h-64 w-full resize-y rounded-md border bg-background p-3 font-mono text-xs leading-relaxed"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void runScan()} disabled={loading}>
                {loading ? "Scanning…" : "Scan now"}
              </Button>
              <Button type="button" variant="outline" onClick={() => applyFixture("clean-web")}>
                Load clean preset
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Detector output</CardTitle>
                <CardDescription>
                  {result
                    ? `${result.findings.length} findings · score ${result.score.score}/${result.score.maxScore}`
                    : "Waiting for first scan…"}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1" role="tablist" aria-label="Output panels">
                {(
                  [
                    ["findings", "Findings"],
                    ["score", "Score"],
                    ["rules", "Rules"],
                    ["export", "Export"],
                  ] as const
                ).map(([id, label]) => (
                  <Button
                    key={id}
                    size="sm"
                    variant={tab === id ? "default" : "ghost"}
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3">
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            {tab === "findings" ? (
              <ul className="grid max-h-[28rem] gap-2 overflow-auto pr-1">
                {sortedFindings.map((f) => (
                  <li key={`${f.rule}-${f.line}`} className="rounded-md border p-2 text-xs">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <Badge variant={severityVariant(f.severity)}>{f.severity}</Badge>
                      <code className="text-[0.65rem]">{f.rule}</code>
                      <span className="text-muted-foreground">
                        {f.file}:{f.line}
                      </span>
                    </div>
                    <p className="font-medium">{f.message}</p>
                    <p className="mt-1 text-muted-foreground">{f.fix}</p>
                    <pre className="mt-2 overflow-x-auto rounded bg-muted/60 p-2 font-mono text-[0.65rem] whitespace-pre-wrap">
                      {f.snippet}
                    </pre>
                  </li>
                ))}
                {!sortedFindings.length && !loading ? (
                  <li className="text-sm text-muted-foreground">No findings — suspicious, but fine.</li>
                ) : null}
              </ul>
            ) : null}

            {tab === "score" && result ? (
              <div className="grid gap-3 text-sm">
                <div className="rounded-lg border bg-muted/30 p-4">
                  <p className="text-3xl font-semibold tabular-nums">
                    {result.score.score}
                    <span className="text-base font-normal text-muted-foreground">
                      /{result.score.maxScore}
                    </span>
                  </p>
                  <p className="mt-1 text-muted-foreground">{result.score.band}</p>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded border p-2">
                    <dt className="text-muted-foreground">Critical</dt>
                    <dd className="text-lg font-semibold">{result.score.counts.critical}</dd>
                  </div>
                  <div className="rounded border p-2">
                    <dt className="text-muted-foreground">Noticeable</dt>
                    <dd className="text-lg font-semibold">{result.score.counts.noticeable}</dd>
                  </div>
                  <div className="rounded border p-2">
                    <dt className="text-muted-foreground">Minor</dt>
                    <dd className="text-lg font-semibold">{result.score.counts.minor}</dd>
                  </div>
                </dl>
                <div className="rounded-md border p-3">
                  <p className="mb-2 text-xs font-medium">Compare with another fixture</p>
                  <ComparePanel
                    compareId={compareId}
                    setCompareId={setCompareId}
                    onRun={() => void loadCompare()}
                    result={result}
                    compareResult={compareResult}
                  />
                </div>
              </div>
            ) : null}

            {tab === "rules" ? (
              <div className="grid gap-2">
                <input
                  aria-label="Search rules"
                  className="rounded-md border px-2 py-1.5 text-sm"
                  placeholder="Search rule id, family, message…"
                  value={rulesQuery}
                  onChange={(e) => setRulesQuery(e.target.value)}
                />
                <ul className="max-h-[28rem] overflow-auto text-xs">
                  {rules.map((r) => (
                    <li key={r.id} className="border-b py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <code>{r.id}</code>
                        <Badge variant={severityVariant(r.severity)}>{r.severity}</Badge>
                        <span className="text-muted-foreground">{r.family}</span>
                      </div>
                      <p className="mt-1">{r.message}</p>
                      <p className="text-muted-foreground">{r.fix}</p>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">{rules.length} rules shown</p>
              </div>
            ) : null}

            {tab === "export" && result ? (
              <div className="grid gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void copyText(JSON.stringify(result.json, null, 2)).catch(() =>
                      setError("Clipboard copy failed"),
                    )
                  }
                >
                  Copy JSON
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => downloadText("unslop-scan.json", JSON.stringify(result.json, null, 2))}
                >
                  Download JSON
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void copyText(JSON.stringify(result.sarif, null, 2)).catch(() =>
                      setError("Clipboard copy failed"),
                    )
                  }
                >
                  Copy SARIF
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    downloadText("unslop-scan.sarif.json", JSON.stringify(result.sarif, null, 2))
                  }
                >
                  Download SARIF
                </Button>
                <pre className="max-h-48 overflow-auto rounded border bg-muted/40 p-2 text-[0.65rem]">
                  {JSON.stringify(result.json, null, 2).slice(0, 1200)}
                  {(JSON.stringify(result.json).length ?? 0) > 1200 ? "…" : ""}
                </pre>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function ComparePanel({
  compareId,
  setCompareId,
  onRun,
  result,
  compareResult,
}: {
  compareId: FixtureId
  setCompareId: (id: FixtureId) => void
  onRun: () => void
  result: DetectResponse
  compareResult: DetectResponse | null
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <select
          className="rounded-md border bg-background px-2 py-1 text-xs"
          value={compareId}
          onChange={(e) => setCompareId(e.target.value as FixtureId)}
        >
          {FIXTURES.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
        <Button type="button" size="sm" variant="outline" onClick={onRun}>
          Compare
        </Button>
      </div>
      {compareResult ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Current {result.score.score}/{result.score.maxScore} ({result.findings.length} findings) vs{" "}
          {compareResult.score.score}/{compareResult.score.maxScore} ({compareResult.findings.length}{" "}
          findings) — Δ score{" "}
          {compareResult.score.score - result.score.score >= 0 ? "+" : ""}
          {compareResult.score.score - result.score.score}
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Pick a fixture and compare scores.</p>
      )}
    </>
  )
}