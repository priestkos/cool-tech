import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, type Page } from "playwright"
import { PNG } from "pngjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(__dirname, "..")
const artifacts = "/opt/cursor/artifacts"
const port = 4183
const shotPath = path.join(artifacts, "ufo-lenses-lab-demo.png")
const videoPath = path.join(artifacts, "ufo-lenses-lab-demo.webm")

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

async function waitScene(page: Page): Promise<void> {
  await page.waitForFunction(() => document.body.dataset.ready === "true", { timeout: 180_000 })
  for (let i = 0; i < 30; i++) {
    if ((await meanCanvasLuma(page)) > 22) return
    await page.waitForTimeout(600)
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

const build = spawn("bun", ["run", "build"], { cwd: appRoot, stdio: "inherit" })
await new Promise<void>((resolve, reject) => {
  build.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("build failed"))))
})

const preview = spawn("bun", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], {
  cwd: appRoot,
  stdio: "ignore",
})

const base = `http://127.0.0.1:${port}/`
await waitForServer(base)

const browser = await chromium.launch({ headless: true, args: SWIFT_ARGS })
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: artifacts, size: { width: 1280, height: 720 } },
})
const page = await context.newPage()
const pageErrors: string[] = []
page.on("pageerror", (e) => pageErrors.push(String(e)))

await page.goto(base, { waitUntil: "networkidle", timeout: 180_000 })
await waitScene(page)

const renderer =
  (await page.evaluate(() => document.querySelector("canvas")?.dataset.renderer ?? "webgl2")) || "webgl2"

await page.locator("canvas").first().screenshot({ path: shotPath, animations: "disabled" })
const luma = await meanCanvasLuma(page)
if (luma <= 18) throw new Error(`screenshot too dark (mean ${luma.toFixed(1)})`)

await page.locator("#lens-select").click()
await page.getByRole("option", { name: /Summicron/i }).click()
await page.waitForTimeout(3500)

await page.locator("canvas").first().click({ position: { x: 380, y: 340 } })
await page.waitForTimeout(2500)

await page.locator("#lens-select").click()
await page.getByRole("option", { name: /Sonnar/i }).click()
await page.waitForTimeout(2500)

const pageVideo = page.video()
await context.close()
await browser.close()
preview.kill()

if (pageVideo) {
  const recorded = await pageVideo.path()
  if (recorded && fs.existsSync(recorded)) {
    try {
      fs.renameSync(recorded, videoPath)
    } catch {
      fs.copyFileSync(recorded, videoPath)
    }
  }
}

const report = {
  renderer,
  rendererNote: "Chromium with --use-angle=swiftshader (software WebGL2)",
  meanLuma: luma,
  screenshot: shotPath,
  video: fs.existsSync(videoPath) ? videoPath : null,
  pageErrors,
}
fs.writeFileSync(path.join(artifacts, "ufo-lenses-lab-verify.json"), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))