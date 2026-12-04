/**
 * Browser port of Recreate-AAA bench_builder/replay_fidelity.py (commit e3387c3).
 * Deterministic replay-frame similarity: structure (SSIM), edges (HOG), colour (Lab moments).
 */

export const METRIC_ID = "replay-frame-similarity.v2"
export const ANALYSIS_WIDTH = 256
export const ANALYSIS_HEIGHT = 144
export const COMPONENTS = ["structure", "edges", "colour"] as const
export type FidelityComponent = (typeof COMPONENTS)[number]

export const DEFAULT_BASELINES: Record<FidelityComponent, number> = {
  structure: 0.89,
  edges: 0.31,
  colour: 4.66,
}

export const HOW_TO_READ =
  "fidelity_metric compares each replay frame with the reference frame at the same time, " +
  "ignoring the HUD margins and privacy boxes: 1 = identical, 0.5 = no more alike than two " +
  "unrelated moments of the reference, lower = worse. Components: structure (brightness, " +
  "contrast and pixel layout), edges (geometry and camera direction), colour (palette and " +
  "lighting). It catches a replay in the wrong place, not fine detail: a cheap screen, not " +
  "a verdict. Open the sheets for the lowest windows first."

const HUD_MARGIN = 0.12
const _C1 = 0.01 ** 2
const _C2 = 0.03 ** 2
const _HOG_BINS = 9
const _HOG_GRIDS: [number, number][] = [
  [1, 1],
  [3, 2],
  [6, 4],
]
const _BLANK_GRADIENT = 0.002
const _LUMA = [0.299, 0.587, 0.114]

export type RgbFrame = Uint8Array

export function makeSolidFrame(r: number, g: number, b: number): RgbFrame {
  const data = new Uint8Array(ANALYSIS_WIDTH * ANALYSIS_HEIGHT * 3)
  for (let i = 0; i < data.length; i += 3) {
    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
  }
  return data
}

export function makeGradientFrame(phase: number): RgbFrame {
  const data = new Uint8Array(ANALYSIS_WIDTH * ANALYSIS_HEIGHT * 3)
  for (let y = 0; y < ANALYSIS_HEIGHT; y++) {
    for (let x = 0; x < ANALYSIS_WIDTH; x++) {
      const i = (y * ANALYSIS_WIDTH + x) * 3
      const t = (x / ANALYSIS_WIDTH + y / ANALYSIS_HEIGHT + phase) % 1
      data[i] = Math.floor(40 + t * 180)
      data[i + 1] = Math.floor(60 + (1 - t) * 120)
      data[i + 2] = Math.floor(90 + Math.sin(phase * Math.PI * 2) * 40 + 40)
    }
  }
  return data
}

function comparisonMask(margin = HUD_MARGIN): boolean[] {
  const w = ANALYSIS_WIDTH
  const h = ANALYSIS_HEIGHT
  const masked = new Array<boolean>(w * h).fill(false)
  const dy = Math.round(h * margin)
  const dx = Math.round(w * margin)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y < dy || y >= h - dy || x < dx || x >= w - dx) masked[y * w + x] = true
    }
  }
  return masked.map((m) => !m)
}

function pool2d(values: Float32Array, w: number, h: number): Float32Array {
  const pw = Math.floor(w / 2)
  const ph = Math.floor(h / 2)
  const out = new Float32Array(pw * ph)
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const i = y * 2 * w + x * 2
      out[y * pw + x] =
        0.25 * (values[i] + values[i + 1] + values[i + w] + values[i + w + 1])
    }
  }
  return out
}

type FrameFeatures = {
  means: Float32Array
  variances: Float32Array
  centred: Float32Array
  edges: (Float32Array | null)[]
  colour: Float32Array
}

class FrameSimilarity {
  private readonly valid: boolean[]
  private readonly baselines: Record<FidelityComponent, number>
  private readonly weight: Float32Array
  private readonly gradientValid: Float32Array

  constructor(valid: boolean[], baselines: Record<FidelityComponent, number> = DEFAULT_BASELINES) {
    this.valid = valid
    this.baselines = baselines
    const validF = new Float32Array(valid.length)
    for (let i = 0; i < valid.length; i++) validF[i] = valid[i] ? 1 : 0
    this.weight = pool2d(validF, ANALYSIS_WIDTH, ANALYSIS_HEIGHT)
    const full = new Array(this.weight.length).fill(false)
    for (let i = 0; i < this.weight.length; i++) full[i] = this.weight[i] >= 0.999
    const inner = full.slice()
    const pw = ANALYSIS_WIDTH / 2
    for (let i = 0; i < inner.length; i++) {
      const x = i % pw
      const y = Math.floor(i / pw)
      if (y > 0 && !full[(y - 1) * pw + x]) inner[i] = false
      if (y < pw / 2 - 1 && !full[(y + 1) * pw + x]) inner[i] = false
      if (x > 0 && !full[y * pw + x - 1]) inner[i] = false
      if (x < pw - 1 && !full[y * pw + x + 1]) inner[i] = false
    }
    this.gradientValid = new Float32Array(inner.length)
    for (let i = 0; i < inner.length; i++) this.gradientValid[i] = inner[i] ? 1 : 0
  }

  features(rgb: RgbFrame): FrameFeatures {
    const w = ANALYSIS_WIDTH
    const pixels: number[] = []
    for (let i = 0; i < rgb.length; i += 3) {
      const p = (i / 3) | 0
      if (!this.valid[p]) continue
      pixels.push(rgb[i] / 255, rgb[i + 1] / 255, rgb[i + 2] / 255)
    }
    const count = pixels.length / 3
    const means = new Float32Array(3)
    if (count > 0) {
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let i = 0; i < count; i++) sum += pixels[i * 3 + c]
        means[c] = sum / count
      }
    }
    const centred = new Float32Array(count * 3)
    const variances = new Float32Array(3)
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 3; c++) {
        const d = pixels[i * 3 + c] - means[c]
        centred[i * 3 + c] = d
        variances[c] += d * d
      }
    }
    if (count > 0) {
      for (let c = 0; c < 3; c++) variances[c] /= count
    }
    const mask = new Float32Array(this.valid.length)
    for (let i = 0; i < this.valid.length; i++) mask[i] = this.valid[i] ? 1 : 0
    const rgbF = new Float32Array(rgb.length)
    for (let i = 0; i < rgb.length; i++) rgbF[i] = rgb[i] / 255
    const luma = new Float32Array(w * ANALYSIS_HEIGHT)
    for (let i = 0; i < this.valid.length; i++) {
      if (!this.valid[i]) continue
      const r = rgbF[i * 3]
      const g = rgbF[i * 3 + 1]
      const b = rgbF[i * 3 + 2]
      luma[i] = r * _LUMA[0]! + g * _LUMA[1]! + b * _LUMA[2]!
    }
    const pooledLuma = pool2d(luma, w, ANALYSIS_HEIGHT)
    const edges = this.edgeHistograms(pooledLuma)
    const pooledRgb = new Float32Array((w / 2) * (ANALYSIS_HEIGHT / 2) * 3)
    for (let y = 0; y < ANALYSIS_HEIGHT; y += 2) {
      for (let x = 0; x < w; x += 2) {
        let r = 0
        let g = 0
        let b = 0
        let n = 0
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const idx = (y + dy) * w + (x + dx)
            if (!this.valid[idx]) continue
            n++
            r += rgbF[idx * 3]!
            g += rgbF[idx * 3 + 1]!
            b += rgbF[idx * 3 + 2]!
          }
        }
        const pi = ((y / 2) | 0) * (w / 2) + (x / 2)
        if (n > 0) {
          pooledRgb[pi * 3] = r / n
          pooledRgb[pi * 3 + 1] = g / n
          pooledRgb[pi * 3 + 2] = b / n
        }
      }
    }
    const colour = this.colourMoments(pooledRgb, (w / 2) * (ANALYSIS_HEIGHT / 2))
    return { means, variances, centred, edges, colour }
  }

  private edgeHistograms(luma: Float32Array): (Float32Array | null)[] {
    const pw = ANALYSIS_WIDTH / 2
    const ph = ANALYSIS_HEIGHT / 2
    const gy = new Float32Array(luma.length)
    const gx = new Float32Array(luma.length)
    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        const i = y * pw + x
        const left = x > 0 ? luma[i - 1]! : luma[i]!
        const right = x < pw - 1 ? luma[i + 1]! : luma[i]!
        const up = y > 0 ? luma[i - pw]! : luma[i]!
        const down = y < ph - 1 ? luma[i + pw]! : luma[i]!
        gx[i] = right - left
        gy[i] = down - up
      }
    }
    const magnitude = new Float32Array(luma.length)
    let magSum = 0
    let gradWeight = 0
    for (let i = 0; i < magnitude.length; i++) {
      magnitude[i] = Math.hypot(gx[i]!, gy[i]!) * this.gradientValid[i]!
      magSum += magnitude[i]!
      gradWeight += this.gradientValid[i]!
    }
    if (magSum < _BLANK_GRADIENT * Math.max(gradWeight, 1)) {
      return _HOG_GRIDS.map(() => null)
    }
    return _HOG_GRIDS.map(([cols, rows]) => {
      const cellCount = cols * rows
      const size = cellCount * _HOG_BINS
      const hist = new Float32Array(size)
      for (let y = 0; y < ph; y++) {
        for (let x = 0; x < pw; x++) {
          const i = y * pw + x
          const mag = magnitude[i]!
          if (mag <= 0) continue
          const angle = Math.atan2(gy[i]!, gx[i]!) % Math.PI
          const pos = (angle / (Math.PI / _HOG_BINS)) - 0.5
          const low = Math.floor(pos)
          const upper = pos - low
          const first = ((low % _HOG_BINS) + _HOG_BINS) % _HOG_BINS
          const second = (first + 1) % _HOG_BINS
          const cell = (Math.floor((y * rows) / ph) * cols + Math.floor((x * cols) / pw)) | 0
          hist[cell * _HOG_BINS + first] += mag * (1 - upper)
          hist[cell * _HOG_BINS + second] += mag * upper
        }
      }
      let norm = 0
      for (let v of hist) norm += v * v
      norm = Math.sqrt(norm)
      if (norm <= 0) return null
      for (let i = 0; i < hist.length; i++) hist[i]! /= norm
      return hist
    })
  }

  private colourMoments(rgb: Float32Array, pixels: number): Float32Array {
    const weight = this.weight
    const lab = new Float32Array(pixels * 3)
    for (let i = 0; i < pixels; i++) {
      const r = rgb[i * 3]!
      const g = rgb[i * 3 + 1]!
      const b = rgb[i * 3 + 2]!
      const linear = (v: number) =>
        v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      const lr = linear(r)
      const lg = linear(g)
      const lb = linear(b)
      const x = lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375
      const y = lr * 0.2126729 + lg * 0.7151522 + lb * 0.072175
      const z = lr * 0.0193339 + lg * 0.119192 + lb * 0.9503041
      const f = (v: number) => (v > (6 / 29) ** 3 ? Math.cbrt(v) : v / (3 * (6 / 29) ** 2) + 4 / 29)
      const fx = f(x / 0.95047)
      const fy = f(y)
      const fz = f(z / 1.08883)
      lab[i * 3] = 116 * fy - 16
      lab[i * 3 + 1] = 500 * (fx - fy)
      lab[i * 3 + 2] = 200 * (fy - fz)
    }
    let total = 0
    for (let i = 0; i < weight.length; i++) total += weight[i]!
    total = Math.max(total, 1e-6)
    const mean = new Float32Array(3)
    for (let i = 0; i < pixels; i++) {
      const wgt = weight[i] ?? 0
      for (let c = 0; c < 3; c++) mean[c] += wgt * lab[i * 3 + c]!
    }
    for (let c = 0; c < 3; c++) mean[c] /= total
    const spread = new Float32Array(3)
    const skew = new Float32Array(3)
    for (let i = 0; i < pixels; i++) {
      const wgt = weight[i] ?? 0
      for (let c = 0; c < 3; c++) {
        const dev = lab[i * 3 + c]! - mean[c]!
        spread[c] += wgt * dev * dev
        skew[c] += wgt * dev * dev * dev
      }
    }
    for (let c = 0; c < 3; c++) {
      spread[c] = Math.sqrt(spread[c]! / total)
      skew[c] = Math.cbrt(skew[c]! / total)
    }
    const out = new Float32Array(9)
    for (let c = 0; c < 3; c++) {
      out[c * 3] = mean[c]!
      out[c * 3 + 1] = spread[c]!
      out[c * 3 + 2] = skew[c]!
    }
    return out
  }

  distances(a: FrameFeatures, b: FrameFeatures): Record<FidelityComponent, number> {
    const count = a.centred.length / 3
    const covariance = new Float32Array(3)
    if (count > 0) {
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < 3; c++) {
          covariance[c] += a.centred[i * 3 + c]! * b.centred[i * 3 + c]!
        }
      }
      for (let c = 0; c < 3; c++) covariance[c] /= count
    }
    const ssimPerChannel: number[] = []
    for (let c = 0; c < 3; c++) {
      const num = (2 * a.means[c]! * b.means[c]! + _C1) * (2 * covariance[c]! + _C2)
      const den = (a.means[c]! ** 2 + b.means[c]! ** 2 + _C1) * (a.variances[c]! + b.variances[c]! + _C2)
      ssimPerChannel.push(num / den)
    }
    const edges: number[] = []
    for (let i = 0; i < a.edges.length; i++) {
      const first = a.edges[i]
      const second = b.edges[i]
      if (first === null && second === null) edges.push(1)
      else if (first === null || second === null) edges.push(0)
      else {
        let dot = 0
        for (let j = 0; j < first.length; j++) dot += first[j]! * second[j]!
        edges.push(dot)
      }
    }
  const colourDist =
      Math.abs(a.colour[0]! - b.colour[0]!) +
      Math.abs(a.colour[1]! - b.colour[1]!) +
      Math.abs(a.colour[2]! - b.colour[2]!)
    return {
      structure: 1 - ssimPerChannel.reduce((s, v) => s + v, 0) / 3,
      edges: 1 - edges.reduce((s, v) => s + v, 0) / edges.length,
      colour: colourDist / 9,
    }
  }

  compare(reference: RgbFrame, replay: RgbFrame): { score: number } & Record<FidelityComponent, number> {
    const first = this.features(reference)
    const second = this.features(replay)
    const raw = this.distances(first, second)
    const normalised: Record<FidelityComponent, number> = {
      structure: raw.structure / this.baselines.structure,
      edges: raw.edges / this.baselines.edges,
      colour: raw.colour / this.baselines.colour,
    }
    const meanNorm =
      (normalised.structure + normalised.edges + normalised.colour) / COMPONENTS.length
    const score = 1 / (1 + meanNorm)
    return {
      score,
      structure: 1 / (1 + normalised.structure),
      edges: 1 / (1 + normalised.edges),
      colour: 1 / (1 + normalised.colour),
    }
  }
}

let scorer: FrameSimilarity | null = null

function getScorer(): FrameSimilarity {
  if (!scorer) scorer = new FrameSimilarity(comparisonMask())
  return scorer
}

export function fidelityBetween(reference: RgbFrame, replay: RgbFrame) {
  const result = getScorer().compare(reference, replay)
  return {
    fidelity_metric: Math.round(result.score * 1000) / 1000,
    fidelity_components: {
      structure: Math.round(result.structure * 1000) / 1000,
      edges: Math.round(result.edges * 1000) / 1000,
      colour: Math.round(result.colour * 1000) / 1000,
    } satisfies Record<FidelityComponent, number>,
  }
}