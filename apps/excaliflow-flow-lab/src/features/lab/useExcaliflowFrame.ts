import { useCallback, useEffect, useRef, useState } from "react"
import type { FlowModeId } from "./constants"

const ENGINE_SRC = `${import.meta.env.BASE_URL ?? "/"}excaliflow/index.html`

type EngineWindow = Window & {
  stepCanvasTab?: (delta: number) => void
}

export function useExcaliflowFrame() {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)

  const withFrame = useCallback((fn: (doc: Document, win: EngineWindow) => void) => {
    const iframe = frameRef.current
    const doc = iframe?.contentDocument
    const win = iframe?.contentWindow as EngineWindow | null
    if (!doc || !win) return
    fn(doc, win)
  }, [])

  const clickSelector = useCallback(
    (selector: string) => {
      withFrame((doc) => {
        const el = doc.querySelector(selector) as HTMLElement | null
        el?.click()
      })
    },
    [withFrame],
  )

  const setFlowMode = useCallback(
    (mode: FlowModeId) => {
      clickSelector(`#flowModeGrid button[data-flow-mode="${mode}"]`)
    },
    [clickSelector],
  )

  const setFlowSpeed = useCallback(
    (speed: string) => {
      clickSelector(`#flowSpeedRow button[data-flow-speed="${speed}"]`)
    },
    [clickSelector],
  )

  const addCanvasTab = useCallback(() => clickSelector("#bottomAddTabBtn"), [clickSelector])
  const forkCanvas = useCallback(() => clickSelector("#bottomForkTabBtn"), [clickSelector])

  const stepCanvasTab = useCallback(
    (delta: number) => {
      withFrame((_doc, win) => {
        win.stepCanvasTab?.(delta)
      })
    },
    [withFrame],
  )

  const prevCanvas = useCallback(() => stepCanvasTab(-1), [stepCanvasTab])
  const nextCanvas = useCallback(() => stepCanvasTab(1), [stepCanvasTab])

  const exportPng = useCallback(() => clickSelector("#btnSavePng"), [clickSelector])
  const recordWebm = useCallback(() => {
    withFrame((doc) => {
      const recordBtn = doc.querySelector("#btnRecordVideo") as HTMLElement | null
      const menuBtn = doc.querySelector("#exportMenuBtn") as HTMLElement | null
      menuBtn?.click()
      recordBtn?.click()
    })
  }, [withFrame])

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const onLoad = () => setReady(true)
    frame.addEventListener("load", onLoad)
    return () => frame.removeEventListener("load", onLoad)
  }, [])

  return {
    frameRef,
    engineSrc: ENGINE_SRC,
    ready,
    setFlowMode,
    setFlowSpeed,
    addCanvasTab,
    forkCanvas,
    prevCanvas,
    nextCanvas,
    exportPng,
    recordWebm,
  }
}