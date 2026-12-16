import { useCallback, useEffect, useRef, useState } from "react"
import type { FlowModeId, OfficialTemplate } from "./constants"

const ENGINE_SRC = `${import.meta.env.BASE_URL ?? "/"}excaliflow/index.html`

export function useExcaliflowFrame() {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)

  const withFrame = useCallback((fn: (doc: Document) => void) => {
    const doc = frameRef.current?.contentDocument
    if (!doc) return
    fn(doc)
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

  const loadTemplate = useCallback(
    (name: OfficialTemplate) => {
      clickSelector(`button[data-template="${CSS.escape(name)}"]`)
    },
    [clickSelector],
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

  const addCanvasTab = useCallback(() => clickSelector("#addCanvasTabBtn"), [clickSelector])
  const forkCanvas = useCallback(() => clickSelector("#forkCanvasTabBtn"), [clickSelector])
  const prevCanvas = useCallback(() => clickSelector("#prevCanvasBtn"), [clickSelector])
  const nextCanvas = useCallback(() => clickSelector("#nextCanvasBtn"), [clickSelector])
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
    loadTemplate,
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