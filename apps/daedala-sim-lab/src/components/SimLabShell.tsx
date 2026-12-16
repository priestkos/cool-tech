import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import { backendLabel, FALLBACK_USER_MESSAGE } from '@/lib/backend-message'
import {
  defaultSceneId,
  SCENE_CATALOG,
  sceneById,
  viewerPath,
  type SceneEntry,
} from '@/lib/scene-catalog'
import { clampParam, initialLabState, labReducer } from '@/lib/lab-state'
import { cn } from '@/lib/utils'

function defaultsForScene(entry: SceneEntry): Record<string, number> {
  return Object.fromEntries(entry.params.map((p) => [p.id, p.default]))
}

function summarizeChecks(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null
  const checks = (raw as { checks?: Array<{ ok?: boolean }> }).checks
  if (!Array.isArray(checks) || checks.length === 0) return null
  const ok = checks.filter((c) => c.ok).length
  return `${ok}/${checks.length} in-graph checks passed`
}

export function SimLabShell() {
  const baseUrl = import.meta.env.BASE_URL
  const first = defaultSceneId()
  const firstEntry = sceneById(first) ?? SCENE_CATALOG[0]!
  const [state, dispatch] = useReducer(
    labReducer,
    initialLabState(first, defaultsForScene(firstEntry)),
  )
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const entry = sceneById(state.sceneId) ?? firstEntry

  const iframeSrc = useMemo(() => viewerPath(entry, baseUrl), [entry, baseUrl])

  const postCmd = useCallback((payload: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'daedala-sim-lab-cmd', ...payload }, '*')
  }, [])

  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type !== 'daedala-sim-lab') return
      const backend = ev.data.webgpu ? 'webgpu' : ev.data.backend === 'webgl2' ? 'webgl2' : 'none'
      dispatch({
        type: 'viewer_stats',
        fps: ev.data.fps ?? 0,
        backend,
        ready: !!ev.data.ready,
        checks: summarizeChecks(ev.data.checks),
      })
    }
    addEventListener('message', onMsg)
    return () => removeEventListener('message', onMsg)
  }, [])

  useEffect(() => {
    if (!state.viewerReady) return
    if (state.playback === 'playing') postCmd({ cmd: 'play' })
    else postCmd({ cmd: 'pause' })
  }, [state.playback, state.viewerReady, postCmd])

  useEffect(() => {
    if (!state.viewerReady) return
    for (const def of entry.params) {
      const value = state.params[def.id]
      if (value === undefined) continue
      postCmd({ cmd: 'param', id: def.labId, value })
    }
  }, [state.params, state.viewerReady, entry.params, postCmd])

  const onSceneChange = (id: string) => {
    const next = sceneById(id)
    if (!next) return
    dispatch({ type: 'set_scene', sceneId: id, paramDefaults: defaultsForScene(next) })
  }

  const gpuUnavailable = state.viewerReady && state.backend === 'none'

  return (
    <div className="min-h-dvh bg-background text-foreground" data-testid="lab-shell">
      <header className="border-b border-border px-4 py-3 lg:px-6">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Daedala Sim Lab</p>
        <h1 className="text-lg font-semibold">Real upstream GPU scenes @ v0.1.0</h1>
      </header>
      <div className="grid gap-0 lg:grid-cols-[320px_1fr]">
        <aside className="border-b border-border p-4 lg:border-b-0 lg:border-r lg:p-5">
          <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Scene
          </label>
          <select
            data-testid="scene-select"
            className="mb-4 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
            value={state.sceneId}
            onChange={(e) => onSceneChange(e.target.value)}
          >
            {SCENE_CATALOG.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <p className="mb-4 text-sm text-muted-foreground">{entry.description}</p>
          <p className="mb-4 text-xs text-muted-foreground">
            Playback: <span className="text-foreground">{entry.playback}</span> · pack{' '}
            <code className="rounded bg-muted px-1">{entry.pack}</code>
          </p>
          {entry.params.length > 0 && (
            <div className="mb-4 space-y-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Live parameters
              </p>
              {entry.params.map((p) => (
                <label key={p.id} className="block text-xs">
                  <span className="mb-1 flex justify-between text-muted-foreground">
                    {p.label}
                    <output>{state.params[p.id]?.toFixed(2)}</output>
                  </span>
                  <input
                    data-testid={`param-${p.id}`}
                    type="range"
                    min={p.min}
                    max={p.max}
                    step={p.step ?? 0.01}
                    value={state.params[p.id] ?? p.default}
                    className="w-full"
                    onChange={(e) =>
                      dispatch({
                        type: 'set_param',
                        id: p.id,
                        value: clampParam(p.min, p.max, Number(e.target.value)),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="sim-play"
              className="rounded-full border border-border px-3 py-1 text-xs"
              onClick={() => dispatch({ type: 'play' })}
            >
              Play
            </button>
            <button
              type="button"
              data-testid="sim-pause"
              className="rounded-full border border-border px-3 py-1 text-xs"
              onClick={() => dispatch({ type: 'pause' })}
            >
              Pause
            </button>
            <button
              type="button"
              data-testid="sim-restart"
              className="rounded-full border border-border px-3 py-1 text-xs"
              onClick={() => {
                dispatch({ type: 'restart' })
                postCmd({ cmd: 'restart' })
              }}
            >
              Restart
            </button>
          </div>
          {state.checksSummary && (
            <p className="mt-4 text-xs text-muted-foreground">{state.checksSummary}</p>
          )}
        </aside>
        <section className="relative min-h-[50vh] lg:min-h-[calc(100dvh-73px)]">
          <div className="absolute right-3 top-3 z-10 rounded-full border border-border bg-card/90 px-3 py-1 text-xs backdrop-blur">
            <span data-testid="fps-readout">{state.fps.toFixed(0)} FPS</span>
            <span className="mx-2 opacity-40">·</span>
            <span data-testid="backend-readout">{backendLabel(state.backend)}</span>
          </div>
          {gpuUnavailable && (
            <div
              className="absolute inset-0 z-20 flex items-center justify-center bg-background/90 p-6 text-center text-sm"
              data-testid="gpu-fallback"
            >
              {FALLBACK_USER_MESSAGE}
            </div>
          )}
          <iframe
            key={iframeSrc}
            ref={iframeRef}
            title={entry.title}
            src={iframeSrc}
            className={cn('h-[50vh] w-full border-0 bg-black lg:h-[calc(100dvh-73px)]')}
            data-testid="viewer-frame"
          />
        </section>
      </div>
    </div>
  )
}