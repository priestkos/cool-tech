import { useEffect, useRef } from "react"
import {
  applyRecreationInput,
  createRecreationScene,
} from "@/lib/recreation-scene"
import { recreationStateAtTime } from "@/lib/timeline"
import type { LabFixture } from "@/lib/fixture-loader"

export function RecreationCanvas({ fixture, time }: { fixture: LabFixture; time: number }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = hostRef.current
    if (!canvas || !host) return
    const scene = createRecreationScene(canvas)
    const ro = new ResizeObserver(() => {
      scene.resize(host.clientWidth, host.clientHeight)
    })
    ro.observe(host)
    scene.resize(host.clientWidth, host.clientHeight)
    let frame = 0
    const render = () => {
      const state = recreationStateAtTime(fixture.inputs, time)
      applyRecreationInput(scene.player, state.x, state.jump, time)
      scene.renderer.render(scene.scene, scene.camera)
      frame = requestAnimationFrame(render)
    }
    render()
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      scene.dispose()
    }
  }, [fixture.inputs, time])

  return (
    <div ref={hostRef} className="h-48 w-full overflow-hidden rounded-lg border border-border md:h-56">
      <canvas ref={canvasRef} className="h-full w-full" aria-label="Three.js recreation replay" />
    </div>
  )
}