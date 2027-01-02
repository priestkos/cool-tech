/**
 * Schlieren render + mock simulation logic ported from Air air.js
 * (upstream commit ebbaf58492e1415486a7099f2a957d4de485ba9c).
 */
import { applyColorMap, type ColorMapId } from "./colormaps"

export type LabMode = "mock" | "camera"

export type AirEngineOptions = {
  gain: number
  dotScale: number
  colorMap: ColorMapId
}

const BORDER = 3

export class AirEngine {
  readonly fieldWidth = 640
  readonly fieldHeight = 360
  readonly cols: number
  readonly rows: number

  private capture = document.createElement("canvas")
  private camera: CanvasRenderingContext2D
  private map: ImageData
  private smooth: Float32Array
  private speckle: Float32Array
  private reference: ImageData | null = null
  private frame: ImageData | null = null
  private result: Float32Array | null = null
  private demoClock = 1300
  private lastTick = 0
  private busy = false
  private version = 0

  mode: LabMode = "mock"
  paused = false
  status = "Starting…"

  constructor(
    readonly field: HTMLCanvasElement,
    readonly video: HTMLVideoElement,
    private tracker: {
      setReference(pixels: Uint8ClampedArray): void
      measure(pixels: Uint8ClampedArray | HTMLVideoElement): Promise<Float32Array>
    } | null,
    private opts: AirEngineOptions,
  ) {
    this.cols = this.fieldWidth / 4
    this.rows = this.fieldHeight / 4
    field.width = this.fieldWidth
    field.height = this.fieldHeight
    this.capture.width = this.fieldWidth
    this.capture.height = this.fieldHeight
    const ctx = this.capture.getContext("2d", { willReadFrequently: true })
    if (!ctx) throw new Error("2D context unavailable")
    this.camera = ctx
    this.map = new ImageData(this.cols, this.rows)
    this.smooth = new Float32Array(this.cols * this.rows * 2)
    this.speckle = Float32Array.from({ length: 65536 }, () => 12 * (Math.random() + Math.random() - 1))
  }

  setOptions(opts: Partial<AirEngineOptions>) {
    this.opts = { ...this.opts, ...opts }
    if (opts.dotScale !== undefined && this.mode === "mock") this.setupMockReference()
    this.render()
  }

  setTracker(tracker: AirEngine["tracker"]) {
    this.tracker = tracker
  }

  bumpVersion() {
    this.version++
    this.reference = null
    this.frame = null
    this.result = null
  }

  /** Dot pattern on the mock “camera” buffer — from Air grain(). */
  private grain(scale: number) {
    const { width, height } = this.capture
    this.camera.fillStyle = "#fff"
    this.camera.fillRect(0, 0, width, height)
    this.camera.fillStyle = "#111"
    const size = Math.max(1, Math.round(scale))
    const count = Math.floor((width * height) / (size * size) * 0.42)
    for (let i = 0; i < count; i++) {
      this.camera.fillRect(
        Math.floor(Math.random() * width),
        Math.floor(Math.random() * height),
        size,
        size,
      )
    }
  }

  setupMockReference() {
    const scale = this.opts.dotScale * 0.75
    this.grain(scale)
    const image = this.camera.getImageData(0, 0, this.fieldWidth, this.fieldHeight)
    const pixels = image.data
    let from = new Float32Array(this.fieldWidth * this.fieldHeight)
    let to = from.slice()
    for (let i = 0; i < from.length; i++) from[i] = pixels[i * 4]!
    for (let pass = 0; pass < 4; pass++) {
      for (const step of [1, this.fieldWidth]) {
        for (let i = 0; i < from.length; i++) {
          to[i] =
            (from[i - step] ?? from[i]!) / 4 + from[i]! / 2 + (from[i + step] ?? from[i]!) / 4
        }
        ;[from, to] = [to, from]
      }
    }
    for (let i = 0; i < from.length; i++) pixels.fill(from[i]!, i * 4, i * 4 + 3)
    this.frame = new ImageData(new Uint8ClampedArray(pixels), this.fieldWidth, this.fieldHeight)
    this.setReference(image)
    this.status = "Mock camera: simulated heat plume. Adjust sensitivity and color."
    this.render()
  }

  enterMock() {
    this.mode = "mock"
    this.paused = false
    this.bumpVersion()
    this.demoClock = 1300
    this.setupMockReference()
  }

  enterCamera() {
    this.mode = "camera"
    this.paused = false
    this.bumpVersion()
  }

  setPaused(value: boolean) {
    this.paused = value
  }

  setReference(image: ImageData) {
    this.reference = image
    this.tracker?.setReference(image.data)
    this.result = null
  }

  /** Warm plume simulation from Air simulated(). */
  private simulateFrame(t: number) {
    if (!this.reference || !this.frame) return
    const base = this.reference.data
    const { width, height } = this.capture
  let grit = Math.floor(Math.random() * 65536)
    for (let y = 0; y < height; y++) {
      const rise = 1 - y / height
      const sway = 8 + 52 * rise
      const center = width / 2 + sway * (0.7 * Math.sin(y / 62 + t) + 0.3 * Math.cos(y / 27 + 1.7 * t))
      const spread = 16 + 40 * rise
      for (let x = 0; x < width; x++) {
        const u = (x - center) / spread
        const curl = 0.75 + 0.45 * Math.sin(y / 21 + x / 33 + 2 * t)
        const shift = 0.6 * u * Math.exp(-(u * u) / 2) * curl
        const i = 4 * (y * width + x)
        const neighbor = base[i + Math.sign(shift) * 4]!
        const v = base[i]! + Math.abs(shift) * (neighbor - base[i]!) + this.speckle[grit++ & 65535]!
        this.frame.data[i] = this.frame.data[i + 1] = this.frame.data[i + 2] = v
      }
    }
  }

  sampleVideoFrame(): ImageData | null {
    const w = this.video.videoWidth
    const h = this.video.videoHeight
    if (w < 2 || h < 2) return null
    const fit = Math.min(this.fieldWidth / w, this.fieldHeight / h)
    this.camera.fillStyle = "#000"
    this.camera.fillRect(0, 0, this.fieldWidth, this.fieldHeight)
    const dw = w * fit
    const dh = h * fit
    this.camera.drawImage(this.video, (this.fieldWidth - dw) / 2, (this.fieldHeight - dh) / 2, dw, dh)
    return this.camera.getImageData(0, 0, this.fieldWidth, this.fieldHeight)
  }

  render() {
    const ctx = this.field.getContext("2d")
    if (!ctx || !this.frame) return
    if (!this.result || !this.reference) {
      ctx.putImageData(this.frame, 0, 0)
      return
    }

    const { cols, rows, result, opts } = this
    const gain = opts.gain
    let total = 0
    let drift = 0
    let sx = 0
    let sy = 0
    let xx = 0
    let yy = 0
    let xy = 0
    let dx = 0
    let dy = 0
    for (let i = 0; i < result.length; i += 4) {
      if (result[i + 3]! && result[i + 2]! < 0.02) {
        const x = (i / 4) % cols
        const y = Math.floor(i / 4 / cols)
        total++
        drift += result[i]!
        sx += x
        sy += y
        xx += x * x
        yy += y * y
        xy += x * y
        dx += x * result[i]!
        dy += y * result[i]!
      }
    }
    drift /= total || 1
    sx /= total || 1
    sy /= total || 1
    xx -= total * sx * sx
    yy -= total * sy * sy
    xy -= total * sx * sy
    dx -= total * sx * drift
    dy -= total * sy * drift
    const det = xx * yy - xy * xy
    const slopeX = det > 0 ? (dx * yy - dy * xy) / det : 0
    const slopeY = det > 0 ? (dy * xx - dx * xy) / det : 0

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0
        let weight = 0
        for (let k = Math.max(-2, -x); k <= 2 && x + k < cols; k++) {
          const j = (y * cols + x + k) * 4
          if (!result[j + 3]! || result[j + 2]! >= 0.02) continue
          const w = k === 0 ? 6 : Math.abs(k) === 1 ? 4 : 1
          sum += w * (result[j]! - drift - slopeX * (x + k - sx) - slopeY * (y - sy))
          weight += w
        }
        const i = (y * cols + x) * 2
        this.smooth[i] = sum
        this.smooth[i + 1] = weight
      }
    }
    const { colorMap } = opts
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0
        let weight = 0
        for (let k = Math.max(-2, -y); k <= 2 && y + k < rows; k++) {
          const j = ((y + k) * cols + x) * 2
          const w = k === 0 ? 6 : Math.abs(k) === 1 ? 4 : 1
          sum += w * this.smooth[j]!
          weight += w * this.smooth[j + 1]!
        }
        const i = (y * cols + x) * 4
        const gray = weight ? 128 + (gain * sum) / weight : 42
        const [r, g, b] = applyColorMap(gray, colorMap)
        this.map.data[i] = r
        this.map.data[i + 1] = g
        this.map.data[i + 2] = b
        this.map.data[i + 3] = 255
      }
    }
    this.camera.putImageData(this.map, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(
      this.capture,
      BORDER,
      BORDER,
      this.cols - 2 * BORDER,
      this.rows - 2 * BORDER,
      0,
      0,
      this.fieldWidth,
      this.fieldHeight,
    )
  }

  async tick(now: number) {
    if (this.busy) return
    if (this.mode === "mock") {
      if (this.paused) {
        this.render()
        return
      }
      if (!this.paused) this.demoClock += Math.min(now - this.lastTick, 100)
      this.simulateFrame(this.demoClock / 1300)
    } else if (this.mode === "camera") {
      if (this.paused || this.video.readyState < 2) {
        this.render()
        return
      }
      this.frame = this.sampleVideoFrame()
    } else {
      return
    }

    this.lastTick = now
    if (!this.reference) {
      this.render()
      return
    }

    if (!this.tracker) {
      this.render()
      return
    }

    const revision = this.version
    const base = this.reference
    this.busy = true
    try {
      const input =
        this.mode === "camera" && this.frame ? this.frame.data : (this.frame as ImageData).data
      const values = await this.tracker.measure(input)
      if (revision === this.version && base === this.reference) {
        this.result = values
        this.render()
      }
    } finally {
      this.busy = false
    }
  }

  snapshot(): string {
    return this.field.toDataURL("image/png")
  }
}