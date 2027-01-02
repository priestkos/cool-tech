import { useCallback, useEffect, useRef, useState } from "react"
import { createTracker } from "@vendor-air/gpu.js"
import { AirEngine, type LabMode } from "@/lib/air/engine"
import type { ColorMapId } from "@/lib/air/colormaps"

export type WebGpuState = "checking" | "ready" | "unavailable"

export function useAirLab() {
  const fieldRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const engineRef = useRef<AirEngine | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef(0)

  const [webGpu, setWebGpu] = useState<WebGpuState>("checking")
  const [mode, setMode] = useState<LabMode>("mock")
  const [status, setStatus] = useState("Starting…")
  const [paused, setPaused] = useState(false)
  const [gain, setGain] = useState(100)
  const [dotScale, setDotScale] = useState(3)
  const [colorMap, setColorMap] = useState<ColorMapId>("gray")
  const [ready, setReady] = useState(false)

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    const video = videoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
    }
  }, [])

  const applyOpts = useCallback(() => {
    engineRef.current?.setOptions({ gain, dotScale, colorMap })
  }, [gain, dotScale, colorMap])

  useEffect(() => {
    applyOpts()
  }, [applyOpts])

  useEffect(() => {
    const field = fieldRef.current
    const video = videoRef.current
    if (!field || !video) return

    let cancelled = false

    void (async () => {
      try {
        const tracker = await createTracker(640, 360)
        if (cancelled) return
        setWebGpu("ready")
        const engine = new AirEngine(field, video, tracker, { gain, dotScale, colorMap })
        engineRef.current = engine
        engine.enterMock()
        setMode("mock")
        setStatus(engine.status)

        const loop = (now: number) => {
          const eng = engineRef.current
          if (eng) {
            void eng.tick(now).then(() => {
              setStatus(eng.status)
            })
          }
          rafRef.current = requestAnimationFrame(loop)
        }
        rafRef.current = requestAnimationFrame(loop)
        setReady(true)
        ;(window as Window & { __airSchlierenLab?: { ready: boolean } }).__airSchlierenLab = {
          ready: true,
        }
      } catch {
        if (cancelled) return
        setWebGpu("unavailable")
        const engine = new AirEngine(field, video, null, { gain, dotScale, colorMap })
        engineRef.current = engine
        engine.enterMock()
        setMode("mock")
        setStatus("WebGPU unavailable — showing mock dot plume without GPU tracking.")
        const loop = (now: number) => {
          const eng = engineRef.current
          if (eng) void eng.tick(now)
          rafRef.current = requestAnimationFrame(loop)
        }
        rafRef.current = requestAnimationFrame(loop)
        setReady(true)
        ;(window as Window & { __airSchlierenLab?: { ready: boolean } }).__airSchlierenLab = {
          ready: true,
        }
      }
    })()

    return () => {
      cancelled = true
      cancelAnimationFrame(rafRef.current)
      stopCamera()
    }
  }, [stopCamera])

  const enterMock = useCallback(() => {
    stopCamera()
    const engine = engineRef.current
    if (!engine) return
    engine.enterMock()
    setMode("mock")
    setPaused(false)
    setStatus(engine.status)
  }, [stopCamera])

  const startCamera = useCallback(async () => {
    const engine = engineRef.current
    const video = videoRef.current
    if (!engine || !video) return
    if (webGpu !== "ready") {
      setStatus("WebGPU is required for live schlieren. Try Chrome or Edge over HTTPS or localhost.")
      return
    }
    setStatus("Allow camera access when your browser asks…")
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera needs a secure context (https or localhost).")
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: { ideal: "environment" } },
      })
      stopCamera()
      streamRef.current = stream
      engine.enterCamera()
      setMode("camera")
      video.srcObject = stream
      await video.play()
      setStatus(
        "Point the webcam at a dot screen (or this page’s mock dots on another display), then tap Calibrate still air.",
      )
    } catch (e) {
      const name = e instanceof DOMException ? e.name : ""
      const messages: Record<string, string> = {
        NotAllowedError:
          "Camera blocked. Allow camera access for this site in browser and system settings.",
        NotFoundError: "No camera found.",
        NotReadableError: "Another app is using the camera.",
      }
      setStatus(messages[name] ?? (e instanceof Error ? e.message : "Camera failed to start."))
      enterMock()
    }
  }, [enterMock, stopCamera, webGpu])

  const calibrateStillAir = useCallback(() => {
    const engine = engineRef.current
    const video = videoRef.current
    if (!engine || !video || mode !== "camera") return
    const frame = engine.sampleVideoFrame()
    engine.setReference(frame)
    engine.status = "Calibrated. Warm air shows as light and dark bands."
    setStatus(engine.status)
  }, [mode])

  const togglePause = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    engine.paused = !engine.paused
    setPaused(engine.paused)
    if (mode === "camera" && videoRef.current) {
      if (engine.paused) void videoRef.current.pause()
      else void videoRef.current.play().catch(() => undefined)
    }
  }, [mode])

  const exportSnapshot = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    const url = engine.snapshot()
    const a = document.createElement("a")
    a.href = url
    a.download = `air-schlieren-${new Date().toISOString().replaceAll(":", "-")}.png`
    a.click()
  }, [])

  return {
    fieldRef,
    videoRef,
    webGpu,
    mode,
    status,
    paused,
    gain,
    setGain,
    dotScale,
    setDotScale,
    colorMap,
    setColorMap,
    ready,
    enterMock,
    startCamera,
    calibrateStillAir,
    togglePause,
    exportSnapshot,
  }
}