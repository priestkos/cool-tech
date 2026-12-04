import { useEffect, useRef } from "react"
import { Gem } from "procedural-gems"
import { isSupported } from "procedural-gems/dom"
import {
  ACESFilmicToneMapping,
  AmbientLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import type { GemLabOptions } from "./types"

type Props = {
  options: GemLabOptions
  onGemReady?: (gem: Gem | null) => void
}

export function GemViewer({ options, onGemReady }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const gemRef = useRef<Gem | null>(null)
  const supported = isSupported()

  useEffect(() => {
    const host = hostRef.current
    if (!host || !supported) {
      onGemReady?.(null)
      return
    }

    const scene = new Scene()
    const camera = new PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(0, 0.15, 2.4)

    const renderer = new WebGLRenderer({ antialias: true, alpha: true })
    renderer.outputColorSpace = SRGBColorSpace
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.1
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    host.style.position = "relative"
    const canvasEl = renderer.domElement
    canvasEl.style.position = "absolute"
    canvasEl.style.inset = "0"
    canvasEl.style.width = "100%"
    canvasEl.style.height = "100%"
    canvasEl.style.display = "block"
    host.appendChild(canvasEl)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.minDistance = 1.2
    controls.maxDistance = 5
    controls.target.set(0, 0, 0)

    const gem = new Gem({
      species: options.species,
      shape: options.shape,
      seed: options.seed,
      environment: options.environment,
      hue: options.hue,
      fire: options.fire,
      glow: options.glow,
      quality: "high",
    })
    scene.add(gem)
    scene.add(new AmbientLight(0xffffff, 0.05))
    gemRef.current = gem
    onGemReady?.(gem)

    let frameId = 0
    const resize = () => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (width < 1 || height < 1) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    const tick = () => {
      controls.update()
      renderer.render(scene, camera)
      frameId = requestAnimationFrame(tick)
    }
    tick()

    return () => {
      cancelAnimationFrame(frameId)
      ro.disconnect()
      controls.dispose()
      gem.dispose()
      gemRef.current = null
      renderer.dispose()
      host.removeChild(renderer.domElement)
      onGemReady?.(null)
    }
  }, [onGemReady, supported])

  useEffect(() => {
    gemRef.current?.set({
      species: options.species,
      shape: options.shape,
      seed: options.seed,
      environment: options.environment,
      hue: options.hue,
      fire: options.fire,
      glow: options.glow,
    })
  }, [options])

  if (!supported) {
    return (
      <div
        className="flex min-h-[280px] w-full items-center justify-center rounded-lg border border-dashed border-destructive/50 bg-destructive/5 p-4 text-center text-sm text-destructive"
        role="alert"
      >
        WebGL2 is not available in this browser. The real gem shader cannot run here — no fallback
        rendering.
      </div>
    )
  }

  return (
    <div
      ref={hostRef}
      className="relative min-h-[280px] w-full flex-1 overflow-hidden rounded-lg border bg-gradient-to-b from-muted/40 to-background sm:min-h-[360px] lg:min-h-0"
      aria-label="Live refraction viewer: drag to orbit the gemstone"
      tabIndex={0}
    />
  )
}