import { useEffect, useRef } from 'react'
import type { StormLabControls } from '@/lib/storm-lab-state'

type Runner = Awaited<ReturnType<typeof import('@/scene/storm-lab-runner.js').createStormLabRunner>>

type Props = {
  controls: StormLabControls
  forceWebGL: boolean
  audioEnabled: boolean
  onBackend: (label: string) => void
  onReadout: (readout: ReturnType<Runner['getReadout']>) => void
  onThunder: (meta: { distance: number; pan: number; expectedDelay: number }) => void
  onError: (message: string) => void
  onReady: () => void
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
  lightningNonce,
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const runnerRef = useRef<Runner | null>(null)
  const controlsRef = useRef(controls)
  const lightningRef = useRef(lightningNonce)
  const seasonRef = useRef(controls.season)

  controlsRef.current = controls
  lightningRef.current = lightningNonce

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
          onBackend,
          onReadout,
          onThunder,
          onError,
        })
        runnerRef.current = runner
        onReady()
      } catch (e) {
        onError(e instanceof Error ? e.message : String(e))
      }
    })()

    return () => {
      cancelled = true
      runnerRef.current?.dispose()
      runnerRef.current = null
    }
  }, [forceWebGL, onBackend, onError, onReadout, onReady, onThunder])

  useEffect(() => {
    if (seasonRef.current !== controls.season) {
      seasonRef.current = controls.season
      runnerRef.current?.setSeason(controls.season)
    }
    runnerRef.current?.setControls({
      windMps: controls.windMps,
      precipPercent: controls.precipPercent,
      snowMode: controls.snowMode,
    })
    if (controls.stormFrontAutoplay) {
      runnerRef.current?.playStormFront(controls.stormFrontSeconds)
    } else if (controls.stormFrontActive) {
      runnerRef.current?.scrubStormFront(controls.stormFrontSeconds)
    } else {
      runnerRef.current?.clearStormFront()
    }
  }, [controls])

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