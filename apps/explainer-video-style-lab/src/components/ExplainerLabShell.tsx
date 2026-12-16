import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { catalog, filterStyles, groupStylesByStation, styleById } from '@/lib/catalog'
import { buildDemoPagePath } from '@/lib/demo-url'
import { initialLabState, labReducer } from '@/lib/lab-state'
import {
  EXPORT_UNSUPPORTED_MESSAGE,
  clampSeekTime,
  formatTime,
  mediaRecorderSupported,
} from '@/lib/playback'
import {
  getDemoWindow,
  readRendererString,
  seekStage,
  syncStagePlayback,
  waitForStage,
} from '@/lib/stage-bridge'
import { recordSceneToWebm } from '@/lib/webm-export'

const BASE = import.meta.env.BASE_URL

export function ExplainerLabShell() {
  const [state, dispatch] = useReducer(labReducer, undefined, initialLabState)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [renderer, setRenderer] = useState<string | null>(null)
  const blobUrlRef = useRef<string | null>(null)

  const filtered = useMemo(
    () => filterStyles(catalog.styles, state.searchQuery, state.stationFilter),
    [state.searchQuery, state.stationFilter],
  )
  const grouped = useMemo(() => groupStylesByStation(filtered), [filtered])
  const selected = styleById(state.selectedStyleId)

  const demoSrc = useMemo(() => {
    const path = buildDemoPagePath({
      baseUrl: BASE,
      styleId: state.selectedStyleId,
      aspect: state.aspect,
    })
    return path ?? undefined
  }, [state.selectedStyleId, state.aspect])

  useEffect(() => {
    dispatch({ type: 'stage_loading' })
    const iframe = iframeRef.current
    if (!iframe || !demoSrc) return

    const onLoad = () => {
      void (async () => {
        try {
          const stage = await waitForStage(iframe)
          stage.playing = false
          seekStage(iframe, 0)
          dispatch({ type: 'stage_ready', duration: stage.meta.duration })
          setRenderer(readRendererString(iframe))
        } catch {
          dispatch({ type: 'stage_ready', duration: selected?.duration ?? 15 })
        }
      })()
    }

    iframe.addEventListener('load', onLoad)
    return () => iframe.removeEventListener('load', onLoad)
  }, [demoSrc, selected?.duration])

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !state.stageReady) return
    syncStagePlayback(iframe, state.playback === 'playing')
  }, [state.playback, state.stageReady])

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !state.stageReady) return
    seekStage(iframe, clampSeekTime(state.currentTime, state.duration))
  }, [state.currentTime, state.duration, state.stageReady])

  useEffect(() => {
    if (state.playback !== 'playing' || !state.stageReady) return
    let raf = 0
    const tick = () => {
      const stage = iframeRef.current ? getDemoWindow(iframeRef.current)?.STAGE : undefined
      if (stage) {
        dispatch({ type: 'tick', time: stage.currentTime, duration: stage.meta.duration })
        if (stage.currentTime >= stage.meta.duration - 0.05) {
          dispatch({ type: 'pause' })
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [state.playback, state.stageReady])

  useEffect(
    () => () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    },
    [],
  )

  const onScrub = (value: number) => {
    dispatch({ type: 'seek', time: clampSeekTime(value, state.duration) })
  }

  const onExport = useCallback(async () => {
    if (!mediaRecorderSupported()) {
      dispatch({ type: 'set_export', exportState: { status: 'unsupported', message: EXPORT_UNSUPPORTED_MESSAGE } })
      return
    }
    const iframe = iframeRef.current
    if (!iframe || !state.stageReady) return
    dispatch({ type: 'set_export', exportState: { status: 'recording', progress: 0 } })
    dispatch({ type: 'pause' })
    try {
      const blob = await recordSceneToWebm({
        iframe,
        durationSec: Math.min(6, state.duration),
        onProgress: (p) => dispatch({ type: 'set_export', exportState: { status: 'recording', progress: p } }),
      })
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
      const url = URL.createObjectURL(blob)
      blobUrlRef.current = url
      dispatch({ type: 'set_export', exportState: { status: 'done', blobUrl: url } })
    } catch {
      dispatch({
        type: 'set_export',
        exportState: { status: 'error', message: 'Recording failed. Try again or pick a shorter segment.' },
      })
    }
  }, [state.duration, state.stageReady])

  const exportBusy = state.exportState.status === 'recording'

  return (
    <div className="lab-shell flex min-h-dvh flex-col gap-3 p-3 lg:flex-row lg:p-4" data-testid="lab-shell">
      <aside
        className="order-2 flex w-full shrink-0 flex-col gap-3 lg:order-1 lg:w-[min(440px,38%)]"
        data-testid="lab-controls"
      >
        <header>
          <h1 className="text-lg font-semibold tracking-tight">Explainer Video Style Lab</h1>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Real doorlessai explainer-video presets · {catalog.styles.length} channel styles · Three.js / Canvas / SVG.
          </p>
        </header>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground font-medium">Search styles</span>
          <input
            data-testid="style-search"
            className="border-input bg-background rounded-md border px-2 py-1.5"
            value={state.searchQuery}
            onChange={(e) => dispatch({ type: 'set_search', query: e.target.value })}
            placeholder="Vox, Kurzgesagt, benchmark channel…"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground font-medium">Station</span>
          <select
            data-testid="station-filter"
            className="border-input bg-background rounded-md border px-2 py-1.5"
            value={state.stationFilter}
            onChange={(e) => dispatch({ type: 'set_station', station: e.target.value as typeof state.stationFilter })}
          >
            <option value="all">All stations</option>
            {catalog.stations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.titleEn}
              </option>
            ))}
          </select>
        </label>

        <div
          className="border-border max-h-[min(52vh,520px)] overflow-y-auto rounded-md border"
          data-testid="style-list"
        >
          {catalog.stations.map((st) => {
            const styles = grouped.get(st.id) ?? []
            if (styles.length === 0) return null
            return (
              <section key={st.id} className="border-border border-b p-2 last:border-b-0">
                <h2 className="text-muted-foreground mb-1 text-[10px] font-semibold tracking-wide uppercase">
                  {st.titleEn}
                </h2>
                <ul className="flex flex-col gap-1">
                  {styles.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        data-testid={`style-pick-${s.id}`}
                        className={`w-full rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                          s.id === state.selectedStyleId
                            ? 'bg-primary text-primary-foreground'
                            : 'hover:bg-muted'
                        }`}
                        onClick={() => dispatch({ type: 'select_style', styleId: s.id })}
                      >
                        <div className="font-medium">{s.titleEn}</div>
                        <div className="line-clamp-1 opacity-80">{s.benchmarkChannel ?? s.taglineEn}</div>
                        <div className="mt-1 flex gap-0.5">
                          {s.palette.slice(0, 5).map((c) => (
                            <span
                              key={c}
                              className="size-2.5 rounded-sm border border-black/10"
                              style={{ backgroundColor: c }}
                              aria-hidden
                            />
                          ))}
                          <span className="text-muted-foreground ml-auto tabular-nums">{s.duration}s</span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            data-testid="transport-play"
            disabled={!state.stageReady}
            onClick={() =>
              dispatch({ type: state.playback === 'playing' ? 'pause' : 'play' })
            }
          >
            {state.playback === 'playing' ? 'Pause' : 'Play'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            data-testid="transport-restart"
            disabled={!state.stageReady}
            onClick={() => dispatch({ type: 'restart' })}
          >
            Restart
          </Button>
          <Button
            size="sm"
            variant={state.aspect === '16:9' ? 'default' : 'outline'}
            data-testid="aspect-landscape"
            onClick={() => dispatch({ type: 'set_aspect', aspect: '16:9' })}
          >
            16:9
          </Button>
          <Button
            size="sm"
            variant={state.aspect === '9:16' ? 'default' : 'outline'}
            data-testid="aspect-portrait"
            onClick={() => dispatch({ type: 'set_aspect', aspect: '9:16' })}
          >
            9:16
          </Button>
        </div>

        <label className="flex flex-col gap-1 text-xs">
          <span className="flex justify-between tabular-nums">
            <span>Timeline</span>
            <span data-testid="time-readout">
              {formatTime(state.currentTime)} / {formatTime(state.duration)}
            </span>
          </span>
          <input
            data-testid="timeline-scrub"
            type="range"
            min={0}
            max={state.duration}
            step={0.033}
            disabled={!state.stageReady}
            value={state.currentTime}
            onChange={(e) => onScrub(Number(e.target.value))}
          />
        </label>

        <Button
          size="sm"
          variant="secondary"
          data-testid="export-webm"
          disabled={!state.stageReady || exportBusy}
          onClick={() => void onExport()}
        >
          {exportBusy
            ? `Recording… ${Math.round((state.exportState.status === 'recording' ? state.exportState.progress : 0) * 100)}%`
            : 'Export WebM (6s)'}
        </Button>
        {state.exportState.status === 'done' ? (
          <a
            data-testid="export-download"
            className="text-primary text-xs underline"
            href={state.exportState.blobUrl}
            download={`explainer-${state.selectedStyleId}.webm`}
          >
            Download recording
          </a>
        ) : null}
        {state.exportState.status === 'unsupported' || state.exportState.status === 'error' ? (
          <p className="text-destructive text-xs" data-testid="export-message">
            {state.exportState.message}
          </p>
        ) : null}

        {renderer ? (
          <p className="text-muted-foreground text-[10px] leading-snug" data-testid="renderer-string">
            WebGL renderer: {renderer}
          </p>
        ) : null}
      </aside>

      <main
        className="order-1 flex min-h-0 flex-1 flex-col gap-2 lg:order-2 lg:min-h-[320px]"
        data-testid="stage-panel"
      >
        {selected ? (
          <div className="text-xs">
            <div className="font-medium">{selected.titleEn}</div>
            <div className="text-muted-foreground line-clamp-2">{selected.taglineEn}</div>
          </div>
        ) : null}
        <div
          className="bg-background relative aspect-video w-full max-h-[min(52vh,440px)] min-h-[204px] overflow-hidden rounded-lg border shadow-inner"
          data-testid="stage-mount"
          data-stage-ready={state.stageReady ? 'true' : 'false'}
        >
          {demoSrc ? (
            <iframe
              ref={iframeRef}
              key={demoSrc}
              title="Explainer style demo"
              className="absolute inset-0 size-full border-0"
              src={demoSrc}
              sandbox="allow-scripts allow-same-origin"
              data-testid="demo-iframe"
            />
          ) : (
            <p className="text-muted-foreground text-sm">Invalid style selection.</p>
          )}
          {!state.stageReady ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 text-xs text-white">
              Loading scene…
            </div>
          ) : null}
        </div>
      </main>
    </div>
  )
}
