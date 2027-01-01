import { shots, duration, pathAt, shotAt, divider, clamp } from "@neural-clouds/flight.js"
import { adaptiveQuality, high, eco } from "@neural-clouds/quality.js"
import { createRenderer } from "@neural-clouds/renderer.js"
import type { LightingMode } from "@/lib/neural-clouds/types"

export { shots, duration }

export type EngineCallbacks = {
  onTelemetry: (partial: {
    time: number
    shotName: string
    fps: number | null
    renderWidth: number
    renderHeight: number
    compareSplit: number
    playing: boolean
  }) => void
}

export type EngineOptions = {
  lightingMode: LightingMode
  manualCompare: number | null
  suppressWipe: boolean
  quality: "auto" | "high" | "eco"
}

function splitPosition(
  t: number,
  mode: LightingMode,
  manual: number | null,
  suppressWipe: boolean,
): number {
  if (manual !== null) return manual
  if (mode === "direct") return 1
  if (mode === "neural") return 0
  return !suppressWipe ? divider(t) : 0
}

export class NeuralCloudEngine {
  private canvas: HTMLCanvasElement
  private callbacks: EngineCallbacks
  private renderer: Awaited<ReturnType<typeof createRenderer>> | null = null
  private raf = 0
  private playing = true
  private loop = false
  private t = 0
  private seeking = false
  private lastStamp = 0
  private shot = -1
  private resetDraw = true
  private stillFrames = 0
  private frames = 0
  private statsStart = 0
  private lastRate: number | null = null
  private renderWidth = 0
  private renderHeight = 0
  private options: EngineOptions = {
    lightingMode: "tour",
    manualCompare: null,
    suppressWipe: false,
    quality: "auto",
  }
  private adaptive = adaptiveQuality(matchMedia("(pointer:coarse)").matches)
  private coarse = matchMedia("(pointer:coarse)").matches

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas
    this.callbacks = callbacks
  }

  getTime() {
    return this.t
  }

  setPlaying(value: boolean) {
    this.playing = value
    if (this.playing && this.t >= duration) this.t = 0
    this.lastStamp = 0
    this.statsStart = 0
    this.frames = 0
    this.stillFrames = 0
  }

  isPlaying() {
    return this.playing
  }

  setLoop(value: boolean) {
    this.loop = value
  }

  setSeeking(value: boolean) {
    this.seeking = value
  }

  setTime(value: number) {
    this.t = clamp(value, 0, duration)
    this.resetDraw = true
    this.stillFrames = 0
    this.syncShot()
  }

  setOptions(partial: Partial<EngineOptions>) {
    this.options = { ...this.options, ...partial }
    if (partial.quality !== undefined) {
      this.statsStart = 0
      this.frames = 0
    }
    this.resetDraw = true
    this.stillFrames = 0
  }

  async start(): Promise<void> {
    this.renderer = await createRenderer(this.canvas)
    const gl = this.renderer.gl
    const info = gl.getExtension("WEBGL_DEBUG_RENDERER_INFO")
    if (info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) as string)) {
      this.adaptive = adaptiveQuality(this.coarse, true)
    }
    this.syncShot()
    this.raf = requestAnimationFrame((now) => this.frame(now))
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  private syncShot() {
    const i = shotAt(this.t)
    if (i !== this.shot) {
      this.shot = i
      this.statsStart = 0
      this.frames = 0
      this.options.suppressWipe = false
      this.resetDraw = true
    }
  }

  private resolution(config: { limit: number; samples: number }) {
    const pixels = this.canvas.clientWidth * this.canvas.clientHeight
    const ratio = Math.min(devicePixelRatio, Math.sqrt(8_847_360 / pixels))
    const w = Math.round(this.canvas.clientWidth * ratio)
    const h = Math.round(this.canvas.clientHeight * ratio)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    const scale = Math.min(ratio * config.samples, Math.sqrt(config.limit / pixels))
    this.renderWidth = Math.max(1, Math.round(this.canvas.clientWidth * scale))
    this.renderHeight = Math.max(1, Math.round(this.canvas.clientHeight * scale))
    this.renderer?.resize(this.renderWidth, this.renderHeight)
  }

  private currentPose() {
    return pathAt(this.t, this.canvas.clientWidth / this.canvas.clientHeight)
  }

  private updateRate(now: number, running: boolean, movingSun: boolean | undefined) {
    if (!running || this.seeking || !this.statsStart) {
      this.statsStart = running && !this.seeking ? now : 0
      this.frames = 0
    } else {
      this.frames++
    }
    if (this.statsStart && now - this.statsStart >= 600) {
      this.lastRate = (this.frames * 1000) / (now - this.statsStart)
      if (this.options.quality === "auto") this.adaptive.sample(!!movingSun, this.lastRate)
      this.statsStart = now
      this.frames = 0
    }
  }

  private frame(now: number) {
    if (!this.renderer) return
    const dt = this.lastStamp ? clamp((now - this.lastStamp) * 0.001, 0, 0.12) : 0
    this.lastStamp = now
    const running = this.playing && !this.seeking
    if (running) {
      this.t += dt
      if (this.t >= duration) {
        if (this.loop) this.t = 0
        else {
          this.t = duration
          this.playing = false
        }
        this.resetDraw = true
      }
    }
    this.syncShot()
    const stationary = !running && !this.seeking
    if (!stationary || this.stillFrames < 32) {
      if (stationary) this.stillFrames++
      else this.stillFrames = 0
      const pose = this.currentPose() as ReturnType<typeof pathAt> & { movingSun?: boolean }
      const split = splitPosition(
        this.t,
        this.options.lightingMode,
        this.options.manualCompare,
        this.options.suppressWipe,
      )
      const config =
        this.options.quality === "high"
          ? high
          : this.options.quality === "eco"
            ? eco
            : this.adaptive.current(!!pose.movingSun)
      this.resolution(config)
      this.renderer.draw(pose, {
        time: this.t,
        split,
        step: config.step,
        reset: this.resetDraw,
        still: stationary,
      })
      this.resetDraw = false
      this.updateRate(now, running, pose.movingSun)
    } else {
      this.statsStart = 0
      this.frames = 0
    }

    const shotName = shots[this.shot]?.name ?? shots[0].name
    const compareSplit = splitPosition(
      this.t,
      this.options.lightingMode,
      this.options.manualCompare,
      this.options.suppressWipe,
    )
    this.callbacks.onTelemetry({
      time: this.t,
      shotName,
      fps: this.lastRate,
      renderWidth: this.renderWidth,
      renderHeight: this.renderHeight,
      compareSplit,
      playing: this.playing,
    })
    this.raf = requestAnimationFrame((t) => this.frame(t))
  }
}