import { DomText, type DomSdf, type DomSdfStats } from 'ultra-text'
import { Color, NoToneMapping, PerspectiveCamera, Scene, SRGBColorSpace } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { WebGPURenderer } from 'three/webgpu'
import { FpsAccumulator } from '../lib/frame-ms.ts'
import { applyCameraFit } from '../lib/fit-camera.ts'
import { describeRenderPath, estimateDevicePxPerEm } from '../lib/render-path.ts'

export const SDF_BELOW_PX = 96
const PIXELS_PER_UNIT = 1

export async function prefersCpuAtlasForAdapter(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.gpu) return true
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) return true
  const info = adapter.info
  const desc = `${info?.description ?? ''} ${info?.device ?? ''} ${info?.vendor ?? ''}`
  if (/swiftshader|llvmpipe|lavapipe|software|google inc/i.test(desc)) return true
  // Playwright/automation + blank adapter strings usually means SwiftShader WebGPU.
  if (typeof navigator !== 'undefined' && 'webdriver' in navigator && navigator.webdriver) {
    return true
  }
  return false
}

export interface SceneTelemetry {
  fps: number
  msPerFrame: number
  stats: Readonly<DomSdfStats> | null
  renderHeadline: string
  renderDetail: string
  cameraDistance: number
  devicePxPerEm: number
  webgpuActive: boolean
  bootError: string | null
}

export interface UltraTextSceneHandle {
  ok: boolean
  dispose(): void
}

export interface RunSceneOptions {
  host: HTMLElement
  source: HTMLElement
  getFontSizeCssPx: () => number
  onTelemetry: (t: SceneTelemetry) => void
  onBootError: (message: string | null) => void
}

export async function runUltraTextScene(options: RunSceneOptions): Promise<UltraTextSceneHandle> {
  const { host, source, getFontSizeCssPx, onTelemetry, onBootError } = options
  const canvas = document.createElement('canvas')
  canvas.className = 'ultra-lab-canvas'
  host.replaceChildren(canvas)

  let disposed = false
  let animationId = 0
  const fpsAcc = new FpsAccumulator()

  const renderer = new WebGPURenderer({ canvas, antialias: true, alpha: false })
  renderer.setClearColor(0x0c1218, 1)
  const initialW = host.clientWidth || 640
  const initialH = host.clientHeight || 480
  renderer.setSize(initialW, initialH, false)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NoToneMapping
  await renderer.init()

  if (!(renderer.backend as { isWebGPUBackend?: boolean } | undefined)?.isWebGPUBackend) {
    onBootError('WebGPURenderer did not initialize a WebGPU backend.')
    return { ok: false, dispose: () => renderer.dispose() }
  }

  const scene = new Scene()
  scene.background = new Color(0x0c1218)

  const camera = new PerspectiveCamera(38, 1, 1, 50000)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.minDistance = 80
  controls.maxDistance = 8000

  let domText: DomSdf | null = null
  let lastFitW = 0
  let lastFitH = 0
  try {
    await document.fonts.ready
    const rect = source.getBoundingClientRect()
    if (rect.width < 8 || rect.height < 8) {
      throw new Error(
        `Capture source layout is zero (${rect.width}×${rect.height}px). Non-zero layout is required.`,
      )
    }
    const cpuAtlas = await prefersCpuAtlasForAdapter()
    const text = await DomText.create(renderer, source, {
      textBackend: cpuAtlas ? 'sdf' : 'auto',
      svg: true,
      colorGlyphs: 'emoji',
      slug: { fallback: 'sdf-glyphs', sdfBelowPx: SDF_BELOW_PX },
      windfoil: { fallback: 'sdf-glyphs', sdfBelowPx: SDF_BELOW_PX },
      pixelsPerUnit: PIXELS_PER_UNIT,
      motion: { enabled: false, mode: 'none' },
      castShadow: false,
      observe: true,
      quality: cpuAtlas ? 'standard' : 'high',
      atlasMode: cpuAtlas ? 'cpu' : 'auto',
      cpuWorker: true,
      // Light ink on dark UI: tone compensates sRGB→linear blending (see ultra-text README).
      tone: { backdrop: '#0c1218', strength: 1 },
      includeRootBackground: false,
      maxAtlasSize: 1024,
    })
    domText = text
    text.position.set(-text.width / 2, -text.height / 2, 0)
    scene.add(text)
    lastFitW = text.width
    lastFitH = text.height
    onBootError(null)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    onBootError(msg)
    return {
      ok: false,
      dispose: () => {
        disposed = true
        cancelAnimationFrame(animationId)
        controls.dispose()
        domText?.dispose?.()
        renderer.dispose()
      },
    }
  }

  const refitIfNeeded = () => {
    if (!domText) return
    const tw = domText.width
    const th = domText.height
    if (Math.abs(tw - lastFitW) < 2 && Math.abs(th - lastFitH) < 2) return
    lastFitW = tw
    lastFitH = th
    domText.position.set(-tw / 2, -th / 2, 0)
    applyCameraFit(camera, controls, 0, 0, tw, th, 1.48)
  }

  const resize = () => {
    const w = host.clientWidth || 640
    const h = host.clientHeight || 480
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (domText) {
      applyCameraFit(camera, controls, 0, 0, domText.width, domText.height, 1.48)
    }
  }
  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(host)

  const clock = { last: performance.now() }

  const frame = (now: number) => {
    if (disposed) return
    const dt = (now - clock.last) / 1000
    clock.last = now
    refitIfNeeded()
    controls.update()

    renderer.render(scene, camera)

    const stats = domText?.stats ?? null
    const dist = camera.position.distanceTo(controls.target)
    const devicePxPerEm = estimateDevicePxPerEm(
      getFontSizeCssPx(),
      1 / PIXELS_PER_UNIT,
      dist,
      (camera.fov * Math.PI) / 180,
      host.clientHeight || 480,
    )
    const path = stats
      ? describeRenderPath({
          textBackend: stats.textBackend,
          switchableGlyphs: stats.switchableGlyphs,
          colorGlyphs: stats.colorGlyphs,
          shapes: stats.shapes,
          devicePxPerEm,
          sdfBelowPx: SDF_BELOW_PX,
        })
      : { headline: '…', detail: 'waiting for stats' }

    const fpsTick = fpsAcc.tick(now, dt)
  if (fpsTick) {
      onTelemetry({
        fps: fpsTick.fps,
        msPerFrame: fpsTick.msPerFrame,
        stats,
        renderHeadline: path.headline,
        renderDetail: path.detail,
        cameraDistance: dist,
        devicePxPerEm,
        webgpuActive: true,
        bootError: null,
      })
    }

    animationId = requestAnimationFrame(frame)
  }
  animationId = requestAnimationFrame(frame)

  return {
    ok: true,
    dispose: () => {
      disposed = true
      cancelAnimationFrame(animationId)
      ro.disconnect()
      controls.dispose()
      domText?.dispose()
      renderer.dispose()
    },
  }
}