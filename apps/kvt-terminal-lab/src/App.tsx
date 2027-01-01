import { useCallback, useMemo, useRef, useState } from "react"
import { TerminalCanvas } from "@/components/TerminalCanvas"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BENCH_PAYLOAD, RECORDINGS } from "@/data/recordings"
import { runThroughputBench, type BenchResult } from "@/lib/benchmark"
import { bufferSnapshotText } from "@/lib/buffer-render"
import { listEscapeSequences, unescapeTerminalInput } from "@/lib/escape-input"
import { useKvtTerminal } from "@/hooks/useKvtTerminal"

const KVT_PIN = "@kovalang/kvt-headless@6.0.1"

function BenchTable({ kvt, xterm }: { kvt: BenchResult; xterm: BenchResult }) {
  const kvtWins = kvt.totalMs <= xterm.totalMs
  const faster = kvtWins ? kvt : xterm
  const slower = kvtWins ? xterm : kvt
  const ratio = slower.totalMs / Math.max(faster.totalMs, 0.001)
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">kvt {kvt.mbPerSec.toFixed(1)} MiB/s</Badge>
        <Badge variant="outline">xterm {xterm.mbPerSec.toFixed(1)} MiB/s</Badge>
        <Badge>
          {ratio.toFixed(1)}× faster ({faster.engine})
        </Badge>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-muted-foreground border-b text-left">
            <th className="py-2">Engine</th>
            <th>Total ms</th>
            <th>Per iter</th>
            <th>MiB/s</th>
          </tr>
        </thead>
        <tbody>
          {[kvt, xterm].map((row) => (
            <tr key={row.engine} className="border-b border-zinc-800/80">
              <td className="py-2 font-mono">{row.engine}</td>
              <td>{row.totalMs.toFixed(1)}</td>
              <td>{row.perIterationMs.toFixed(2)}</td>
              <td>{row.mbPerSec.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function App() {
  const { terminal, revision, write, reset, ready } = useKvtTerminal(100, 22)
  const [recordingId, setRecordingId] = useState(RECORDINGS[0]?.id ?? "build-progress")
  const [playing, setPlaying] = useState(false)
  const [playSpeed, setPlaySpeed] = useState(4)
  const [activeTab, setActiveTab] = useState("playback")
  const playGenerationRef = useRef(0)

  const [inspectorInput, setInspectorInput] = useState(String.raw`\x1b[2J\x1b[H\x1b[31mhello \x1b[1;32mworld\x1b[0m`)
  const [bench, setBench] = useState<{ kvt: BenchResult; xterm: BenchResult } | null>(null)
  const [benchBusy, setBenchBusy] = useState(false)

  const recording = useMemo(
    () => RECORDINGS.find((r) => r.id === recordingId) ?? RECORDINGS[0],
    [recordingId],
  )

  const parsedRaw = useMemo(() => unescapeTerminalInput(inspectorInput), [inspectorInput])
  const parsedSequences = useMemo(() => listEscapeSequences(parsedRaw), [parsedRaw])

  const stopPlayback = useCallback(() => {
    playGenerationRef.current += 1
    setPlaying(false)
  }, [])

  const clearTerminal = useCallback(() => {
    stopPlayback()
    reset()
  }, [reset, stopPlayback])

  const applyInspector = useCallback(async () => {
    stopPlayback()
    reset()
    await write(parsedRaw)
  }, [parsedRaw, reset, stopPlayback, write])

  const runPlayback = useCallback(async () => {
    if (!recording) return
    const generation = playGenerationRef.current + 1
    playGenerationRef.current = generation
    setPlaying(true)
    reset()
    const chunk = 48
    const data = recording.data
    for (let i = 0; i < data.length; i += chunk) {
      if (playGenerationRef.current !== generation) break
      await write(data.slice(i, i + chunk))
      if (playGenerationRef.current !== generation) break
      await new Promise((r) => setTimeout(r, Math.max(1, 32 - playSpeed * 6)))
    }
    if (playGenerationRef.current === generation) setPlaying(false)
  }, [recording, reset, write, playSpeed])

  const runBench = async () => {
    setBenchBusy(true)
    try {
      const result = await runThroughputBench(BENCH_PAYLOAD, 12)
      setBench(result)
    } finally {
      setBenchBusy(false)
    }
  }

  const cursor = terminal?.buffer.active
  const cursorLabel =
    cursor != null ? `row ${cursor.cursorY + 1}, col ${cursor.cursorX + 1}` : "—"

  return (
    <div className="mx-auto min-h-screen max-w-6xl space-y-6 p-4 md:p-8">
      <header className="space-y-2">
        <p className="text-muted-foreground text-sm">
          <a
            className="text-sky-400 underline-offset-2 hover:underline"
            href="https://github.com/kovalang-org/kvt"
            rel="noopener noreferrer"
          >
            kvt
          </a>{" "}
          WASM terminal core · pinned {KVT_PIN}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">kvt Terminal Lab</h1>
        <p className="text-muted-foreground max-w-3xl text-sm">
          Playback bundled ANSI recordings through the real emulator, compare throughput against{" "}
          <code className="text-xs">@xterm/headless</code>, and inspect pasted escape sequences. Runs
          fully offline.
        </p>
      </header>

      <Tabs
        value={activeTab}
        onValueChange={(tab) => {
          if (tab) {
            if (tab !== "playback") stopPlayback()
            setActiveTab(tab)
          }
        }}
      >
        <TabsList>
          <TabsTrigger value="playback">Playback</TabsTrigger>
          <TabsTrigger value="benchmark">Benchmark</TabsTrigger>
          <TabsTrigger value="inspector">Inspector</TabsTrigger>
        </TabsList>

        <TabsContent value="playback" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>ANSI recording</CardTitle>
              <CardDescription>{recording?.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[200px] space-y-2">
                  <Label htmlFor="recording">Recording</Label>
                  <Select
                    value={recordingId}
                    onValueChange={(v) => {
                      if (v) setRecordingId(v)
                    }}
                  >
                    <SelectTrigger id="recording">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RECORDINGS.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Speed</Label>
                  <Slider
                    aria-label="Playback speed"
                    min={1}
                    max={10}
                    value={[playSpeed]}
                    onValueChange={(v) => {
                      const n = Array.isArray(v) ? v[0] : v
                      setPlaySpeed(typeof n === "number" ? n : 4)
                    }}
                    className="w-40"
                  />
                </div>
                <Button type="button" onClick={() => void runPlayback()} disabled={playing || !ready}>
                  {playing ? "Playing…" : "Play"}
                </Button>
                <Button type="button" variant="secondary" onClick={stopPlayback}>
                  Stop
                </Button>
                <Button type="button" variant="secondary" onClick={clearTerminal}>
                  Clear
                </Button>
              </div>
              <TerminalCanvas terminal={terminal} revision={revision} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="benchmark" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Throughput (same payload)</CardTitle>
              <CardDescription>
                In-browser timed writes of the bundled build-progress recording (×8) into fresh
                kvt vs @xterm/headless terminals (120×40).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button type="button" onClick={() => void runBench()} disabled={benchBusy}>
                {benchBusy ? "Running…" : "Run benchmark"}
              </Button>
              {bench && <BenchTable kvt={bench.kvt} xterm={bench.xterm} />}
              <TerminalCanvas terminal={terminal} revision={revision} className="opacity-80" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inspector" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Escape input</CardTitle>
                <CardDescription>
                  Paste C-style escapes (`\x1b`, `\e`, `\n`). Rendered as plain text only.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label htmlFor="inspector">Sequence text</Label>
                <textarea
                  id="inspector"
                  className="border-input bg-background ring-offset-background focus-visible:ring-ring min-h-[140px] w-full rounded-md border px-3 py-2 font-mono text-xs focus-visible:ring-2 focus-visible:outline-none"
                  value={inspectorInput}
                  onChange={(e) => setInspectorInput(e.target.value)}
                  spellCheck={false}
                />
                <Button type="button" onClick={() => void applyInspector()}>
                  Feed kvt
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Parsed sequences</CardTitle>
                <CardDescription>Linear scan (no HTML). Cursor: {cursorLabel}</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-56 rounded-md border p-2">
                  <ul className="space-y-1 font-mono text-xs">
                    {parsedSequences.map((seq, idx) => (
                      <li key={`${seq.offset}-${idx}`} className="text-muted-foreground">
                        <span className="text-foreground">{seq.label}</span>
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Buffer snapshot</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 lg:grid-cols-2">
              <TerminalCanvas terminal={terminal} revision={revision} />
              <pre className="max-h-80 overflow-auto rounded-md border bg-zinc-950 p-3 text-xs text-zinc-200">
                {terminal ? bufferSnapshotText(terminal) : "…"}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}