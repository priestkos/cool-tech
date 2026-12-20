import { HighlightedDocument } from "@/components/HighlightedDocument"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { analyzeText, fetchHealth, type AnalyzeResponse, type HealthResponse } from "@/lib/api"
import { FIXTURES, fixtureById, type FixtureId } from "@/lib/fixtures"
import { useCallback, useEffect, useMemo, useState } from "react"

type PreviewWidth = "desktop" | "mobile"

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
  const [preview, setPreview] = useState<PreviewWidth>("desktop")
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [result, setResult] = useState<AnalyzeResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const shellWidth = preview === "desktop" ? "max-w-[1440px]" : "max-w-[390px]"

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
    <div className={`mx-auto grid gap-4 p-3 md:p-6 ${shellWidth}`} data-preview={preview}>
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Anagram Detector Lab</h1>
          <Badge variant="outline">Ettin 400M · {health?.revision ?? "68493e3c"}</Badge>
          <Badge variant={health?.weights_loaded ? "secondary" : "outline"}>
            {health?.weights_loaded ? "model loaded" : "model pending"}
          </Badge>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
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
          <code className="text-xs">cal-data-audit/anagram-detector</code>) and fastText{" "}
          <code className="text-xs">lid.176.bin</code>. Hugging Face does not state a license for those
          weights — use at your own discretion.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={preview === "desktop" ? "default" : "outline"} size="sm" onClick={() => setPreview("desktop")}>
            Desktop
          </Button>
          <Button type="button" variant={preview === "mobile" ? "default" : "outline"} size="sm" onClick={() => setPreview("mobile")}>
            Mobile
          </Button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Document</CardTitle>
            <CardDescription>Markdown or plain text (max 20,000 characters).</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="flex flex-wrap gap-2">
              {FIXTURES.map((f) => (
                <Button
                  key={f.id}
                  type="button"
                  size="sm"
                  variant={fixtureId === f.id ? "default" : "outline"}
                  onClick={() => applyFixture(f.id)}
                >
                  {f.title}
                </Button>
              ))}
            </div>
            <textarea
              className="min-h-56 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
            />
            <Button type="button" onClick={() => void runAnalyze()} disabled={loading || !text.trim()}>
              {loading ? "Analyzing…" : "Analyze"}
            </Button>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verdict</CardTitle>
              <CardDescription>Character-weighted H / AA / AG labels from the pinned checkpoint.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {result ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={verdictVariant(result.verdict)}>{verdictLabel(result.verdict)}</Badge>
                    <span className="text-sm text-muted-foreground">status: {result.status}</span>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                    <div>
                      <dt className="text-muted-foreground">AI share</dt>
                      <dd className="font-medium">{aiSharePercent(result.ai_share)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Words scored</dt>
                      <dd className="font-medium">{result.word_count}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Inference</dt>
                      <dd className="font-medium">{result.timing_ms?.inference ?? "—"} ms</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Round-trip</dt>
                      <dd className="font-medium">{result.timing_ms?.total ?? "—"} ms</dd>
                    </div>
                  </dl>
                  {result.character_counts ? (
                    <p className="text-xs text-muted-foreground">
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

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Highlighted source</CardTitle>
              <CardDescription>
                <span className="mr-2 inline-block rounded bg-emerald-200/80 px-1 dark:bg-emerald-900/50">H</span>
                Human
                <span className="mx-2 inline-block rounded bg-amber-200/80 px-1 dark:bg-amber-900/50">AA</span>
                AI-assisted
                <span className="mx-2 inline-block rounded bg-rose-200/80 px-1 dark:bg-rose-900/50">AG</span>
                AI-generated
              </CardDescription>
            </CardHeader>
            <CardContent>
              <HighlightedDocument text={text} segments={result?.segments ?? []} />
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Segments</CardTitle>
          <CardDescription>Unicode code-point offsets in your original document (from source_ranges).</CardDescription>
        </CardHeader>
        <CardContent className="max-w-full overflow-x-auto">
          <table className="w-full max-w-full text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 pr-2">Label</th>
                <th className="py-2 pr-2">Start</th>
                <th className="py-2 pr-2">End</th>
                <th className="py-2 pr-2">Len</th>
                <th className="py-2">Preview</th>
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
                    <td className="py-2 font-mono text-xs">{row.preview}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <details className="rounded-lg border bg-card p-4 text-sm">
        <summary className="cursor-pointer font-medium">Raw JSON response</summary>
        <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-all font-mono text-xs">
          {result ? JSON.stringify(result, null, 2) : "—"}
        </pre>
      </details>
    </div>
  )
}