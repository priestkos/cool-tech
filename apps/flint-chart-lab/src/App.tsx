import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { ChartPanel } from "@/components/chart-panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { listAgentChips, runAgentPrompt, type AgentEditResult } from "@/lib/agent-mock"
import { compileInput, TARGET_LABELS, type TargetKey } from "@/lib/compile"
import { downloadText, exportChartPng } from "@/lib/export"
import { prettyJson, stableStringify } from "@/lib/format-json"
import { parseSpecText } from "@/lib/parse-spec"
import { DEFAULT_SAMPLE_ID, SAMPLE_SCENARIOS, sampleById } from "@/lib/samples"
import { diffSpecText } from "@/lib/spec-diff"

function useDebouncedString(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export default function App() {
  const initialSample = sampleById(DEFAULT_SAMPLE_ID) ?? SAMPLE_SCENARIOS[0]!
  const [specText, setSpecText] = useState(() => prettyJson(initialSample.input))
  const [baselineText, setBaselineText] = useState(() => prettyJson(initialSample.input))
  const [sampleId, setSampleId] = useState(initialSample.id)
  const [dark, setDark] = useState(false)
  const [agentPrompt, setAgentPrompt] = useState("")
  const [agentMessage, setAgentMessage] = useState<string | null>(null)
  const [inspectorTarget, setInspectorTarget] = useState<TargetKey>("vegalite")
  const chartRoots = useRef<Partial<Record<TargetKey, HTMLDivElement | null>>>({})

  const debouncedSpec = useDebouncedString(specText, 220)
  const parsed = useMemo(() => parseSpecText(debouncedSpec), [debouncedSpec])
  const bundle = useMemo(
    () => (parsed.ok ? compileInput(parsed.input) : null),
    [parsed],
  )

  const diffLines = useMemo(
    () => diffSpecText(baselineText, parsed.ok ? stableStringify(parsed.input) : debouncedSpec),
    [baselineText, parsed, debouncedSpec],
  )

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  const loadSample = useCallback((id: string) => {
    const sample = sampleById(id)
    if (!sample) return
    const text = prettyJson(sample.input)
    setSampleId(id)
    setSpecText(text)
    setBaselineText(text)
    setAgentMessage(null)
  }, [])

  const onAgentSubmit = useCallback(() => {
    if (!parsed.ok) {
      setAgentMessage("Fix spec JSON before asking the offline agent.")
      return
    }
    const result = runAgentPrompt(agentPrompt, parsed.input)
    if ("nextInput" in result) {
      const edit = result as AgentEditResult
      setSpecText(prettyJson(edit.nextInput))
      setAgentMessage(edit.summary)
    } else {
      setAgentMessage(`${result.summary}: ${result.note}`)
    }
    setAgentPrompt("")
  }, [agentPrompt, parsed])

  const exportFlintJson = useCallback(() => {
    downloadText("flint-spec.json", specText)
  }, [specText])

  const exportTargetJson = useCallback(() => {
    if (!bundle) return
    const spec = bundle.targets[inspectorTarget].spec
    if (!spec) return
    downloadText(`${inspectorTarget}-output.json`, prettyJson(spec))
  }, [bundle, inspectorTarget])

  const exportPng = useCallback(async () => {
    const root = chartRoots.current[inspectorTarget]
    if (!root) return
    const ok = await exportChartPng(root, `${inspectorTarget}-chart.png`)
    if (!ok) {
      setAgentMessage("PNG export needs a rendered canvas or SVG in the selected chart panel.")
    }
  }, [inspectorTarget])

  const chips = listAgentChips()

  return (
    <div className="bg-background text-foreground flex min-h-svh flex-col">
      <header className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight">Flint Chart Semantic Lab</h1>
          <p className="text-muted-foreground text-xs">
            Edit a Flint <code className="text-foreground">ChartAssemblyInput</code> and compile the same
            semantics to Vega-Lite, ECharts, and Chart.js offline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">flint-chart@1.2.2</Badge>
          <Button type="button" variant="outline" size="sm" onClick={() => setDark((d) => !d)}>
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            {dark ? "Light" : "Dark"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button size="sm" variant="default">Export</Button>} />
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={exportFlintJson}>Flint spec JSON</DropdownMenuItem>
              <DropdownMenuItem onClick={exportTargetJson}>
                {TARGET_LABELS[inspectorTarget]} JSON
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void exportPng()}>
                {TARGET_LABELS[inspectorTarget]} PNG
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="grid flex-1 gap-4 p-4 lg:grid-cols-[minmax(280px,360px)_1fr]">
        <section className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Semantic spec</CardTitle>
              <CardDescription className="text-xs">
                JSON is parsed and validated with{" "}
                <code className="text-foreground">flint-chart/validate</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sample">Sample dataset</Label>
                <Select value={sampleId} onValueChange={(v) => loadSample(String(v))}>
                  <SelectTrigger id="sample" className="w-full">
                    <SelectValue placeholder="Pick a sample" />
                  </SelectTrigger>
                  <SelectContent>
                    {SAMPLE_SCENARIOS.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                data-testid="spec-editor"
                className="font-mono text-xs leading-relaxed"
                rows={16}
                value={specText}
                onChange={(e) => setSpecText(e.target.value)}
                spellCheck={false}
              />
              {parsed.ok ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">Spec validates for Flint input shape.</p>
              ) : (
                <p className="text-destructive text-xs leading-relaxed">{parsed.message}</p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBaselineText(parsed.ok ? stableStringify(parsed.input) : specText)}
              >
                Set diff baseline to current spec
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Ask the agent (offline)</CardTitle>
              <CardDescription className="text-xs">
                Scripted edits only — no network, no API keys.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                {chips.map((chip) => (
                  <Button
                    key={chip}
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setAgentPrompt(chip)}
                  >
                    {chip}
                  </Button>
                ))}
              </div>
              <Textarea
                data-testid="agent-prompt"
                rows={2}
                placeholder="e.g. Apply the Economist theme"
                value={agentPrompt}
                onChange={(e) => setAgentPrompt(e.target.value)}
              />
              <Button type="button" size="sm" data-testid="agent-run" onClick={onAgentSubmit}>
                Apply prompt
              </Button>
              {agentMessage ? (
                <p className="text-muted-foreground text-xs" data-testid="agent-message">
                  {agentMessage}
                </p>
              ) : null}
            </CardContent>
          </Card>
        </section>

        <section className="flex min-h-0 flex-col gap-4">
          <div className="grid gap-3 xl:grid-cols-3">
            {(["vegalite", "echarts", "chartjs"] as const).map((target) => {
              const row = bundle?.targets[target]
              const valid = Boolean(parsed.ok && row?.valid)
              return (
                <ChartPanel
                  key={target}
                  target={target}
                  input={parsed.ok ? parsed.input : initialSample.input}
                  valid={valid}
                  errors={row?.errors ?? (parsed.ok ? [] : [parsed.message])}
                  exportRef={(el) => {
                    chartRoots.current[target] = el
                  }}
                />
              )
            })}
          </div>

          <Tabs defaultValue="inspector">
            <TabsList>
              <TabsTrigger value="inspector">Compiled output</TabsTrigger>
              <TabsTrigger value="diff">Spec diff</TabsTrigger>
            </TabsList>
            <TabsContent value="inspector">
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                  <div>
                    <CardTitle className="text-sm">Target JSON</CardTitle>
                    <CardDescription className="text-xs">
                      Generated by <code className="text-foreground">assemble*</code> in flint-chart.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(["vegalite", "echarts", "chartjs"] as const).map((t) => (
                      <Button
                        key={t}
                        type="button"
                        size="sm"
                        variant={inspectorTarget === t ? "default" : "outline"}
                        onClick={() => setInspectorTarget(t)}
                      >
                        {TARGET_LABELS[t]}
                      </Button>
                    ))}
                  </div>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="border-border h-56 rounded-md border">
                    <pre
                      className="p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap"
                      data-testid="inspector-json"
                    >
                      {bundle?.targets[inspectorTarget].spec
                        ? prettyJson(bundle.targets[inspectorTarget].spec)
                        : "—"}
                    </pre>
                  </ScrollArea>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="diff">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Diff vs baseline</CardTitle>
                  <CardDescription className="text-xs">
                    Baseline updates when you load a sample or click &quot;Set diff baseline&quot;.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="border-border h-56 rounded-md border">
                    <pre
                      className="p-3 font-mono text-[11px] leading-relaxed"
                      data-testid="spec-diff"
                    >
                      {diffLines.map((line, index) => (
                        <div
                          key={`${index}-${line.kind}`}
                          className={
                            line.kind === "added"
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : line.kind === "removed"
                                ? "bg-red-500/10 text-red-700 dark:text-red-300"
                                : "text-muted-foreground"
                          }
                        >
                          {line.kind === "added" ? "+ " : line.kind === "removed" ? "- " : "  "}
                          {line.text}
                        </div>
                      ))}
                    </pre>
                  </ScrollArea>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </section>
      </main>

      <footer className="text-muted-foreground border-border border-t px-4 py-2 text-[11px]">
        Upstream:{" "}
        <a
          className="text-foreground underline"
          href="https://github.com/microsoft/flint-chart"
          rel="noopener noreferrer"
          target="_blank"
        >
          microsoft/flint-chart
        </a>{" "}
        (MIT). Source post:{" "}
        <a
          className="text-foreground underline"
          href="https://x.com/tranngocthuycom/status/2136998094478701005"
          rel="noopener noreferrer"
          target="_blank"
        >
          @tranngocthuycom
        </a>
        .
      </footer>
    </div>
  )
}