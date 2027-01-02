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
  const optsRef = useRef({ gain: 100, dotScale: 3, colorMap: "gray" as ColorMapId })
  const cameraGenRef = useRef(0)
  const pinStatusRef = useRef(false)

  const [webGpu, setWebGpu] = useState<WebGpuState>("checking")
  const [mode, setMode] = useState<LabMode>("mock")
  const [status, setStatus] = useState("Starting…")
  const [paused, setPaused] = useState(false)
  const [gain, setGain] = useState(100)
  const [dotScale, setDotScale] = useState(3)
  const [colorMap, setColorMap] = useState<ColorMapId>("gray")
  const [ready, setReady] = useState(false)

  const pushStatus = useCallback((message: string, pin = false) => {
    pinStatusRef.current = pin
    setStatus(message)
  }, [])

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    const video = videoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
    }
  }, [])

  useEffect(() => {
    optsRef.current = { gain, dotScale, colorMap }
    engineRef.current?.setOptions({ gain, dotScale, colorMap })
  }, [gain, dotScale, colorMap])

  useEffect(() => {
    const field = fieldRef.current
    const video = videoRef.current
    if (!field || !video) return

    let cancelled = false

    const startLoop = () => {
      const loop = (now: number) => {
        const eng = engineRef.current
        if (eng) {
          void eng.tick(now).then(() => {
            if (!pinStatusRef.current) setStatus(eng.status)
          })
        }
        rafRef.current = requestAnimationFrame(loop)
      }
      rafRef.current = requestAnimationFrame(loop)
    }

    void (async () => {
      const initialOpts = optsRef.current
      try {
        const tracker = await createTracker(640, 360)
        if (cancelled) return
        setWebGpu("ready")
        const engine = new AirEngine(field, video, tracker, initialOpts)
        engineRef.current = engine
        engine.enterMock()
        setMode("mock")
        pinStatusRef.current = false
        setStatus(engine.status)
        startLoop()
        setReady(true)
        ;(window as Window & { __airSchlierenLab?: { ready: boolean } }).__airSchlierenLab = {
          ready: true,
        }
      } catch {
        if (cancelled) return
        setWebGpu("unavailable")
        const engine = new AirEngine(field, video, null, initialOpts)
        engineRef.current = engine
        engine.enterMock()
        setMode("mock")
        pushStatus("WebGPU unavailable — showing mock dot plume without GPU tracking.", true)
        startLoop()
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
  }, [pushStatus, stopCamera])

  const enterMock = useCallback(() => {
    cameraGenRef.current++
    stopCamera()
    const engine = engineRef.current
    if (!engine) return
    engine.enterMock()
    setMode("mock")
    setPaused(false)
    pinStatusRef.current = false
    setStatus(engine.status)
  }, [stopCamera])

  const startCamera = useCallback(async () => {
    const engine = engineRef.current
    const video = videoRef.current
    if (!engine || !video) return
    if (webGpu !== "ready") {
      pushStatus("WebGPU is required for live schlieren. Try Chrome or Edge over HTTPS or localhost.", true)
      return
    }
    const gen = ++cameraGenRef.current
    pushStatus("Allow camera access when your browser asks…", true)
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera needs a secure context (https or localhost).")
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: { ideal: "environment" },
        },
      })
      if (gen !== cameraGenRef.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      stopCamera()
      streamRef.current = stream
      engine.enterCamera()
      setMode("camera")
      engine.setPaused(false)
      setPaused(false)
      video.srcObject = stream
      await video.play()
      if (gen !== cameraGenRef.current) return
      const liveHint =
        "Point the webcam at a dot screen (or this page’s mock dots on another display), then tap Calibrate still air."
      engine.status = liveHint
      pushStatus(liveHint, true)
    } catch (e) {
      if (gen !== cameraGenRef.current) return
      const name = e instanceof DOMException ? e.name : ""
      const messages: Record<string, string> = {
        NotAllowedError:
          "Camera blocked. Allow camera access for this site in browser and system settings.",
        NotFoundError: "No camera found.",
        NotReadableError: "Another app is using the camera.",
      }
      const msg = messages[name] ?? (e instanceof Error ? e.message : "Camera failed to start.")
      stopCamera()
      engine.enterMock()
      setMode("mock")
      setPaused(false)
      pushStatus(msg, true)
    }
  }, [pushStatus, stopCamera, webGpu])

  const calibrateStillAir = useCallback(() => {
    const engine = engineRef.current
    const video = videoRef.current
    if (!engine || !video || mode !== "camera") return
    if (video.readyState < 2 || video.videoWidth < 2) {
      pushStatus("Wait for the camera picture to appear, then calibrate again.", true)
      return
    }
    const frame = engine.sampleVideoFrame()
    if (!frame) {
      pushStatus("Camera dimensions not ready yet. Try again in a moment.", true)
      return
    }
    engine.setReference(frame)
    const msg = "Calibrated. Warm air shows as light and dark bands."
    engine.status = msg
    pushStatus(msg, true)
  }, [mode, pushStatus])

  const togglePause = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    engine.setPaused(!engine.paused)
    setPaused(engine.paused)
    // Keep pinned live instructions while calibrating; mock status may still sit on engine.status.
    if (mode !== "camera") pinStatusRef.current = false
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