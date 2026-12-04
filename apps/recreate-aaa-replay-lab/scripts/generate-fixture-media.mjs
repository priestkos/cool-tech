#!/usr/bin/env node
/**
 * Builds original synthetic fixture media (no upstream game footage).
 * Reference vs candidate WebM pair + lab-fixture.json with inputs and fidelity samples.
 */
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(root, "..")
const fixtureDir = path.join(appRoot, "public", "fixtures")

const FPS = 30
const DURATION = 4
const FRAMES = FPS * DURATION
const W = 640
const H = 360

function makeFramePng(index, drift) {
  const t = index / FPS
  const xShift = Math.sin(t * 1.4) * 80
  const yShift = 40 + Math.cos(t * 2.1) * 20
  const refHue = 200 + t * 30
  const candHue = refHue + drift
  return { t, xShift, yShift, refHue, candHue }
}

function writePpm(file, hue, xShift, yShift, drift = 0) {
  const r = () => {
    const h = (hue + drift) % 360
    const c = 0.55
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
    let rp = 0
    let gp = 0
    let bp = 0
    if (h < 60) [rp, gp, bp] = [c, x, 0]
    else if (h < 120) [rp, gp, bp] = [x, c, 0]
    else if (h < 180) [rp, gp, bp] = [0, c, x]
    else if (h < 240) [rp, gp, bp] = [0, x, c]
    else if (h < 300) [rp, gp, bp] = [x, 0, c]
    else [rp, gp, bp] = [c, 0, x]
    return [Math.round(rp * 255), Math.round(gp * 255), Math.round(bp * 255)]
  }
  const [R, G, B] = r()
  let body = `P6\n${W} ${H}\n255\n`
  const header = Buffer.from(body, "ascii")
  const pixels = Buffer.alloc(W * H * 3)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - W / 2 - xShift
      const dy = y - H / 2 - 20
      const inBlock = Math.abs(dx) < 90 && Math.abs(dy - yShift + 40) < 55
      const i = (y * W + x) * 3
      if (inBlock) {
        pixels[i] = R
        pixels[i + 1] = G
        pixels[i + 2] = B
      } else {
        pixels[i] = 18
        pixels[i + 1] = 28
        pixels[i + 2] = 42
      }
    }
  }
  fs.writeFileSync(file, Buffer.concat([header, pixels]))
}

function ffmpeg(args) {
  const result = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], {
    stdio: "inherit",
  })
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${args.join(" ")}`)
}

fs.mkdirSync(fixtureDir, { recursive: true })
const tmp = path.join(fixtureDir, ".tmp")
fs.mkdirSync(tmp, { recursive: true })

const inputs = []
const samples = []

for (let i = 0; i < FRAMES; i++) {
  const t = i / FPS
  const drift = i > FRAMES * 0.55 ? 14 : 2
  const frame = makeFramePng(i, drift)
  const ref = path.join(tmp, `ref-${String(i).padStart(4, "0")}.ppm`)
  const cand = path.join(tmp, `cand-${String(i).padStart(4, "0")}.ppm`)
  writePpm(ref, frame.refHue, frame.xShift, frame.yShift, 0)
  writePpm(
    cand,
    frame.candHue,
    frame.xShift + (i > FRAMES * 0.55 ? 22 : 0),
    frame.yShift,
    drift * 0.4,
  )
  if (i % 15 === 0) {
    const axisX = Math.sin(t * 1.4)
    inputs.push({ t: Math.round(t * 1000) / 1000, axisX: Math.round(axisX * 1000) / 1000, jump: i % 45 === 0 })
  }
  if (i % 5 === 0) {
    const driftPhase = Math.max(0, t - 1)
    const fidelity = Math.max(0.42, 0.97 - driftPhase * 0.22 - (drift > 10 ? 0.08 : 0))
    samples.push({
      t: Math.round(t * 1000) / 1000,
      fidelity_metric: Math.round(fidelity * 1000) / 1000,
      fidelity_components: {
        structure: Math.round(Math.min(0.99, fidelity + 0.04) * 1000) / 1000,
        edges: Math.round(Math.max(0.3, fidelity - 0.12) * 1000) / 1000,
        colour: Math.round(Math.max(0.35, fidelity - 0.06) * 1000) / 1000,
      },
    })
  }
}

ffmpeg([
  "-framerate",
  String(FPS),
  "-i",
  path.join(tmp, "ref-%04d.ppm"),
  "-c:v",
  "libvpx-vp9",
  "-b:v",
  "180k",
  "-pix_fmt",
  "yuv420p",
  path.join(fixtureDir, "reference.webm"),
])
ffmpeg([
  "-framerate",
  String(FPS),
  "-i",
  path.join(tmp, "cand-%04d.ppm"),
  "-c:v",
  "libvpx-vp9",
  "-b:v",
  "180k",
  "-pix_fmt",
  "yuv420p",
  path.join(fixtureDir, "candidate.webm"),
])

const fixture = {
  id: "synthetic-arcade-loop",
  title: "Synthetic arcade loop (original lab fixture)",
  fps: FPS,
  durationSeconds: DURATION,
  referenceVideo: "/fixtures/reference.webm",
  candidateVideo: "/fixtures/candidate.webm",
  candidateOffset: 0,
  inputs,
  samples,
  pipeline: [
    {
      id: "capture",
      label: "Capture",
      status: "mock",
      detail: "MOCK: offline synthetic clip + input log (no runtime network).",
    },
    {
      id: "analysis",
      label: "Analysis",
      status: "mock",
      detail: "MOCK: contract JSON only; Video Agent steps run offline in this lab.",
    },
    {
      id: "build",
      label: "Build",
      status: "mock",
      detail: "MOCK: Tripo 3D and splat reconstruction disabled — static Three.js stand-in.",
    },
    {
      id: "compare",
      label: "Compare",
      status: "done",
      detail: "Replay fidelity metric (upstream replay_fidelity.py) on synthetic frames.",
    },
    {
      id: "fix",
      label: "Fix",
      status: "mock",
      detail: "MOCK: agent fix loop shown as notes only; no agent runtime in static host.",
    },
  ],
}
fs.writeFileSync(path.join(fixtureDir, "lab-fixture.json"), `${JSON.stringify(fixture, null, 2)}\n`)
for (const file of fs.readdirSync(tmp)) fs.unlinkSync(path.join(tmp, file))
fs.rmdirSync(tmp)
console.log("fixture media written to", fixtureDir)