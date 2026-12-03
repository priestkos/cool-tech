import { applySeaStatePreset } from "@/lib/apply-sea-preset"
import { SEA_STATE_PRESETS, type SeaStatePreset, VIEW_PRESETS } from "@/lib/presets"
import { buildVendorOceanUrl, type ViewQuery } from "@/lib/vendor-url"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

const SEA_BY_ID = new Map(SEA_STATE_PRESETS.map((p) => [p.id, p] as const))

export type BackendBadge =
  | { state: "checking" }
  | { state: "webgpu" | "webgl2"; label: string }
  | { state: "unsupported"; label: string; detail: string }

export function useOceanLab() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const pollRef = useRef<number | null>(null)
  const [view, setView] = useState<ViewQuery>({})
  const [activePresetId, setActivePresetId] = useState<string>("fresh-breeze")
  const [backend, setBackend] = useState<BackendBadge>({ state: "checking" })
  const iframeSrc = useMemo(() => buildVendorOceanUrl(view), [view])

  const hostCaps = useMemo(() => {
    const webgpu = typeof navigator !== "undefined" && Boolean(navigator.gpu)
    const webgl2 =
      typeof document !== "undefined" &&
      Boolean(document.createElement("canvas").getContext("webgl2"))
    return { webgpu, webgl2 }
  }, [])

  useEffect(() => {
    return () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current)
    }
  }, [])

  useEffect(() => {
    if (view.backend === "webgl2") {
      if (!hostCaps.webgl2) {
        setBackend({
          state: "unsupported",
          label: "WebGL2 unavailable",
          detail: "This browser cannot create a WebGL2 context. The iframe may fail to render.",
        })
      } else {
        setBackend({ state: "checking" })
      }
      return
    }
    if (!hostCaps.webgpu && !hostCaps.webgl2) {
      setBackend({
        state: "unsupported",
        label: "No GPU backend",
        detail: "Neither WebGPU nor WebGL2 is available in this browser.",
      })
    } else {
      setBackend({ state: "checking" })
    }
  }, [view.backend, hostCaps])

  const applyPreset = useCallback((preset: SeaStatePreset) => {
    setActivePresetId(preset.id)
    if (preset.view) setView(preset.view)
    const doc = iframeRef.current?.contentDocument
    if (doc) applySeaStatePreset(doc, preset)
  }, [])

  const loadView = useCallback((next: ViewQuery) => {
    setView(next)
    setBackend({ state: "checking" })
  }, [])

  const onIframeLoad = useCallback(() => {
    const preset = SEA_BY_ID.get(activePresetId)
    const doc = iframeRef.current?.contentDocument
    if (preset && doc) applySeaStatePreset(doc, preset)

    if (pollRef.current !== null) window.clearInterval(pollRef.current)
    pollRef.current = window.setInterval(() => {
      const frameDoc = iframeRef.current?.contentDocument
      const canvas = frameDoc?.querySelector("canvas")
      const reported = canvas?.dataset.backend
      if (reported === "webgpu") {
        setBackend({ state: "webgpu", label: "WebGPU" })
        return
      }
      if (reported === "webgl2") {
        setBackend({ state: "webgl2", label: "WebGL2" })
        return
      }
      const status = frameDoc?.querySelector("#status") as HTMLElement | null
      const statusText = status?.textContent?.trim() ?? ""
      if (
        status &&
        !status.hidden &&
        statusText &&
        !/^Preparing wave field/i.test(statusText)
      ) {
        setBackend({
          state: "unsupported",
          label: "Renderer error",
          detail: statusText,
        })
      }
    }, 400)
  }, [activePresetId])

  return {
    iframeRef,
    iframeSrc,
    view,
    viewPresets: VIEW_PRESETS,
    seaPresets: SEA_STATE_PRESETS,
    loadView,
    activePresetId,
    applyPreset,
    onIframeLoad,
    backend,
    hostCaps,
  }
}