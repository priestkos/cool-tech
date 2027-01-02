import { spawn, spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, type Page } from "playwright"
import { PNG } from "pngjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(__dirname, "..")
const artifacts = "/opt/cursor/artifacts"
const framesDir = path.join(artifacts, "ufo-lenses-lab-frames")
const port = 4183
const shotPath = path.join(artifacts, "ufo-lenses-lab-demo.png")
const videoPath = path.join(artifacts, "ufo-lenses-lab-demo.webm")

const VIEWPORT = { width: 1366, height: 768 }

fs.mkdirSync(artifacts, { recursive: true })

const SWIFT_ARGS = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
]

async function meanCanvasLuma(page: Page): Promise<number> {
  const canvas = page.locator("canvas").first()
  const box = await canvas.boundingBox()
  if (!box) throw new Error("canvas missing")
  const buf = await page.screenshot({ type: "png", clip: box, animations: "disabled", timeout: 90_000 })
  const png = PNG.sync.read(buf)
  let sum = 0
  let n = 0
  for (let y = 0; y < png.height; y += 5) {
    for (let x = 0; x < png.width; x += 5) {
      const i = (png.width * y + x) << 2
      sum += png.data[i]! + png.data[i + 1]! + png.data[i + 2]!
      n++
    }
  }
  return sum / n / 3
}

function panelMeanFromPng(png: PNG): number {
  let panelSum = 0
  let panelN = 0
  for (let y = 0; y < png.height; y += 8) {
    for (let x = Math.floor(png.width * 0.82); x < png.width; x += 8) {
      const i = (png.width * y + x) << 2
      panelSum += png.data[i]! + png.data[i + 1]! + png.data[i + 2]!
      panelN++
    }
  }
  return panelSum / panelN / 3
}

async function shellClip(page: Page): Promise<{ x: number; y: number; width: number; height: number }> {
  const shellBox = await page.locator('[data-testid="lab-shell"]').boundingBox()
  if (!shellBox) throw new Error("lab-shell missing")
  return shellBox
}

async function captureShellPng(page: Page, outPath: string): Promise<PNG> {
  const clip = await shellClip(page)
  await page.screenshot({
    path: outPath,
    clip,
    animations: "disabled",
    timeout: 60_000,
  })
  const png = PNG.sync.read(fs.readFileSync(outPath))
  const panel = panelMeanFromPng(png)
  if (panel < 12) throw new Error(`controls panel too dark in ${outPath} (mean ${panel.toFixed(1)})`)
  return png
}

async function waitScene(page: Page): Promise<void> {
  await page.waitForFunction(() => document.body.dataset.ready === "true", { timeout: 180_000 })
  await page.waitForFunction(() => window.__ufoLab != null, { timeout: 60_000 })
  for (let i = 0; i < 36; i++) {
    if ((await meanCanvasLuma(page)) > 20) return
    await page.waitForTimeout(500)
  }
  throw new Error("scene stayed too dark after warm-up")
}

async function waitForServer(base: string): Promise<void> {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base)).ok) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error("preview server timeout")
}

type TourShot = { file: string; durationSec: number; label: string }

async function demoTourWithFrames(page: Page): Promise<TourShot[]> {
  const shots: TourShot[] = []
  let step = 0
  const snap = async (durationSec: number, label: string) => {
    await page.waitForTimeout(400)
    const file = path.join(framesDir, `step-${String(step).padStart(2, "0")}.png`)
    await captureShellPng(page, file)
    shots.push({ file, durationSec, label })
    step++
  }

  await snap(1.4, "intro-zuiko")

  await page.evaluate(() => window.__ufoLab!.setLensKey("summicron"))
  await page.waitForSelector("#lens-select", { state: "visible" })
  await page.waitForFunction(() => /summicron/i.test(document.querySelector("#lens-select")?.textContent ?? ""))
  await snap(2.2, "lens-summicron")

  await page.evaluate(() => window.__ufoLab!.setLensKey("sonnar"))
  await page.waitForFunction(() => /sonnar/i.test(document.querySelector("#lens-select")?.textContent ?? ""))
  await snap(1.8, "lens-sonnar")

  const canvas = page.locator("canvas").first()
  const box = await canvas.boundingBox()
  if (box) {
    await canvas.click({ position: { x: box.width * 0.3, y: box.height * 0.54 } })
  }
  await page.evaluate(() => window.__ufoLab!.focusSubject("sphere"))
  await page.waitForFunction(() => document.body.innerText.includes("sphere"))
  await snap(2.0, "focus-sphere")

  if (box) {
    await canvas.click({ position: { x: box.width * 0.68, y: box.height * 0.48 } })
  }
  await page.evaluate(() => window.__ufoLab!.focusSubject("torus"))
  await page.waitForFunction(() => document.body.innerText.includes("torus"))
  await snap(2.0, "focus-torus")

  await page.evaluate(() => window.__ufoLab!.focusSubject("cube"))
  await page.waitForFunction(() => document.body.innerText.includes("cube"))
  await snap(1.6, "focus-cube")

  return shots
}

function buildVideoFromShots(shots: TourShot[], output: string): void {
  const listPath = path.join(framesDir, "concat.txt")
  const lines: string[] = []
  for (const shot of shots) {
    const escaped = shot.file.replace(/'/g, "'\\''")
    lines.push(`file '${escaped}'`, `duration ${shot.durationSec}`)
  }
  const last = shots.at(-1)!
  lines.push(`file '${last.file.replace(/'/g, "'\\''")}'`)
  fs.writeFileSync(listPath, lines.join("\n"))

  const run = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      "-c:v",
      "libvpx-vp9",
      "-b:v",
      "1.4M",
      "-pix_fmt",
      "yuv420p",
      output,
    ],
    { encoding: "utf8" },
  )
  if (run.status !== 0) throw new Error(run.stderr || "ffmpeg concat failed")
}

const build = spawn("bun", ["run", "build"], { cwd: appRoot, stdio: "inherit" })
await new Promise<void>((resolve, reject) => {
  build.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("build failed"))))
})

const preview = spawn("bun", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], {
  cwd: appRoot,
  stdio: "ignore",
})

const appUrl = `http://127.0.0.1:${port}/?capture=1`
await waitForServer(`http://127.0.0.1:${port}/`)

fs.rmSync(framesDir, { recursive: true, force: true })
fs.mkdirSync(framesDir, { recursive: true })

const browser = await chromium.launch({ headless: true, args: SWIFT_ARGS })
const context = await browser.newContext({ viewport: VIEWPORT })
const page = await context.newPage()

const pageErrors: string[] = []
page.on("pageerror", (err) => pageErrors.push(String(err)))

await page.goto(appUrl, { waitUntil: "networkidle", timeout: 180_000 })
await waitScene(page)
await page.waitForTimeout(3500)

const introPng = await captureShellPng(page, shotPath)
const luma = await meanCanvasLuma(page)
if (luma <= 18) throw new Error(`screenshot too dark (mean ${luma.toFixed(1)})`)
const panelMean = panelMeanFromPng(introPng)

const tourShots = await demoTourWithFrames(page)
buildVideoFromShots(tourShots, videoPath)

await context.close()
await browser.close()
preview.kill()

const durationProbe = spawnSync(
  "ffprobe",
  ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", videoPath],
  { encoding: "utf8" },
)
const videoDuration = Number.parseFloat(durationProbe.stdout.trim())
if (!Number.isFinite(videoDuration) || videoDuration < 10 || videoDuration > 16) {
  throw new Error(`unexpected video duration ${durationProbe.stdout}`)
}

const report = {
  renderer: "webgl2",
  rendererNote: "Chromium with --use-angle=swiftshader (software WebGL2)",
  viewport: VIEWPORT,
  meanLuma: luma,
  panelMean,
  videoDurationSec: videoDuration,
  tourLabels: tourShots.map((s) => s.label),
  screenshot: shotPath,
  video: fs.existsSync(videoPath) ? videoPath : null,
  pageErrors,
}
fs.writeFileSync(path.join(artifacts, "ufo-lenses-lab-verify.json"), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))