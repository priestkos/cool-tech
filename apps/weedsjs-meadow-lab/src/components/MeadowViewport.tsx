import { useEffect, useRef, useState } from 'react'
import type { MeadowLabState } from '@/lib/meadow-lab-state'
import { stepBallMotion, defaultBallMotion } from '@/lib/ball-motion'

type Runner = Awaited<ReturnType<typeof import('@/meadow/runner.js').createMeadowRunner>>

type Props = {
  state: MeadowLabState
  forceWebGL: boolean
  rollingBall: boolean
  onBackend: (label: string) => void
  onStats: (stats: { triangles: number; instances: number }) => void
  onError: (message: string) => void
}

export function MeadowViewport({
  state,
  forceWebGL,
  rollingBall,
  onBackend,
  onStats,
  onError,
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const runnerRef = useRef<Runner | null>(null)
  const stateRef = useRef(state)
  const rollingRef = useRef(rollingBall)
  const [ready, setReady] = useState(false)

  stateRef.current = state
  rollingRef.current = rollingBall

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let cancelled = false
    let raf = 0
    const ball = defaultBallMotion()

    ;(async () => {
      const { createMeadowRunner } = await import('@/meadow/runner.js')
      if (cancelled) return
      try {
        const runner = await createMeadowRunner(mount, {
          forceWebGL,
          onBackend,
          onError,
          onStats: (s) => {
            const stats = s as { triangles: number; instances: number }
            onStats({ triangles: stats.triangles, instances: stats.instances })
          },
        })
        runnerRef.current = runner
        runner.setState(stateRef.current)
        setReady(true)

        let last = performance.now()
        const tick = (t: number) => {
          raf = requestAnimationFrame(tick)
          const dt = Math.min(0.05, (t - last) / 1000)
          last = t
          if (!runnerRef.current) return
          const next = stepBallMotion(ball, dt, { rolling: rollingRef.current, dragTo: null })
          Object.assign(ball, next)
          runnerRef.current.setState({
            ...stateRef.current,
            ballX: ball.x,
            ballZ: ball.z,
            ballStrength: ball.strength,
          })
        }
        raf = requestAnimationFrame(tick)
      } catch (e) {
        onError(e instanceof Error ? e.message : String(e))
      }
    })()

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      runnerRef.current?.dispose()
      runnerRef.current = null
      setReady(false)
    }
  }, [forceWebGL, onBackend, onError, onStats])

  useEffect(() => {
    if (!runnerRef.current || !ready) return
    runnerRef.current.setState(state)
    runnerRef.current.setLod(state.lod)
  }, [state, ready])

  return (
    <div
      ref={mountRef}
      className="relative h-full min-h-[280px] w-full flex-1 overflow-hidden rounded-lg border bg-slate-950"
      data-testid="meadow-viewport"
    />
  )
}