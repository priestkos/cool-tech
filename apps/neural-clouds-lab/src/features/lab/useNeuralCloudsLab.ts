import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { duration, shots, NeuralCloudEngine } from "@/features/lab/neural-cloud-engine"
import type { LightingMode, LabTelemetry } from "@/lib/neural-clouds/types"
import { SUN_ANGLE_PRESETS, type SunPresetId } from "@/lib/neural-clouds/sun-presets"

const initialTelemetry: LabTelemetry = {
  time: 0,
  duration,
  playing: true,
  loop: false,
  lightingMode: "tour",
  compareSplit: 0,
  manualCompare: false,
  shotName: shots[0].name,
  fps: null,
  renderWidth: 0,
  renderHeight: 0,
  status: "loading",
  errorMessage: null,
}

export function useNeuralCloudsLab() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<NeuralCloudEngine | null>(null)
  const [telemetry, setTelemetry] = useState<LabTelemetry>(initialTelemetry)

  const pushTelemetry = useCallback((partial: Partial<LabTelemetry>) => {
    setTelemetry((prev) => ({ ...prev, ...partial }))
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new NeuralCloudEngine(canvas, {
      onTelemetry: ({ time, shotName, fps, renderWidth, renderHeight, compareSplit }) => {
        setTelemetry((prev) => ({
          ...prev,
          time,
          shotName,
          fps,
          renderWidth,
          renderHeight,
          compareSplit,
        }))
      },
    })
    engineRef.current = engine

    void engine
      .start()
      .then(() => {
        pushTelemetry({ status: "ready", errorMessage: null })
        window.__neuralCloudsLab = {
          ready: true,
          version: "d330d018",
        }
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "WebGL initialization failed"
        pushTelemetry({ status: "error", errorMessage: message, playing: false })
        window.__neuralCloudsLab = { ready: false, error: message }
      })

    const onResize = () => {
      engine.setOptions({})
    }
    window.addEventListener("resize", onResize)

    return () => {
      window.removeEventListener("resize", onResize)
      engine.stop()
      engineRef.current = null
    }
  }, [pushTelemetry])

  const syncEngineOptions = useCallback(
    (patch: {
      lightingMode?: LightingMode
      manualCompare?: number | null
      suppressWipe?: boolean
    }) => {
      engineRef.current?.setOptions(patch)
    },
    [],
  )

  const setPlaying = useCallback(
    (playing: boolean) => {
      engineRef.current?.setPlaying(playing)
      pushTelemetry({ playing })
    },
    [pushTelemetry],
  )

  const togglePlay = useCallback(() => {
    setPlaying(!telemetry.playing)
  }, [setPlaying, telemetry.playing])

  const setLoop = useCallback(
    (loop: boolean) => {
      engineRef.current?.setLoop(loop)
      pushTelemetry({ loop })
    },
    [pushTelemetry],
  )

  const setTime = useCallback(
    (time: number) => {
      engineRef.current?.setTime(time)
      pushTelemetry({ time })
    },
    [pushTelemetry],
  )

  const onScrubStart = useCallback(() => {
    engineRef.current?.setSeeking(true)
    engineRef.current?.setPlaying(false)
    pushTelemetry({ playing: false })
  }, [pushTelemetry])

  const onScrub = useCallback(
    (time: number) => {
      setTime(time)
    },
    [setTime],
  )

  const onScrubEnd = useCallback(() => {
    engineRef.current?.setSeeking(false)
  }, [])

  const setLightingMode = useCallback(
    (lightingMode: LightingMode) => {
      syncEngineOptions({ lightingMode, manualCompare: null, suppressWipe: false })
      pushTelemetry({
        lightingMode,
        manualCompare: false,
        compareSplit: lightingMode === "direct" ? 1 : lightingMode === "neural" ? 0 : 0,
      })
    },
    [pushTelemetry, syncEngineOptions],
  )

  const setCompareSplit = useCallback(
    (percent: number) => {
      const value = Math.min(0.965, Math.max(0.035, percent / 100))
      syncEngineOptions({ manualCompare: value, suppressWipe: true })
      pushTelemetry({ manualCompare: true, compareSplit: value })
    },
    [pushTelemetry, syncEngineOptions],
  )

  const applySunPreset = useCallback(
    (id: SunPresetId) => {
      const preset = SUN_ANGLE_PRESETS.find((p) => p.id === id)
      if (!preset) return
      setTime(preset.time)
      engineRef.current?.setPlaying(false)
      if ("enableTourWipe" in preset && preset.enableTourWipe) {
        setLightingMode("tour")
      }
      pushTelemetry({ playing: false })
    },
    [pushTelemetry, setLightingMode, setTime],
  )

  const replayFromStart = useCallback(() => {
    setTime(0)
    setPlaying(true)
    syncEngineOptions({ manualCompare: null, suppressWipe: false })
    pushTelemetry({ manualCompare: false, lightingMode: "tour" })
  }, [pushTelemetry, setPlaying, setTime, syncEngineOptions])

  const formatClock = useMemo(() => {
    const m = Math.floor(telemetry.time / 60)
    const s = Math.floor(telemetry.time % 60)
    return `${m}:${String(s).padStart(2, "0")}`
  }, [telemetry.time])

  return {
    canvasRef,
    telemetry,
    formatClock,
    togglePlay,
    setPlaying,
    setLoop,
    onScrubStart,
    onScrub,
    onScrubEnd,
    setLightingMode,
    setCompareSplit,
    applySunPreset,
    replayFromStart,
    shots,
    duration,
    sunPresets: SUN_ANGLE_PRESETS,
  }
}

declare global {
  interface Window {
    __neuralCloudsLab?: { ready: boolean; version?: string; error?: string }
  }
}