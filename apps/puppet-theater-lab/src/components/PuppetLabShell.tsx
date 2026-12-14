import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  EXPRESSIONS,
  GESTURES,
  LOOPS,
  PLACES,
  PUPPET_LABELS,
  PUPPETS,
  THEATRE_BLURBS,
  THEATRES,
} from '@/lib/lab-config'
import { initialLabState, labReducer } from '@/lib/lab-state'
import { PuppetExploreRuntime } from '@/lib/puppet-explore-runtime'
import { PuppetSceneRuntime } from '@/lib/puppet-scene-runtime'

export function PuppetLabShell() {
  const [state, dispatch] = useReducer(labReducer, undefined, initialLabState)
  const mountRef = useRef<HTMLDivElement>(null)
  const exploreRef = useRef<PuppetExploreRuntime | null>(null)
  const sceneRef = useRef<PuppetSceneRuntime | null>(null)
  const sceneTheatreRef = useRef<string | null>(null)
  const [renderer, setRenderer] = useState<string | null>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    let cancelled = false

    const run = async () => {
      if (state.mode === 'explore') {
        sceneRef.current?.dispose()
        sceneRef.current = null
        sceneTheatreRef.current = null
        if (!exploreRef.current) exploreRef.current = new PuppetExploreRuntime(mount)
        exploreRef.current.sync({
          theatre: state.theatre,
          place: state.place,
          night: state.night,
          puppet: state.puppet,
          expression: state.expression,
          gesture: state.lastGesture,
          loop: state.activeLoop,
          muted: state.muted,
        })
        if (!cancelled) setRenderer(exploreRef.current.readRenderer())
      } else {
        exploreRef.current?.dispose()
        exploreRef.current = null
        if (sceneTheatreRef.current !== state.theatre || !sceneRef.current) {
          sceneRef.current?.dispose()
          sceneRef.current = new PuppetSceneRuntime(mount)
          sceneTheatreRef.current = state.theatre
          await sceneRef.current.start(state.theatre)
        }
        sceneRef.current.setMuted(state.muted)
        if (!cancelled) setRenderer(sceneRef.current.readRenderer())
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [state])

  useEffect(
    () => () => {
      exploreRef.current?.dispose()
      sceneRef.current?.dispose()
    },
    [],
  )

  const startScene = () => {
    sceneRef.current?.begin()
    dispatch({ type: 'scene_play' })
  }

  const toggleScenePause = () => {
    sceneRef.current?.toggleAutoplay()
    dispatch({ type: state.scenePlayback === 'playing' ? 'scene_pause' : 'scene_play' })
  }

  return (
    <div className="lab-shell flex min-h-dvh flex-col gap-3 p-3 md:flex-row md:p-4" data-testid="lab-shell">
      <aside className="flex w-full shrink-0 flex-col gap-3 md:w-[min(420px,38%)]" data-testid="lab-controls">
        <header>
          <h1 className="text-lg font-semibold tracking-tight">Puppet Theatre Lab</h1>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Real nqkane Puppet Theater kit · six theatres · nine places · marionettes on strings.
          </p>
        </header>

        <LabSection label="Mode">
          <Button
            size="sm"
            variant={state.mode === 'explore' ? 'default' : 'outline'}
            data-testid="mode-explore"
            onClick={() => dispatch({ type: 'set_mode', mode: 'explore' })}
          >
            Explore
          </Button>
          <Button
            size="sm"
            variant={state.mode === 'scene' ? 'default' : 'outline'}
            data-testid="mode-scene"
            onClick={() => dispatch({ type: 'set_mode', mode: 'scene' })}
          >
            Scripted scene
          </Button>
        </LabSection>

        <LabSection label="Theatre">
          <select
            className="border-input bg-background w-full rounded-md border px-2 py-1.5 text-xs"
            data-testid="theatre-select"
            value={state.theatre}
            onChange={(e) => dispatch({ type: 'set_theatre', theatre: e.target.value as typeof state.theatre })}
          >
            {THEATRES.map((t) => (
              <option key={t} value={t}>
                {t} — {THEATRE_BLURBS[t]}
              </option>
            ))}
          </select>
        </LabSection>

        <LabSection label="Place">
          <select
            className="border-input bg-background w-full rounded-md border px-2 py-1.5 text-xs"
            data-testid="place-select"
            value={state.place}
            onChange={(e) => dispatch({ type: 'set_place', place: e.target.value as typeof state.place })}
          >
            {PLACES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant={state.night ? 'default' : 'outline'}
            data-testid="night-toggle"
            onClick={() => dispatch({ type: 'toggle_night' })}
          >
            {state.night ? 'Night' : 'Day'}
          </Button>
        </LabSection>

        <LabSection label="Puppet">
          <select
            className="border-input bg-background w-full rounded-md border px-2 py-1.5 text-xs"
            data-testid="puppet-select"
            value={state.puppet}
            onChange={(e) => dispatch({ type: 'set_puppet', puppet: e.target.value as typeof state.puppet })}
          >
            {PUPPETS.map((p) => (
              <option key={p} value={p}>
                {PUPPET_LABELS[p]}
              </option>
            ))}
          </select>
        </LabSection>

        {state.mode === 'explore' && (
          <>
            <LabSection label="Expression">
              <div className="flex max-h-32 flex-wrap gap-1 overflow-auto" data-testid="expression-grid">
                {EXPRESSIONS.map((ex) => (
                  <Button
                    key={ex}
                    size="sm"
                    variant={state.expression === ex ? 'default' : 'outline'}
                    onClick={() => dispatch({ type: 'set_expression', expression: ex })}
                  >
                    {ex}
                  </Button>
                ))}
              </div>
            </LabSection>

            <LabSection label="Gestures">
              <div className="flex max-h-28 flex-wrap gap-1 overflow-auto" data-testid="gesture-grid">
                {GESTURES.map((g) => (
                  <Button key={g} size="sm" variant="outline" onClick={() => dispatch({ type: 'trigger_gesture', gesture: g })}>
                    {g}
                  </Button>
                ))}
              </div>
            </LabSection>

            <LabSection label="Loops">
              <div className="flex flex-wrap gap-1" data-testid="loop-grid">
                {LOOPS.map((l) => (
                  <Button
                    key={l}
                    size="sm"
                    variant={state.activeLoop === l ? 'default' : 'outline'}
                    onClick={() =>
                      dispatch({ type: 'set_loop', loop: state.activeLoop === l ? null : l })
                    }
                  >
                    {l}
                  </Button>
                ))}
              </div>
            </LabSection>
          </>
        )}

        {state.mode === 'scene' && (
          <LabSection label="Scene">
            <Button size="sm" data-testid="scene-play" onClick={startScene}>
              Play scene
            </Button>
            <Button size="sm" variant="outline" data-testid="scene-pause" onClick={toggleScenePause}>
              {state.scenePlayback === 'paused' ? 'Resume autoplay' : 'Pause autoplay'}
            </Button>
          </LabSection>
        )}

        <LabSection label="Sound">
          <Button
            size="sm"
            variant={state.muted ? 'outline' : 'default'}
            data-testid="mute-toggle"
            onClick={() => dispatch({ type: 'toggle_mute' })}
          >
            {state.muted ? 'Muted' : 'Sound on'}
          </Button>
        </LabSection>

        {renderer && (
          <p className="text-muted-foreground text-[10px] leading-snug" data-testid="renderer-string">
            WebGL renderer: {renderer}
          </p>
        )}
      </aside>

      <section className="lab-stage-mount relative min-h-[320px] flex-1 md:min-h-0" data-testid="stage-panel">
        <div ref={mountRef} className="absolute inset-0" data-testid="stage-mount" />
      </section>
    </div>
  )
}

function LabSection({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  if (!label) {
    return <section className={`relative ${className}`}>{children}</section>
  }
  return (
    <section className={`rounded-lg border border-border bg-card p-2.5 ${className}`}>
      <div className="text-muted-foreground mb-1.5 text-[10px] font-medium tracking-wide uppercase">{label}</div>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </section>
  )
}