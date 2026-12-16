import { Diagram, type DiagramHandle, type DiagramSceneState } from '@drawsmith/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { downloadTextFile, exportDiagramSvg } from '@/lib/diagram-export'
import { diagramFeedFromText, type DiagramFeed } from '@/lib/diagram-feed'
import {
  STREAM_FIXTURES,
  fixtureById,
  type DiagramFormat,
} from '@/lib/fixtures'
import {
  COLOR_MODES,
  LAYOUT_PRESETS,
  SETTLE_MODES,
  defaultLayoutForPreset,
  type ColorMode,
  type LabMode,
  type LayoutPreset,
  type SettleMode,
} from '@/lib/lab-options'
import {
  initReplay,
  isStreamComplete,
  replayPause,
  replayPlay,
  replayRestart,
  replayStep,
  replayTick,
  revealedText,
  setReplaySpeed,
  type StreamReplayState,
} from '@/lib/stream-replay'

const DEFAULT_FIXTURE: DiagramFormat = 'mermaid-flowchart'
const DEFAULT_EDITOR_SOURCE = 'flowchart LR\n  draft[Edit me] --> preview[Diagram]'

function statusLabel(state: DiagramSceneState | null): string {
  if (!state) return 'idle'
  if (state.streaming || state.pending) return `${state.status}…`
  return state.status
}

export function StreamLabShell() {
  const diagramRef = useRef<DiagramHandle>(null)

  const [labMode, setLabMode] = useState<LabMode>('stream')
  const [fixtureId, setFixtureId] = useState<DiagramFormat>(DEFAULT_FIXTURE)
  const [replay, setReplay] = useState<StreamReplayState>(() =>
    initReplay(fixtureById(DEFAULT_FIXTURE).stream, 36),
  )
  const [editorSource, setEditorSource] = useState(DEFAULT_EDITOR_SOURCE)
  const [tokensPerSecond, setTokensPerSecond] = useState(18)

  const [colors, setColors] = useState<ColorMode>('page')
  const [settle, setSettle] = useState<SettleMode>('fresh')
  const [layoutPreset, setLayoutPreset] = useState<LayoutPreset>('engine')

  const [diagramFeed, setDiagramFeed] = useState<DiagramFeed>({
    kind: 'waiting',
    hint: 'Press play to stream',
  })
  const [diagramState, setDiagramState] = useState<DiagramSceneState | null>(null)
  const [exportMessage, setExportMessage] = useState<string | null>(null)

  const defaultLayout = useMemo(() => defaultLayoutForPreset(layoutPreset), [layoutPreset])

  const streamText = labMode === 'stream' ? revealedText(replay) : editorSource
  const streamDone = labMode === 'stream' && isStreamComplete(replay)
  const isStreaming =
    labMode === 'stream'
      ? replay.status === 'playing' || (!streamDone && replay.tokenIndex > 0)
      : false

  const loadFixture = useCallback((id: DiagramFormat) => {
    setFixtureId(id)
  }, [])

  useEffect(() => {
    if (labMode !== 'stream') return
    setReplay(initReplay(fixtureById(fixtureId).stream, Math.round(1000 / tokensPerSecond)))
  }, [fixtureId, labMode])

  useEffect(() => {
    setReplay((prev) => setReplaySpeed(prev, Math.round(1000 / tokensPerSecond)))
  }, [tokensPerSecond])

  useEffect(() => {
    if (labMode !== 'stream') return
    const timer = setInterval(() => {
      setReplay((prev) => (prev.status === 'playing' ? replayTick(prev) : prev))
    }, replay.intervalMs)
    return () => clearInterval(timer)
  }, [labMode, replay.intervalMs])

  useEffect(() => {
    if (labMode === 'editor') {
      setDiagramFeed({ kind: 'source', source: editorSource, streaming: false })
      return
    }
    let cancelled = false
    void (async () => {
      const feed = await diagramFeedFromText(
        fixtureId,
        streamText,
        isStreaming && !streamDone,
      )
      if (!cancelled) setDiagramFeed(feed)
    })()
    return () => {
      cancelled = true
    }
  }, [editorSource, fixtureId, streamText, labMode, isStreaming, streamDone])

  const handleExportSvg = useCallback(async () => {
    setExportMessage(null)
    const outcome = await exportDiagramSvg({
      source: streamText,
      colors,
      defaultLayout,
    })
    if (!outcome.ok) {
      if (fixtureId.startsWith('plantuml-') && streamText.includes('@startuml')) {
        const { renderDiagram } = await import('@drawsmith/core/render')
        const { fromPlantUML } = await import('@drawsmith/core/plantuml')
        const parsed = await fromPlantUML(streamText)
        if (parsed.status === 'ok') {
          const rendered = await renderDiagram(parsed.doc, { colors, defaultLayout })
          if (rendered.status === 'ok') {
            downloadTextFile('drawsmith-stream-lab.svg', rendered.svg, 'image/svg+xml')
            setExportMessage('Downloaded SVG')
            return
          }
        }
      }
      if (fixtureId.startsWith('drawio-')) {
        const start = streamText.indexOf('<mxfile')
        const end = streamText.indexOf('</mxfile>')
        if (start >= 0 && end > start) {
          const { fromDrawio } = await import('@drawsmith/core/drawio')
          const { renderDiagram } = await import('@drawsmith/core/render')
          const parsed = await fromDrawio(streamText.slice(start, end + 8))
          if (parsed.status === 'ok') {
            const rendered = await renderDiagram(parsed.doc, { colors, defaultLayout })
            if (rendered.status === 'ok') {
              downloadTextFile('drawsmith-stream-lab.svg', rendered.svg, 'image/svg+xml')
              setExportMessage('Downloaded SVG')
              return
            }
          }
        }
      }
      setExportMessage(outcome.reason)
      return
    }
    downloadTextFile('drawsmith-stream-lab.svg', outcome.svg, 'image/svg+xml')
    setExportMessage('Downloaded SVG')
  }, [streamText, colors, defaultLayout, fixtureId])

  const diagramProps = useMemo(() => {
    const base = {
      colors,
      settle,
      defaultLayout,
      className: 'h-full w-full',
      style: { height: '100%', minHeight: 240 },
      title: 'Drawsmith Stream Lab',
      onStateChange: setDiagramState,
      ref: diagramRef,
    }
    if (diagramFeed.kind === 'source') {
      return {
        ...base,
        source: diagramFeed.source,
        streaming: diagramFeed.streaming,
      }
    }
    if (diagramFeed.kind === 'doc') {
      return {
        ...base,
        doc: diagramFeed.doc,
        streaming: diagramFeed.streaming,
      }
    }
    return base
  }, [colors, settle, defaultLayout, diagramFeed])

  return (
    <div className="stream-lab-shell gap-3 p-3 md:p-4" data-testid="lab-shell">
      <header className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Drawsmith Stream Lab</h1>
          <p className="text-muted-foreground text-sm">
            Real @drawsmith/react streaming over simulated LLM replies — Mermaid, PlantUML, and draw.io.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{statusLabel(diagramState)}</Badge>
          {exportMessage ? <Badge variant="outline">{exportMessage}</Badge> : null}
        </div>
      </header>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex flex-col gap-3 min-h-0">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Mode</CardTitle>
              <CardDescription>Stream replay or live editor</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Tabs
                value={labMode}
                onValueChange={(v) => setLabMode(v as LabMode)}
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="stream" data-testid="mode-stream">
                    Streaming playground
                  </TabsTrigger>
                  <TabsTrigger value="editor" data-testid="mode-editor">
                    Live editor
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {labMode === 'stream' ? (
                <div className="flex flex-col gap-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="fixture-select">Fixture</Label>
                      <Select
                        value={fixtureId}
                        onValueChange={(v) => {
                          loadFixture(v as DiagramFormat)
                        }}
                      >
                        <SelectTrigger id="fixture-select" data-testid="fixture-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STREAM_FIXTURES.map((f) => (
                            <SelectItem key={f.id} value={f.id}>
                              {f.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Speed ({tokensPerSecond} tok/s)</Label>
                      <Slider
                        data-testid="speed-slider"
                        min={4}
                        max={60}
                        step={1}
                        value={[tokensPerSecond]}
                        onValueChange={(value) => {
                          const tps = Array.isArray(value) ? (value[0] ?? 18) : 18
                          setTokensPerSecond(tps)
                          setReplay((prev) =>
                            setReplaySpeed(prev, Math.round(1000 / tps)),
                          )
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      data-testid="stream-play"
                      onClick={() => setReplay((p) => replayPlay(p))}
                    >
                      Play
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      data-testid="stream-pause"
                      onClick={() => setReplay((p) => replayPause(p))}
                    >
                      Pause
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      data-testid="stream-step"
                      onClick={() => setReplay((p) => replayStep(p))}
                    >
                      Step
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      data-testid="stream-restart"
                      onClick={() => setReplay((p) => replayRestart(p))}
                    >
                      Restart
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="editor-source">Diagram source</Label>
                  <textarea
                    id="editor-source"
                    data-testid="editor-source"
                    className="border-input bg-background min-h-[140px] w-full rounded-lg border px-3 py-2 font-mono text-sm"
                    value={editorSource}
                    onChange={(e) => setEditorSource(e.target.value)}
                    spellCheck={false}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <div className="stream-lab-panels flex-1 min-h-[320px]">
            <section className="stream-lab-stream-pane" aria-label="Stream text">
              <div className="border-b px-3 py-2 text-sm font-medium">Stream text</div>
              <pre className="stream-lab-stream-text" data-testid="stream-text">
                {streamText || (labMode === 'stream' ? '— waiting for playback —' : '')}
              </pre>
            </section>
            <section className="stream-lab-diagram-pane" aria-label="Diagram">
              <div className="border-b px-3 py-2 text-sm font-medium">Rendered diagram</div>
              <div className="stream-lab-diagram-host" data-testid="diagram-host">
                {diagramFeed.kind === 'waiting' ? (
                  <p className="text-muted-foreground p-4 text-sm">{diagramFeed.hint}</p>
                ) : (
                  <Diagram key={`${fixtureId}-${labMode}`} {...diagramProps} />
                )}
              </div>
            </section>
          </div>
        </div>

        <Card className="h-fit">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Options</CardTitle>
            <CardDescription>Drawsmith theme & layout API</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="colors-select">colors</Label>
              <Select value={colors} onValueChange={(v) => setColors(v as ColorMode)}>
                <SelectTrigger id="colors-select" data-testid="colors-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLOR_MODES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settle-select">settle</Label>
              <Select value={settle} onValueChange={(v) => setSettle(v as SettleMode)}>
                <SelectTrigger id="settle-select" data-testid="settle-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SETTLE_MODES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="layout-select">defaultLayout</Label>
              <Select
                value={layoutPreset}
                onValueChange={(v) => setLayoutPreset(v as LayoutPreset)}
              >
                <SelectTrigger id="layout-select" data-testid="layout-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LAYOUT_PRESETS.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <Button type="button" className="w-full" data-testid="export-svg" onClick={() => void handleExportSvg()}>
              Download SVG
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              data-testid="diagram-fit"
              onClick={() => diagramRef.current?.fit()}
            >
              Fit diagram
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}