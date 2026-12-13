import { applyEffectsToLab, DEFAULT_EFFECTS, type EffectKey, type EffectToggleState, toggleEffect } from "@/lib/effect-toggles"
import { detectBackendFromRenderer, hostSupportsWebGpu, type BackendBadge } from "@/lib/backend"
import { toggleMuted } from "@/lib/audio-mute"
import { buildDemoUrl, type DemoQuery } from "@/lib/vendor-url"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

type VendorFx = {
  ready?: boolean
  renderer?: unknown
  LAB?: EffectToggleState & { muted?: boolean }
}

export function useStainedGlassLab() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const pollRef = useRef<number | null>(null)
  const [query, setQuery] = useState<DemoQuery>({})
  const [effects, setEffects] = useState<EffectToggleState>(DEFAULT_EFFECTS)
  const [muted, setMuted] = useState(false)
  const [backend, setBackend] = useState<BackendBadge>({
    label: "…",
    backend: "unknown",
    forced: false,
  })

  const iframeSrc = useMemo(() => buildDemoUrl(query), [query])
  const webGpuAvailable = useMemo(() => hostSupportsWebGpu(), [])

  const pushLabState = useCallback(() => {
    const fx = iframeRef.current?.contentWindow as (Window & { __fx?: VendorFx }) | null
    const lab = fx?.__fx?.LAB
    if (lab) applyEffectsToLab(lab, effects, muted)
  }, [effects, muted])

  useEffect(() => {
    pushLabState()
  }, [pushLabState, iframeSrc])

  useEffect(() => {
    return () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current)
    }
  }, [])

  const onIframeLoad = useCallback(() => {
    pushLabState()
    if (pollRef.current !== null) window.clearInterval(pollRef.current)
    pollRef.current = window.setInterval(() => {
      const win = iframeRef.current?.contentWindow as (Window & { __fx?: VendorFx }) | null
      const fx = win?.__fx
      if (fx?.ready && fx.renderer) {
        setBackend(detectBackendFromRenderer(fx.renderer, Boolean(query.webgl)))
      }
      const lab = fx?.LAB
      if (lab && lab.muted !== muted) setMuted(Boolean(lab.muted))
    }, 500)
  }, [muted, pushLabState, query.webgl])

  const flipEffect = useCallback((key: EffectKey) => {
    setEffects((prev) => toggleEffect(prev, key))
  }, [])

  const setForceWebgl = useCallback((force: boolean) => {
    setQuery((q) => ({ ...q, webgl: force || undefined }))
    setBackend({ label: "…", backend: "unknown", forced: false })
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((m) => toggleMuted(m))
  }, [])

  return {
    iframeRef,
    iframeSrc,
    effects,
    flipEffect,
    muted,
    toggleMute,
    backend,
    webGpuAvailable,
    forceWebgl: Boolean(query.webgl),
    setForceWebgl,
    onIframeLoad,
  }
}