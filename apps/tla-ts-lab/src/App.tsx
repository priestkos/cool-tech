import { useCallback, useEffect, useMemo, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { PRESETS, getPreset } from "@/lib/presets"
import { changedKeys } from "@/lib/trace-diff"
import type { VerifyResultBody } from "@/lib/types"
import { verifySource } from "@/lib/verify-api"
import { cn } from "@/lib/utils"

function statusBadge(status: string | undefined) {
  if (!status) return <Badge variant="outline">Idle</Badge>
  if (status === "success") {
    return (
      <Badge className="bg-emerald-600 text-white hover:bg-emerald-600/90">Verified</Badge>
    )
  }
  return <Badge variant="destructive">Failed · {status}</Badge>
}

export default function App() {
  const [presetId, setPresetId] = useState(PRESETS[0]?.id ?? "counter")
  const preset = getPreset(presetId) ?? PRESETS[0]!
  const [useFixed, setUseFixed] = useState(false)
  const [source, setSource] = useState(preset.buggy)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [payload, setPayload] = useState<VerifyResultBody | null>(null)
  const [traceIndex, setTraceIndex] = useState(0)
  const [apiReady, setApiReady] = useState<boolean | null>(null)

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((s: { ready?: boolean }) => setApiReady(Boolean(s.ready)))
      .catch(() => setApiReady(false))
  }, [])

  useEffect(() => {
    const p = getPreset(presetId)
    if (!p) return
    setSource(useFixed ? p.fixed : p.buggy)
    setPayload(null)
    setTraceIndex(0)
    setError(null)
  }, [presetId, useFixed])

  const runVerify = useCallback(async () => {
    setRunning(true)
    setError(null)
    try {
      const data = await verifySource(source, preset.fileName)
      if (!data.ok) {
        setError(data.error)
        setPayload(null)
        return
      }
      setPayload(data)
      setTraceIndex(0)
    } catch {
      setError("Verification request failed")
      setPayload(null)
    } finally {
      setRunning(false)
    }
  }, [preset.fileName, source])

  const trace = payload?.result.violation?.trace ?? []
  const step = trace[traceIndex]
  const prevStep = traceIndex > 0 ? trace[traceIndex - 1] : undefined
  const deltaKeys = step ? changedKeys(prevStep?.state, step.state) : []

  const metrics = payload?.result

  const violationName = payload?.result.violation?.name

  const headline = useMemo(() => {
    if (!metrics) return "Run model check to explore state space"
    if (metrics.status === "success") return "Model checking passed with zero violations"
    return `Invariant violated: ${violationName ?? metrics.status}`
  }, [metrics, violationName])

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/80 bg-card/40">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 py-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              Formal verification
            </p>
            <h1 className="font-sans text-2xl font-semibold tracking-tight">TLA-ts Lab</h1>
            <p className="text-sm text-muted-foreground">
              Real <code className="text-xs">tla@0.0.21</code> transpile + model check on TypeScript
              state machines
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {statusBadge(metrics?.status)}
            {apiReady === false ? (
              <Badge variant="outline">Node 26 API unavailable</Badge>
            ) : null}
            <Button onClick={() => void runVerify()} disabled={running || apiReady === false}>
              {running ? "Running…" : "Run model check"}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-4 px-4 py-4 lg:grid-cols-2">
        <section className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Scenario</CardTitle>
              <CardDescription>{preset.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label>Preset</Label>
                <Select
                  value={presetId}
                  onValueChange={(value) => {
                    if (value) setPresetId(value)
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose preset" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESETS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <div>
                  <p className="text-sm font-medium">Fix &amp; re-verify</p>
                  <p className="text-xs text-muted-foreground">
                    Toggle between buggy and patched implementation
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Buggy</span>
                  <Switch checked={useFixed} onCheckedChange={setUseFixed} />
                  <span className="text-xs text-muted-foreground">Fixed</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="flex min-h-[360px] flex-1 flex-col">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">TypeScript module</CardTitle>
              <CardDescription>
                Invariant under test:{" "}
                <code className="text-xs">{preset.invariantLabel}</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-2">
              <Textarea
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="min-h-[280px] flex-1 font-mono text-xs leading-relaxed"
                spellCheck={false}
              />
              {error ? (
                <Alert variant="destructive">
                  <AlertTitle>Verification error</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}
            </CardContent>
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Model checker</CardTitle>
              <CardDescription>{headline}</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
              <Metric label="Explored" value={metrics?.generatedStates} />
              <Metric label="Distinct" value={metrics?.distinctStates} />
              <Metric label="Depth" value={metrics?.depth} />
              <Metric label="Elapsed" value={metrics ? `${metrics.elapsedMs} ms` : undefined} />
            </CardContent>
          </Card>

          <Card className="min-h-[240px]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Generated TLA+</CardTitle>
              <CardDescription>
                <code className="text-xs">ProgramCode</code> module + TLC config from{" "}
                <code className="text-xs">tla@0.0.21</code>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="max-h-[280px] overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
                {payload?.tlaSpec ?? "Run a check to materialize the TLA+ spec."}
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Counterexample trace</CardTitle>
              <CardDescription>
                {trace.length > 0
                  ? `${trace.length} states · scrub or step to inspect variable deltas`
                  : metrics?.status === "success"
                    ? "No counterexample — invariant holds"
                    : "Violations will appear here with a trace"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {trace.length > 1 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Step {traceIndex + 1} / {trace.length}
                    </span>
                    <span>{step?.action ?? step?.label ?? "initial"}</span>
                  </div>
                  <Slider
                    value={[traceIndex]}
                    min={0}
                    max={trace.length - 1}
                    step={1}
                    onValueChange={(v) => {
                      const next = Array.isArray(v) ? v[0] : v
                      if (typeof next === "number") setTraceIndex(next)
                    }}
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={traceIndex === 0}
                      onClick={() => setTraceIndex((i) => Math.max(0, i - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={traceIndex >= trace.length - 1}
                      onClick={() => setTraceIndex((i) => Math.min(trace.length - 1, i + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}

              {step ? (
                <div className="space-y-2 rounded-lg border p-3">
                  {deltaKeys.length > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Changed:{" "}
                      {deltaKeys.map((k) => (
                        <Badge key={k} variant="secondary" className="mr-1 font-mono text-[10px]">
                          {k}
                        </Badge>
                      ))}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">Initial state</p>
                  )}
                  <dl className="grid gap-1 font-mono text-xs">
                    {Object.entries(step.state).map(([key, value]) => (
                      <div key={key} className="grid grid-cols-[auto_1fr] gap-2">
                        <dt
                          className={cn(
                            "text-muted-foreground",
                            deltaKeys.includes(key) && "font-semibold text-amber-700",
                          )}
                        >
                          {key}
                        </dt>
                        <dd className={cn(deltaKeys.includes(key) && "text-amber-900")}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {traceIndex === trace.length - 1 && violationName ? (
                    <p className="text-xs font-medium text-destructive">
                      Invariant <code>{violationName}</code> fails in this state.
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No trace steps yet.</p>
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string | number | undefined }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value ?? "—"}</p>
    </div>
  )
}