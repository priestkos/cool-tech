import { useEffect, useRef, useState } from "react"
import type { EngineStats, RenderBackend, CameraMode } from "@/features/splat/splat-engine"
import { SplatLabEngine } from "@/features/splat/splat-engine"
import type { BundledSceneId } from "@/lib/scenes"

export type SplatViewportHandle = {
  loadBundled: (id: BundledSceneId) => Promise<void>
  loadUserFile: (file: File) => Promise<void>
  setBackend: (backend: RenderBackend) => Promise<void>
  setCameraMode: (mode: CameraMode) => void
  screenshotPng: () => string | null
}

type Props = {
  onReady: (handle: SplatViewportHandle) => void
  onStats: (stats: EngineStats) => void
  onSceneLabel: (label: string) => void
  onError: (message: string) => void
}

export function SplatViewport({ onReady, onStats, onSceneLabel, onError }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<SplatLabEngine | null>(null)
  const [, setBooted] = useState(false)
  const callbacksRef = useRef({ onStats, onSceneLabel, onError, onReady })
  callbacksRef.current = { onStats, onSceneLabel, onError, onReady }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const engine = new SplatLabEngine(canvas, {
      onStats: (stats) => callbacksRef.current.onStats(stats),
      onSceneLabel: (label) => callbacksRef.current.onSceneLabel(label),
      onError: (message) => callbacksRef.current.onError(message),
    })
    engineRef.current = engine
    void engine.init().then(async () => {
      await engine.loadBundled("orbital-ply")
      setBooted(true)
      callbacksRef.current.onReady({
        loadBundled: (id) => engine.loadBundled(id),
        loadUserFile: (file) => engine.loadUserFile(file),
        setBackend: (backend) => engine.setBackend(backend),
        setCameraMode: (mode) => engine.setCameraMode(mode),
        screenshotPng: () => engine.screenshotPng(),
      })
    })
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="block h-full min-h-[280px] w-full touch-none bg-[#0c1018]"
      aria-label="Gaussian splat viewport"
    />
  )
}