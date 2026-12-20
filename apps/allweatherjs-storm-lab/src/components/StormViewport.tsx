import { useEffect, useRef } from 'react'
import type { StormLabControls } from '@/lib/storm-lab-state'

type Runner = Awaited<ReturnType<typeof import('@/scene/storm-lab-runner.js').createStormLabRunner>>

type RunnerCallbacks = {
  onBackend: (label: string) => void
  onReadout: (readout: ReturnType<Runner['getReadout']>) => void
  onThunder: (meta: { distance: number; pan: number; expectedDelay: number }) => void
  onError: (message: string) => void
  onReady: () => void
  onContextLoss: () => void
  onContextRestored: () => void
}

type Props = {
  controls: StormLabControls
  forceWebGL: boolean
  audioEnabled: boolean
  onBackend: RunnerCallbacks['onBackend']
  onReadout: RunnerCallbacks['onReadout']
  onThunder: RunnerCallbacks['onThunder']
  onError: RunnerCallbacks['onError']
  onReady: RunnerCallbacks['onReady']
  onContextLoss: RunnerCallbacks['onContextLoss']
  onContextRestored: RunnerCallbacks['onContextRestored']
  lightningNonce: number
}

export function StormViewport({
  controls,
  forceWebGL,
  audioEnabled,
  onBackend,
  onReadout,
  onThunder,
  onError,
  onReady,
  onContextLoss,
  onContextRestored,
  lightningNonce,
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const runnerRef = useRef<Runner | null>(null)
  const controlsRef = useRef(controls)
  controlsRef.current = controls

  const callbacksRef = useRef<RunnerCallbacks>({
    onBackend,
    onReadout,
    onThunder,
    onError,
    onReady,
    onContextLoss,
    onContextRestored,
  })
  callbacksRef.current = {
    onBackend,
    onReadout,
    onThunder,
    onError,
    onReady,
    onContextLoss,
    onContextRestored,
  }

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let cancelled = false

    ;(async () => {
      const { createStormLabRunner } = await import('@/scene/storm-lab-runner.js')
      if (cancelled) return
      try {
        const runner = await createStormLabRunner(mount, {
          forceWebGL,
          onBackend: (label: string) => callbacksRef.current.onBackend(label),
          onReadout: (r: ReturnType<Runner['getReadout']>) => callbacksRef.current.onReadout(r),
          onThunder: (m: { distance: number; pan: number; expectedDelay: number }) =>
            callbacksRef.current.onThunder(m),
          onError: (m: string) => callbacksRef.current.onError(m),
          onContextLoss: () => callbacksRef.current.onContextLoss(),
          onContextRestored: () => callbacksRef.current.onContextRestored(),
          onFirstFrame: () => callbacksRef.current.onReady(),
        })
        if (cancelled) {
          runner.dispose()
          return
        }
        runnerRef.current = runner
        const c = controlsRef.current
        runner.setSeason(c.season)
        runner.setControls({
          windMps: c.windMps,
          precipPercent: c.precipPercent,
          snowMode: c.snowMode,
        })
        if (c.stormFrontAutoplay) runner.playStormFront(c.stormFrontSeconds)
        else if (c.stormFrontActive) runner.scrubStormFront(c.stormFrontSeconds)
        else runner.clearStormFront()
      } catch (e) {
        callbacksRef.current.onError(e instanceof Error ? e.message : String(e))
      }
    })()

    return () => {
      cancelled = true
      runnerRef.current?.dispose()
      runnerRef.current = null
    }
  }, [forceWebGL])

  useEffect(() => {
    runnerRef.current?.setSeason(controls.season)
  }, [controls.season])

  useEffect(() => {
    runnerRef.current?.setControls({
      windMps: controls.windMps,
      precipPercent: controls.precipPercent,
      snowMode: controls.snowMode,
    })
  }, [controls.windMps, controls.precipPercent, controls.snowMode])

  useEffect(() => {
    const runner = runnerRef.current
    if (!runner) return
    if (controls.stormFrontAutoplay) {
      runner.playStormFront(controls.stormFrontSeconds)
    } else if (controls.stormFrontActive) {
      runner.scrubStormFront(controls.stormFrontSeconds)
    } else {
      runner.clearStormFront()
    }
  }, [controls.stormFrontSeconds, controls.stormFrontActive, controls.stormFrontAutoplay])

  useEffect(() => {
    if (audioEnabled) void runnerRef.current?.enableAudio()
  }, [audioEnabled])

  useEffect(() => {
    if (lightningNonce > 0) runnerRef.current?.triggerLightning()
  }, [lightningNonce])

  return (
    <div
      ref={mountRef}
      className="bg-muted relative min-h-[min(70dvh,720px)] w-full overflow-hidden rounded-lg border"
      data-testid="storm-viewport"
    />
  )
}