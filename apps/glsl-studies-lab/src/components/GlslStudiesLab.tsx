import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { listCollections, listStudies, resolveShaderUrl } from "@/lib/catalog"
import {
  advanceTime,
  createPlayback,
  LOOP_SECONDS,
  scrubTime,
  togglePlayback,
  type PlaybackState,
} from "@/lib/playback-state"
import { pickRandomStudy } from "@/lib/shuffle"
import { SafeStudyRenderer } from "@/lib/safe-study-renderer"
import { filterStudies } from "@/lib/study-filter"
import type { StudyEntry } from "@/lib/types"
import { collectionLabel, cn } from "@/lib/utils"
import { WEBGL2_UNAVAILABLE_MESSAGE, supportsWebGL2 } from "@/lib/webgl-fallback"
import { Copy, Maximize2, Pause, Play, Shuffle } from "lucide-react"

const FEATURED_ORDER = [
  "animal/04",
  "minerals/13",
  "animal/06",
  "fibres/11",
  "terrain/32",
  "vfx_realistic/01",
  "plants/15",
  "interfaces/01",
]

export function GlslStudiesLab() {
  const allStudies = useMemo(() => listStudies(), [])
  const collections = useMemo(() => listCollections(allStudies), [allStudies])
  const studyMap = useMemo(
    () => new Map(allStudies.map((study) => [study.id, study])),
    [allStudies],
  )

  const [webglOk] = useState(() => supportsWebGL2())
  const [query, setQuery] = useState("")
  const [collection, setCollection] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>("animal/04")
  const [playback, setPlayback] = useState<PlaybackState>(() => createPlayback(1.2))
  const [shaderSource, setShaderSource] = useState("")
  const [status, setStatus] = useState("Pick a study to render.")
  const [loadError, setLoadError] = useState<string | null>(null)
  const [fps, setFps] = useState(0)
  const [copyHint, setCopyHint] = useState<string | null>(null)
  const [rendererInfo, setRendererInfo] = useState("")
  const [shaderReadyForId, setShaderReadyForId] = useState<string | null>(null)
  const [committedTitle, setCommittedTitle] = useState("")
  const [contextLost, setContextLost] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<SafeStudyRenderer | null>(null)
  const loadTokenRef = useRef(0)
  const valuesRef = useRef<Record<string, unknown>>({})
  const playbackRef = useRef(playback)
  const rafRef = useRef<number | null>(null)
  const fenceRef = useRef<WebGLSync | null>(null)
  const lastTickRef = useRef(0)
  const fpsFramesRef = useRef(0)
  const fpsStartRef = useRef(performance.now())

  const sourceDialogRef = useRef<HTMLDialogElement>(null)
  const sourcePreRef = useRef<HTMLPreElement>(null)

  const filtered = useMemo(() => {
    const matches = filterStudies(allStudies, query, collection)
    if (query || collection) return matches
    const featured = [
      ...FEATURED_ORDER.map((id) => studyMap.get(id)).filter((s): s is StudyEntry => Boolean(s)),
      ...matches,
    ]
    const seen = new Set<string>()
    return featured.filter((study) => {
      if (seen.has(study.id)) return false
      seen.add(study.id)
      return true
    })
  }, [allStudies, collection, query, studyMap])

  const selected = selectedId ? studyMap.get(selectedId) : undefined

  useEffect(() => {
    playbackRef.current = playback
  }, [playback])

  const stopAnimation = useCallback(() => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    const gl = rendererRef.current?.gl
    if (fenceRef.current && gl) {
      gl.deleteSync(fenceRef.current)
      fenceRef.current = null
    }
  }, [])

  const markStudyPainted = useCallback((studyId: string) => {
    const renderer = rendererRef.current
    const canvas = canvasRef.current
    if (!renderer || !canvas) return
    const gl = renderer.gl
    gl.finish()
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const pw = Math.min(96, canvas.width || 96)
        const ph = Math.min(72, canvas.height || 72)
        const pixels = new Uint8Array(pw * ph * 4)
        gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        let sum = 0
        for (let i = 0; i < pixels.length; i++) sum += pixels[i]
        canvas.setAttribute("data-pixel-sum", String(sum))
        setShaderReadyForId(studyId)
      })
    })
  }, [])

  const drawFrame = useCallback(() => {
    const renderer = rendererRef.current
    const canvas = canvasRef.current
    if (!renderer || !canvas || renderer.isContextLost()) return
    const width = canvas.clientWidth || 640
    const height = Math.round(width * 0.75)
    const timeSeconds = playbackRef.current.timeSeconds
    const values = { ...valuesRef.current, uTime: timeSeconds }
    valuesRef.current = values
    renderer.draw(width, height, values, loadTokenRef.current)
    setStatus(`WebGL2 · ${width}×${height} · ${timeSeconds.toFixed(2)}s / ${LOOP_SECONDS}s`)
  }, [])

  useEffect(() => {
    if (shaderReadyForId === selectedId && selected) {
      setCommittedTitle(selected.title)
    }
  }, [shaderReadyForId, selectedId, selected])

  useEffect(() => {
    if (!webglOk || !selectedId) return
    const study = studyMap.get(selectedId)
    if (!study) return

    let cancelled = false
    stopAnimation()
    setPlayback(createPlayback(study.defaults.uTime as number | undefined ?? 1.2))
    setLoadError(null)
    setShaderReadyForId(null)
    setContextLost(false)

    const load = async () => {
      try {
        const url = resolveShaderUrl(study.shaderPath)
        const response = await fetch(url)
        if (!response.ok) throw new Error(`Failed to load shader (${response.status})`)
        const source = await response.text()
        if (cancelled) return
        setShaderSource(source)
        const canvas = canvasRef.current
        if (!canvas) return
        const renderer = rendererRef.current ?? new SafeStudyRenderer(canvas)
        rendererRef.current = renderer
        if (renderer.isContextLost()) {
          setContextLost(true)
          setLoadError("WebGL2 context lost. Select another study or reload the page to recover.")
          return
        }
        const token = await renderer.load(source)
        if (cancelled) return
        loadTokenRef.current = token
        valuesRef.current = { ...study.defaults }
        if (!rendererInfo) {
          const dbg = renderer.gl.getExtension("WEBGL_debug_renderer_info")
          if (dbg) {
            const vendor = renderer.gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)
            const rendererName = renderer.gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
            setRendererInfo(`${vendor} · ${rendererName}`)
          }
        }
        drawFrame()
        if (!cancelled) markStudyPainted(study.id)
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : "Shader failed to compile."
          setLoadError(message)
          setShaderReadyForId(null)
          if (rendererRef.current?.isContextLost() || message.includes("context lost")) {
            setContextLost(true)
          }
        }
      }
    }

    void load()
    return () => {
      cancelled = true
      loadTokenRef.current += 1
    }
  }, [drawFrame, markStudyPainted, rendererInfo, selectedId, stopAnimation, studyMap, webglOk])

  useEffect(() => {
    drawFrame()
  }, [drawFrame, playback.timeSeconds, shaderReadyForId, selectedId])

  useEffect(() => {
    if (!playback.playing || !webglOk) {
      stopAnimation()
      return
    }

    const tick = (time: number) => {
      const renderer = rendererRef.current
      const gl = renderer?.gl
      if (!renderer || renderer.isContextLost()) {
        stopAnimation()
        setContextLost(true)
        setLoadError("WebGL2 context lost. Select another study or reload the page to recover.")
        return
      }
      if (gl && fenceRef.current && gl.getSyncParameter(fenceRef.current, gl.SYNC_STATUS) === gl.SIGNALED) {
        gl.deleteSync(fenceRef.current)
        fenceRef.current = null
      }

      const prev = lastTickRef.current || time
      const delta = (time - prev) / 1000
      if (delta > 0) {
        setPlayback((state) => advanceTime(state, delta))
        lastTickRef.current = time
      }

      if (!fenceRef.current && renderer && gl && !renderer.isContextLost()) {
        drawFrame()
        fenceRef.current = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        if (fenceRef.current) gl.flush()
      }

      fpsFramesRef.current += 1
      if (time - fpsStartRef.current >= 1000) {
        setFps(fpsFramesRef.current)
        fpsFramesRef.current = 0
        fpsStartRef.current = time
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    lastTickRef.current = performance.now()
    rafRef.current = requestAnimationFrame(tick)
    return stopAnimation
  }, [drawFrame, playback.playing, stopAnimation, webglOk])

  const onSelect = (study: StudyEntry) => {
    setSelectedId(study.id)
    setPlayback(createPlayback(study.defaults.uTime as number | undefined ?? 1.2))
  }

  const onShuffle = () => {
    const pick = pickRandomStudy(filtered.length > 0 ? filtered : allStudies, selectedId, () => {
      const buf = new Uint32Array(1)
      crypto.getRandomValues(buf)
      return buf[0] ?? 0
    })
    if (pick) onSelect(pick)
  }

  const openSource = () => {
    const dialog = sourceDialogRef.current
    if (!dialog) return
    dialog.showModal()
  }

  const copySource = async () => {
    if (!shaderSource) return
    try {
      await navigator.clipboard.writeText(shaderSource)
      setCopyHint("Copied GLSL to clipboard.")
    } catch {
      setCopyHint("Copy failed — select text manually.")
    }
  }

  if (!webglOk) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg items-center px-4 py-10" data-testid="lab-shell">
        <p className="text-sm leading-relaxed text-muted-foreground">{WEBGL2_UNAVAILABLE_MESSAGE}</p>
      </main>
    )
  }

  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-4 px-3 py-4 sm:px-4 sm:py-6"
      data-testid="lab-shell"
    >
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">glsl-studies Lab</h1>
          <p className="text-xs text-muted-foreground">
            Real upstream GLSL Studies — live WebGL2 via StudyRenderer
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <Badge data-testid="fps-readout">{fps} FPS</Badge>
          {rendererInfo ? <span className="max-w-[16rem] truncate">{rendererInfo}</span> : null}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="min-h-0">
          <CardHeader className="gap-3 space-y-0">
            <CardTitle>Gallery</CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                data-testid="search-input"
                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                placeholder="Search title or id…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <select
                data-testid="collection-select"
                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs sm:max-w-[12rem]"
                value={collection}
                onChange={(e) => setCollection(e.target.value)}
              >
                <option value="">All collections</option>
                {collections.map((item) => (
                  <option key={item} value={item}>
                    {collectionLabel(item)}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-muted-foreground" data-testid="result-count">
              {filtered.length} / {allStudies.length} studies
            </p>
          </CardHeader>
          <CardContent className="max-h-[26rem] overflow-y-auto sm:max-h-[32rem]">
            <ul className="flex flex-col gap-1">
              {filtered.map((study) => (
                <li key={study.id}>
                  <button
                    type="button"
                    data-testid={`study-${study.id.replace("/", "-")}`}
                    className={cn(
                      "w-full rounded-md border border-transparent px-2 py-2 text-left text-xs transition-colors hover:bg-muted",
                      selectedId === study.id && "border-border bg-muted",
                    )}
                    onClick={() => onSelect(study)}
                  >
                    <div className="font-medium">{study.title}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {study.id} · {collectionLabel(study.collection)} · {study.kind}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle data-testid="study-title">
                {selectedId && shaderReadyForId === selectedId && selected
                  ? selected.title
                  : committedTitle || (selectedId ? "Loading shader…" : "No study selected")}
              </CardTitle>
              <p className="text-[11px] text-muted-foreground" data-testid="status-line">
                {contextLost ? (loadError ?? "WebGL2 context lost.") : (loadError ?? status)}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="shuffle-button"
                onClick={onShuffle}
                title="Random study"
              >
                <Shuffle className="size-3.5" />
              </Button>
              <Button type="button" size="sm" variant="outline" data-testid="source-button" onClick={openSource}>
                <Maximize2 className="size-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <canvas
              ref={canvasRef}
              data-testid="study-canvas"
              data-shader-ready={shaderReadyForId === selectedId ? "1" : "0"}
              data-study-id={selectedId ?? ""}
              className="aspect-[4/3] w-full rounded-md border border-border bg-black"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                data-testid="play-pause"
                onClick={() => setPlayback((state) => togglePlayback(state))}
                disabled={!selected || Boolean(loadError)}
              >
                {playback.playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {playback.playing ? "Pause" : "Play"}
              </Button>
              <label className="flex min-w-[10rem] flex-1 items-center gap-2 text-[11px] text-muted-foreground">
                uTime
                <input
                  data-testid="time-scrub"
                  type="range"
                  min={0}
                  max={LOOP_SECONDS}
                  step={0.01}
                  value={playback.timeSeconds}
                  onChange={(e) => {
                    stopAnimation()
                    const next = Number(e.target.value)
                    if (Number.isFinite(next)) setPlayback((state) => scrubTime(state, next))
                  }}
                  className="w-full"
                />
              </label>
            </div>
          </CardContent>
        </Card>
      </div>

      <dialog
        ref={sourceDialogRef}
        data-testid="source-dialog"
        className="fixed inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none bg-background/95 p-4 backdrop:bg-black/50 open:flex open:flex-col"
      >
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Assembled GLSL source</h2>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" data-testid="copy-source" onClick={() => void copySource()}>
                <Copy className="size-3.5" />
                Copy
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => sourceDialogRef.current?.close()}
              >
                Close
              </Button>
            </div>
          </div>
          {copyHint ? <p className="text-[11px] text-muted-foreground">{copyHint}</p> : null}
          <pre
            ref={sourcePreRef}
            data-testid="source-pre"
            className="min-h-0 flex-1 overflow-auto rounded-md border border-border bg-card p-3 text-[11px] leading-relaxed"
          >
            {shaderSource}
          </pre>
        </div>
      </dialog>
    </main>
  )
}