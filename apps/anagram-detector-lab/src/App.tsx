import { HighlightedDocument } from "@/components/HighlightedDocument"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { analyzeText, fetchHealth, type AnalyzeResponse, type HealthResponse } from "@/lib/api"
import { FIXTURES, fixtureById, type FixtureId } from "@/lib/fixtures"
import { useCallback, useEffect, useMemo, useState } from "react"

function verdictVariant(verdict: string): "default" | "secondary" | "destructive" | "outline" {
  if (verdict === "Human") return "secondary"
  if (verdict === "AI") return "destructive"
  if (verdict === "Mixed") return "default"
  return "outline"
}

function verdictLabel(verdict: string): string {
  if (verdict === "not_applicable") return "Not applicable"
  return verdict
}

function aiSharePercent(share: number | null | undefined): string {
  if (share == null || Number.isNaN(share)) return "—"
  return `${(share * 100).toFixed(1)}%`
}

export default function App() {
  const [fixtureId, setFixtureId] = useState<FixtureId>("human-prose")
  const [text, setText] = useState(() => fixtureById("human-prose").text)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [result, setResult] = useState<AnalyzeResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
  }, [])

  const runAnalyze = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await analyzeText(text)
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setResult(null)
    } finally {
      setLoading(false)
    }
  }, [text])

  const applyFixture = (id: FixtureId) => {
    const f = fixtureById(id)
    setFixtureId(id)
    setText(f.text)
  }

  const sortedSegments = useMemo(
    () => [...(result?.segments ?? [])].sort((a, b) => a.start - b.start),
    [result],
  )

  return (
    <div className="mx-auto box-border grid w-full min-w-0 max-w-[1440px] gap-4 p-3 md:p-6">
      <header className="grid min-w-0 max-w-full gap-2">
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <h1 className="min-w-0 text-xl font-semibold tracking-tight md:text-2xl">Anagram Detector Lab</h1>
          <Badge className="max-w-full shrink whitespace-normal" variant="outline">
            Ettin 400M · {health?.revision ?? "68493e3c"}
          </Badge>
          <Badge
            className="max-w-full shrink whitespace-normal"
            variant={health?.weights_loaded ? "secondary" : "outline"}
          >
            {health?.weights_loaded ? "model loaded" : "model pending"}
          </Badge>
        </div>
        <p className="min-w-0 max-w-full text-sm break-words text-muted-foreground [overflow-wrap:anywhere]">
          Real{" "}
          <a
            className="underline underline-offset-2"
            href="https://github.com/cal-data-audit/anagram"
            rel="noopener noreferrer"
            target="_blank"
          >
            cal-data-audit/anagram
          </a>{" "}
          inference on CPU. First run downloads ~1.58&nbsp;GB Hugging Face weights (
          <code className="text-xs break-all">cal-data-audit/anagram-detector</code>) and fastText{" "}
          <code className="text-xs break-all">lid.176.bin</code>. Hugging Face does not state a license for those
          weights — use at your own discretion.
        </p>
      </header>

      <div className="grid min-w-0 max-w-full gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="min-w-0 max-w-full">
          <CardHeader className="min-w-0">
            <CardTitle className="text-base">Document</CardTitle>
            <CardDescription>Markdown or plain text (max 20,000 characters).</CardDescription>
          </CardHeader>
          <CardContent className="grid min-w-0 gap-3">
            <div className="flex min-w-0 max-w-full flex-wrap gap-2">
              {FIXTURES.map((f) => (
                <Button
                  key={f.id}
                  type="button"
                  size="sm"
                  className="h-auto max-w-full shrink whitespace-normal text-left"
                  variant={fixtureId === f.id ? "default" : "outline"}
                  onClick={() => applyFixture(f.id)}
                >
                  {f.title}
                </Button>
              ))}
            </div>
            <textarea
              className="box-border min-h-56 min-w-0 max-w-full resize-y rounded-md border border-input bg-background px-3 py-2 font-mono text-sm whitespace-pre-wrap break-words shadow-xs outline-none [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-ring"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
            />
            <Button
              type="button"
              className="w-full max-w-full sm:w-auto"
              onClick={() => void runAnalyze()}
              disabled={loading || !text.trim()}
            >
              {loading ? "Analyzing…" : "Analyze"}
            </Button>
            {error ? <p className="text-sm break-words text-destructive">{error}</p> : null}
          </CardContent>
        </Card>

        <div className="grid min-w-0 max-w-full gap-4">
          <Card className="min-w-0 max-w-full">
            <CardHeader>
              <CardTitle className="text-base">Verdict</CardTitle>
              <CardDescription>Character-weighted H / AA / AG labels from the pinned checkpoint.</CardDescription>
            </CardHeader>
            <CardContent className="grid min-w-0 gap-3">
              {result ? (
                <>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Badge variant={verdictVariant(result.verdict)}>{verdictLabel(result.verdict)}</Badge>
                    <span className="text-sm break-words text-muted-foreground">status: {result.status}</span>
                  </div>
                  <dl className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2 text-sm">
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">AI share</dt>
                      <dd className="font-medium">{aiSharePercent(result.ai_share)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Words scored</dt>
                      <dd className="font-medium">{result.word_count}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Inference</dt>
                      <dd className="font-medium break-words">{result.timing_ms?.inference ?? "—"} ms</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Round-trip</dt>
                      <dd className="font-medium break-words">{result.timing_ms?.total ?? "—"} ms</dd>
                    </div>
                  </dl>
                  {result.character_counts ? (
                    <p className="text-xs break-words text-muted-foreground [overflow-wrap:anywhere]">
                      H {result.character_counts.H ?? 0} · AA {result.character_counts.AA ?? 0} · AG{" "}
                      {result.character_counts.AG ?? 0} labeled characters (in assessed prose)
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Run Analyze to call POST /api/analyze.</p>
              )}
            </CardContent>
          </Card>

          <Card className="min-w-0 max-w-full">
            <CardHeader>
              <CardTitle className="text-base">Highlighted source</CardTitle>
              <CardDescription className="flex min-w-0 flex-wrap gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <span className="rounded bg-emerald-200/80 px-1 dark:bg-emerald-900/50">H</span> Human
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="rounded bg-amber-200/80 px-1 dark:bg-amber-900/50">AA</span> AI-assisted
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="rounded bg-rose-200/80 px-1 dark:bg-rose-900/50">AG</span> AI-generated
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="min-w-0 max-w-full">
              <HighlightedDocument text={text} segments={result?.segments ?? []} />
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="min-w-0 max-w-full">
        <CardHeader>
          <CardTitle className="text-base">Segments</CardTitle>
          <CardDescription>Unicode code-point offsets in your original document (from source_ranges).</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0 max-w-full overflow-x-auto">
          <table className="w-max min-w-full text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 pr-2">Label</th>
                <th className="py-2 pr-2">Start</th>
                <th className="py-2 pr-2">End</th>
                <th className="py-2 pr-2">Len</th>
                <th className="max-w-[12rem] py-2 sm:max-w-xs">Preview</th>
              </tr>
            </thead>
            <tbody>
              {sortedSegments.length === 0 ? (
                <tr>
                  <td className="py-3 text-muted-foreground" colSpan={5}>
                    No mapped segments yet.
                  </td>
                </tr>
              ) : (
                sortedSegments.map((row) => (
                  <tr key={`${row.start}-${row.end}-${row.label}`} className="border-b border-border/60 align-top">
                    <td className="py-2 pr-2 font-mono">{row.label}</td>
                    <td className="py-2 pr-2 font-mono">{row.start}</td>
                    <td className="py-2 pr-2 font-mono">{row.end}</td>
                    <td className="py-2 pr-2 font-mono">{row.length}</td>
                    <td className="max-w-[12rem] py-2 font-mono text-xs break-all sm:max-w-xs">{row.preview}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <details className="min-w-0 max-w-full rounded-lg border bg-card p-4 text-sm">
        <summary className="cursor-pointer font-medium">Raw JSON response</summary>
        <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-all font-mono text-xs">
          {result ? JSON.stringify(result, null, 2) : "—"}
        </pre>
      </details>
    </div>
  )
}