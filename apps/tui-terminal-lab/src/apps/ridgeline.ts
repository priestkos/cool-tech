import {
  createCanvas,
  createTransition,
  fill,
  type Frame,
  matchesShortcut,
  runApp,
  text,
} from "tui"
import {
  activeEndpointIndex,
  endpointHistogram,
  hash,
  MOCK_ENDPOINTS,
  RIDGELINE_RATE,
  slowFraction,
  SPIKE_U,
} from "../lib/ridgeline-data.ts"
import { drawBraille } from "../shared/braille.ts"

const RIDGES = 34
const AMBER = [0xff, 0xb4, 0x54]
const SHADES = 14

const canvas = createCanvas("braille")
let horizon = new Float64Array(1)

const white: number[] = []
const amber: number[] = []
for (let step = 0; step < SHADES; step++) {
  const light = 1 - 0.8 * (step / (SHADES - 1)) ** 0.8
  const grey = Math.round(235 * light)
  white.push((grey << 16) | (grey << 8) | Math.min(255, grey + 8))
  amber.push(
    (Math.round((AMBER[0] ?? 0) * Math.min(1, light + 0.15)) << 16) |
      (Math.round((AMBER[1] ?? 0) * Math.min(1, light + 0.15)) << 8) |
      Math.round((AMBER[2] ?? 0) * Math.min(1, light + 0.15)),
  )
}

const p50 = createTransition(38, { duration: 220 })
const p99 = createTransition(182, { duration: 260 })
const rps = createTransition(12400, { duration: 220 })
let measured = -1

function commas(value: number): string {
  const digits = String(Math.round(value))
  let out = ""
  for (let index = 0; index < digits.length; index++) {
    if (index > 0 && (digits.length - index) % 3 === 0) {
      out += ","
    }
    out += digits[index] ?? ""
  }
  return out
}

function view(frame: Frame): void {
  const time = frame.time / 1000
  const columns = frame.rect.columns
  const rows = frame.rect.rows
  frame.animate()

  const endpoint = MOCK_ENDPOINTS[activeEndpointIndex(time)] ?? MOCK_ENDPOINTS[0]!
  const newest = Math.floor(time * RIDGELINE_RATE)
  const tick = Math.floor(time * 5)
  if (tick !== measured) {
    measured = tick
    const hot = slowFraction(newest, endpoint.spikeEvery)
    p50.to(36 + Math.round(hash(tick, 11) * 6) + hot * 9)
    p99.to(176 + Math.round(hash(tick, 12) * 18) + hot * 790)
    rps.to(12100 + Math.round(hash(tick, 13) * 700) - hot * 2600)
  }
  const hot = slowFraction(newest, endpoint.spikeEvery)

  fill(frame.cells, frame.rect, frame.styles.style({ bg: "#0a0d12" }))
  const stage = { x: 0, y: 2, columns, rows: rows - 4 }
  canvas.resize(stage.columns, stage.rows)
  const width = canvas.width
  const height = canvas.height
  if (horizon.length !== width) {
    horizon = new Float64Array(width)
  }
  horizon.fill(height)

  const phase = time * RIDGELINE_RATE - newest
  const front = height - 3
  const back = height * 0.17
  for (let ridge = 0; ridge <= RIDGES; ridge++) {
    const id = newest - ridge
    const depth = (ridge + phase) / RIDGES
    if (depth > 1) {
      break
    }
    const far = (1 - 1 / (1 + 0.6 * depth)) / (1 - 1 / 1.6)
    const base = front - (front - back) * far
    const size = 1 / (1 + 0.7 * depth)
    const half = width * 0.485 * size
    const left = Math.ceil(width / 2 - half)
    const right = Math.floor(width / 2 + half)
    const arrive = Math.min(1, (ridge + phase) / 1.2)
    const leave = Math.min(1, (1 - depth) * 9)
    const tall = height * 0.3 * size * arrive * arrive * (3 - 2 * arrive) * leave
    const shade = Math.min(SHADES - 1, Math.floor(depth * SHADES))
    const hotSlice = slowFraction(id, endpoint.spikeEvery) > 0.12
    let last = -1
    for (let x = left; x <= right; x++) {
      const u = (x - left) / Math.max(1, right - left)
      const y = Math.round(base - endpointHistogram(id, u, endpoint) * tall)
      const limit = horizon[x] ?? height
      const warm = hotSlice && Math.abs(u - SPIKE_U) < 0.1
      const color = (warm ? amber[shade] : white[shade]) ?? 0xffffff
      const from = last < 0 ? y : Math.min(y, last + (y > last ? 1 : -1))
      const to = last < 0 ? y : Math.max(y, last + (y > last ? 1 : -1))
      for (let dot = from; dot <= to; dot++) {
        if (dot < limit && dot >= 0) {
          canvas.set(x, dot, color)
        }
      }
      if (y < limit) {
        horizon[x] = y
      }
      last = y
    }
  }

  const styles = frame.styles
  drawBraille(frame, stage, canvas, 0x0a0d12)

  const bright = styles.style({ fg: "#ffffff", bg: "#0a0d12", bold: true })
  const dim = styles.style({ fg: "#7d838c", bg: "#0a0d12" })
  const warm = styles.style({ fg: "#ffb454", bg: "#0a0d12", bold: true })

  const label = endpoint.label.length > columns - 2 ? endpoint.label.slice(0, columns - 5) + "…" : endpoint.label
  text(frame, 1, 0, label, warm)

  const stats = `p50 ${Math.round(p50.update(frame))}ms · p99 ${Math.round(p99.update(frame))}ms`
  const flow = `${commas(rps.update(frame))} req/s`
  const statsX = Math.max(1, columns - stats.length - flow.length - 3)
  text(frame, statsX, 0, stats, hot > 0.2 ? warm : bright)
  text(frame, columns - flow.length - 1, 0, flow, bright)

  const axis = rows - 1
  const span = columns * 0.97
  const start = (columns - span) / 2
  const ticks: [number, string][] = [
    [0.02, "1ms"],
    [0.36, "40ms"],
    [0.62, "200ms"],
    [SPIKE_U, "1s"],
    [0.97, "5s"],
  ]
  for (const [u, name] of ticks) {
    const x = Math.round(start + u * span - name.length / 2)
    const lit = hot > 0.2 && u === SPIKE_U
    text(frame, Math.max(0, Math.min(columns - name.length, x)), axis, name, lit ? warm : dim)
  }
}

runApp({
  fps: 60,
  view,
  keys: (key) => {
    if (matchesShortcut(key, "q") || matchesShortcut(key, "ctrl+c")) {
      process.exit(0)
    }
    return false
  },
})