import {
  GaussianSplatRenderer,
  RadStreamScheduler,
  SplatMesh,
  type RadStreamStats,
} from "gaussian-splat-lite"
import * as THREE from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { WebGPURenderer } from "three/webgpu"
import { detectSplatFileType } from "@/lib/file-types"
import type { BundledSceneId } from "@/lib/scenes"
import { getBundledScene } from "@/lib/scenes"

export type RenderBackend = "webgpu" | "webgl2"
export type CameraMode = "orbit" | "fly"

export type EngineStats = {
  fps: number
  splatCount: number
  backendLabel: string
  webgpuAvailable: boolean
  usingWebgpu: boolean
  isolated: boolean
  stream: RadStreamStats | null
}

type LoadRequest =
  | { kind: "bundled"; id: BundledSceneId }
  | { kind: "file"; file: File; objectUrl: string }

export type SplatEngineCallbacks = {
  onStats?: (stats: EngineStats) => void
  onSceneLabel?: (label: string) => void
  onError?: (message: string) => void
}

const FLY_SPEED = 2.2

export class SplatLabEngine {
  private readonly canvas: HTMLCanvasElement
  private readonly callbacks: SplatEngineCallbacks
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(55, 1, 0.05, 500)
  private renderer: WebGPURenderer | null = null
  private splatRenderer: GaussianSplatRenderer | null = null
  private controls: OrbitControls | null = null
  private mesh: SplatMesh | null = null
  private streaming: RadStreamScheduler | null = null
  private backend: RenderBackend = "webgpu"
  private cameraMode: CameraMode = "orbit"
  private objectUrl: string | null = null
  private disposed = false
  private initPromise: Promise<void> | null = null
  private loadGeneration = 0
  private lastBundledId: BundledSceneId | null = null
  private lastUserFile: File | null = null
  private readonly keys = new Set<string>()
  private fpsFrames = 0
  private fpsLast = performance.now()
  private fpsValue = 0
  private resizeObserver: ResizeObserver | null = null
  private webgpuUsable = false
  private actualRendererBackend: RenderBackend = "webgl2"

  constructor(canvas: HTMLCanvasElement, callbacks: SplatEngineCallbacks = {}) {
    this.canvas = canvas
    this.callbacks = callbacks
    this.scene.background = new THREE.Color(0x0c1018)
    this.camera.position.set(0, 0.2, 2.4)
    window.addEventListener("keydown", this.onKeyDown)
    window.addEventListener("keyup", this.onKeyUp)
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise
    this.initPromise = (async () => {
      await this.refreshWebGpuUsable()
      await this.rebuildRenderer()
    })()
    return this.initPromise
  }

  private async refreshWebGpuUsable(): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.gpu) {
      this.webgpuUsable = false
      return
    }
    try {
      const adapter = await navigator.gpu.requestAdapter()
      this.webgpuUsable = adapter !== null
    } catch {
      this.webgpuUsable = false
    }
  }

  get webgpuAvailable(): boolean {
    return this.webgpuUsable
  }

  async setBackend(backend: RenderBackend): Promise<void> {
    if (backend === "webgpu" && !this.webgpuAvailable) {
      this.callbacks.onError?.("WebGPU is not available in this browser; using WebGL2.")
      backend = "webgl2"
    }
    if (backend === this.backend && this.renderer) return
    this.backend = backend
    await this.rebuildRenderer()
    await this.reloadCurrentScene()
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode
    if (this.controls) {
      this.controls.enableRotate = mode === "orbit"
      this.controls.enablePan = true
    }
  }

  async loadBundled(id: BundledSceneId): Promise<void> {
    const sceneInfo = getBundledScene(id)
    if (!sceneInfo) return
    await this.loadScene({
      kind: "bundled",
      id,
    })
    this.callbacks.onSceneLabel?.(sceneInfo.title)
  }

  async loadUserFile(file: File): Promise<void> {
    const type = detectSplatFileType(file.name)
    if (!type) {
      this.callbacks.onError?.(`Unsupported file type: ${file.name}`)
      return
    }
    const objectUrl = URL.createObjectURL(file)
    await this.loadScene({ kind: "file", file, objectUrl })
    this.callbacks.onSceneLabel?.(file.name)
  }

  screenshotPng(): string | null {
    try {
      if (this.renderer) {
        this.renderer.render(this.scene, this.camera)
      }
      return this.canvas.toDataURL("image/png")
    } catch {
      return null
    }
  }

  dispose(): void {
    this.disposed = true
    window.removeEventListener("keydown", this.onKeyDown)
    window.removeEventListener("keyup", this.onKeyUp)
    this.resizeObserver?.disconnect()
    this.teardownSceneContent()
    this.controls?.dispose()
    this.splatRenderer?.dispose()
    this.renderer?.dispose()
    this.renderer = null
  }

  private onKeyDown = (event: KeyboardEvent) => {
    this.keys.add(event.code)
  }

  private onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code)
  }

  private async reloadCurrentScene(): Promise<void> {
    if (this.lastBundledId) {
      await this.loadBundled(this.lastBundledId)
      return
    }
    if (this.lastUserFile) {
      await this.loadUserFile(this.lastUserFile)
    }
  }

  private async rebuildRenderer(): Promise<void> {
    this.teardownSceneContent()
    this.splatRenderer?.dispose()
    this.controls?.dispose()
    this.renderer?.dispose()

    const forceWebGL = this.backend === "webgl2"
    const renderer = new WebGPURenderer({
      canvas: this.canvas,
      antialias: false,
      forceWebGL,
    })
    await renderer.init()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer = renderer
    this.actualRendererBackend =
      forceWebGL || !this.webgpuUsable ? "webgl2" : "webgpu"

    const splatRenderer = new GaussianSplatRenderer({ renderer })
    this.scene.add(splatRenderer)
    this.splatRenderer = splatRenderer

    const controls = new OrbitControls(this.camera, this.canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.target.set(0, 0, 0)
    this.controls = controls
    this.setCameraMode(this.cameraMode)

    this.resize()
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas)

    renderer.setAnimationLoop(() => this.frame())
  }

  private resize(): void {
    if (!this.renderer) return
    const parent = this.canvas.parentElement
    const width = parent?.clientWidth ?? this.canvas.clientWidth
    const height = parent?.clientHeight ?? this.canvas.clientHeight
    if (width < 1 || height < 1) return
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    if (this.streaming) {
      this.streaming.setResolutionFromRenderer(this.camera, this.renderer)
    }
  }

  private frame(): void {
    if (this.disposed || !this.renderer || !this.splatRenderer) return
    this.applyFlyMovement()
    this.controls?.update()
    if (this.streaming) {
      this.streaming.update()
    }
    this.renderer.render(this.scene, this.camera)
    this.trackFps()
    this.callbacks.onStats?.(this.collectStats())
  }

  private applyFlyMovement(): void {
    if (this.cameraMode !== "fly") return
    const move = new THREE.Vector3()
    if (this.keys.has("KeyW")) move.z -= 1
    if (this.keys.has("KeyS")) move.z += 1
    if (this.keys.has("KeyA")) move.x -= 1
    if (this.keys.has("KeyD")) move.x += 1
    if (this.keys.has("KeyQ")) move.y -= 1
    if (this.keys.has("KeyE")) move.y += 1
    if (move.lengthSq() === 0) return
    move.normalize().multiplyScalar(FLY_SPEED * 0.016)
    move.applyQuaternion(this.camera.quaternion)
    this.camera.position.add(move)
    if (this.controls) {
      this.controls.target.add(move)
    }
  }

  private trackFps(): void {
    this.fpsFrames += 1
    const now = performance.now()
    if (now - this.fpsLast >= 500) {
      this.fpsValue = Math.round((this.fpsFrames * 1000) / (now - this.fpsLast))
      this.fpsFrames = 0
      this.fpsLast = now
    }
  }

  private collectStats(): EngineStats {
    const stream = this.streaming?.stats ?? null
    let splatCount = 0
    if (stream) {
      splatCount = stream.visibleSplats
    } else if (this.mesh) {
      splatCount = this.mesh.numSplats
    } else if (this.splatRenderer) {
      splatCount = this.splatRenderer.uniforms.splatCount.value
    }
    const usingWebgpu = this.actualRendererBackend === "webgpu"
    return {
      fps: this.fpsValue,
      splatCount,
      backendLabel: usingWebgpu ? "WebGPU" : "WebGL2",
      webgpuAvailable: this.webgpuUsable,
      usingWebgpu,
      isolated: typeof crossOriginIsolated !== "undefined" ? crossOriginIsolated : false,
      stream,
    }
  }

  private async loadScene(request: LoadRequest): Promise<void> {
    await this.init()
    const generation = ++this.loadGeneration
    this.teardownSceneContent()
    try {
      if (request.kind === "bundled") {
        const info = getBundledScene(request.id)
        if (!info) return
        this.lastBundledId = request.id
        this.lastUserFile = null
        if (info.mode === "streaming") {
          await this.loadStreaming(info.url)
        } else {
          await this.loadMesh({ url: info.url, fileName: `orbital-lab.${info.format}` })
        }
      } else {
        const type = detectSplatFileType(request.file.name)
        this.objectUrl = request.objectUrl
        this.lastBundledId = null
        this.lastUserFile = request.file
        if (type === "rad") {
          await this.loadStreaming(request.objectUrl)
        } else {
          await this.loadMesh({
            url: request.objectUrl,
            file: request.file,
            fileName: request.file.name,
          })
        }
      }
    } catch (error) {
      if (generation === this.loadGeneration) {
        this.callbacks.onError?.(error instanceof Error ? error.message : String(error))
      }
    }
  }

  private async loadMesh(options: {
    url: string
    fileName: string
    file?: File
  }): Promise<void> {
    if (!this.splatRenderer) return
    const mesh = new SplatMesh({
      url: options.url,
      file: options.file,
      fileName: options.fileName,
    })
    this.scene.add(mesh)
    this.mesh = mesh
    await mesh.initialized
  }

  private async loadStreaming(url: string): Promise<void> {
    if (!this.renderer) return
    const streaming = new RadStreamScheduler({
      splatBudget: 800_000,
      fadeDurationMs: 200,
      onChange: () => {
        this.callbacks.onStats?.(this.collectStats())
      },
    })
    this.scene.add(streaming.group)
    streaming.setCamera(this.camera)
    streaming.setResolutionFromRenderer(this.camera, this.renderer)
    this.streaming = streaming
    await streaming.addSource({ url })
    await streaming.firstRenderable
  }

  private teardownSceneContent(): void {
    if (this.mesh) {
      this.scene.remove(this.mesh)
      this.mesh.dispose()
      this.mesh = null
    }
    if (this.streaming) {
      this.streaming.dispose()
      this.streaming.group.removeFromParent()
      this.streaming = null
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl)
      this.objectUrl = null
    }
  }
}