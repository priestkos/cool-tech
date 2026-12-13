import { createElement, useEffect, useRef } from "react"
import type { ImgAutoParallaxElement } from "img-auto-parallax"

export type ParallaxStageOptions = {
  src: string
  alt: string
  trigger: string
  strength: number
  focusBlur: number
  showDepth: boolean
  srcDepth?: string | null
  model?: string | null
  renderer?: "auto" | "webgpu" | "webgl" | "static"
  layer?: "image" | "foreground" | "flat" | "background"
  onStats?: (el: ImgAutoParallaxElement) => void
}

export function ParallaxStage({
  options,
  className,
}: {
  options: ParallaxStageOptions
  className?: string
}) {
  const ref = useRef<ImgAutoParallaxElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.trigger = options.trigger
    el.strength = options.strength
    el.focusBlur = options.focusBlur
    el.view = options.showDepth ? "depth" : "image"
    if (options.renderer) el.renderer = options.renderer
    if (options.layer) el.layer = options.layer
    if (options.srcDepth !== undefined) el.srcDepth = options.srcDepth
    if (options.model) el.model = options.model
  }, [options])

  useEffect(() => {
    if (!options.onStats) return
    const el = ref.current
    if (!el) return
  const tick = () => options.onStats?.(el)
    tick()
    const id = window.setInterval(tick, 400)
    const onReady = () => tick()
    el.addEventListener("parallax-ready", onReady)
    return () => {
      window.clearInterval(id)
      el.removeEventListener("parallax-ready", onReady)
    }
  }, [options.onStats, options.src])

  return createElement("img-auto-parallax", {
    ref,
    className,
    src: options.src,
    alt: options.alt,
    trigger: options.trigger,
    strength: String(options.strength),
    "focus-blur": String(options.focusBlur),
    view: options.showDepth ? "depth" : "image",
    ...(options.srcDepth ? { "src-depth": options.srcDepth } : {}),
    ...(options.model ? { model: options.model } : {}),
    ...(options.renderer ? { renderer: options.renderer } : {}),
    ...(options.layer ? { layer: options.layer } : {}),
  })
}