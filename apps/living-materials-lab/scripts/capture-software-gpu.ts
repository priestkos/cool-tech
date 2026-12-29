import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { chromium } from "playwright"
import { PNG } from "pngjs"
import {
  chromiumExecutable,
  softwareGpuChromiumArgs,
  softwareGpuChromiumEnv,
} from "./software-chromium-args.ts"

const appRoot = path.join(import.meta.dir, "..")
const artifacts = "/opt/cursor/artifacts"
const distDir = path.join(appRoot, "dist")
const PORT = 4173 + Math.floor(Math.random() * 200)
const origin = `http://127.0.0.1:${PORT}/`

fs.mkdirSync(artifacts, { recursive: true })

function meanLuma(buf: Buffer): number {
  const png = PNG.sync.read(buf)
  let sum = 0
  let n = 0
  for (let y = 0; y < png.height; y += 4) {
    for (let x = 0; x < png.width; x += 4) {
      const i = (png.width * y + x) << 2
      sum += png.data[i]! + png.data[i + 1]! + png.data[i + 2]!
      n++
    }
  }
  return sum / n / 3
}

function nonBlackRatio(buf: Buffer, threshold = 12): number {
  const png = PNG.sync.read(buf)
  let bright = 0
  let n = 0
  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i]!
    const g = png.data[i + 1]!
    const b = png.data[i + 2]!
    if (r > threshold || g > threshold || b > threshold) bright++
    n++
  }
  return bright / n
}

if (!fs.existsSync(path.join(distDir, "index.html"))) {
  throw new Error("dist/ missing — run bun run build first")
}

const preview = spawn(
  "bun",
  ["x", "vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
  { cwd: appRoot, stdio: "ignore" },
)

async function waitReady(url: string) {
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`preview not ready: ${url}`)
}

const errors: string[] = []
const shots: { label: string; path: string; mean: number; ratio: number }[] = []

try {
  await waitReady(origin)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    headless: true,
    args: softwareGpuChromiumArgs(),
    env: softwareGpuChromiumEnv(),
  })
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: artifacts, size: { width: 1280, height: 720 } },
  })
  const page = await context.newPage()
  page.on("pageerror", (e) => errors.push(String(e)))
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text())
  })

  let adapterInfo = ""
  await page.addInitScript(() => {
    const log = (msg: string) => {
      ;(window as unknown as { __lmGpuLog?: string }).__lmGpuLog = msg
    }
    if (!navigator.gpu) {
      log("no navigator.gpu")
      return
    }
    void navigator.gpu.requestAdapter().then((adapter) => {
      if (!adapter) {
        log("requestAdapter returned null")
        return
      }
      log(`adapter: ${adapter.info?.device ?? adapter.info?.description ?? "ok"}`)
    })
  })

  await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await page.waitForTimeout(3000)
  adapterInfo =
    (await page.evaluate(() => (window as unknown as { __lmGpuLog?: string }).__lmGpuLog)) ?? ""

  const canvas = page.locator("canvas").first()
  await canvas.waitFor({ state: "visible", timeout: 120_000 })
  await page.waitForTimeout(12000)

  const fallbackVisible = await page.getByText("WebGPU not available").isVisible().catch(() => false)
  if (fallbackVisible) {
    throw new Error(`WebGPU fallback visible; adapterInfo=${adapterInfo || "n/a"}`)
  }

  async function snap(label: string, file: string) {
    const shotPath = path.join(artifacts, file)
    const buf = await canvas.screenshot({ path: shotPath, animations: "disabled", timeout: 120_000 })
    const mean = meanLuma(buf)
    const ratio = nonBlackRatio(buf)
    shots.push({ label, path: shotPath, mean, ratio })
    if (mean <= 18 || ratio < 0.02) {
      throw new Error(`${label}: canvas too dark (mean=${mean.toFixed(1)}, brightRatio=${ratio.toFixed(4)})`)
    }
  }

  await snap("crystal-text-dusk", "living-materials-lab-crystal-dusk.png")

  await page.selectOption("#mat-type", "liquid")
  await page.selectOption("#preset-select", { label: /citrus/i }).catch(() => page.selectOption("#preset-select", "citrus"))
  await page.waitForTimeout(6000)
  await snap("liquid-citrus", "living-materials-lab-liquid-citrus.png")

  await page.selectOption("#form-select", "heart")
  await page.selectOption("#mat-type", "scales")
  await page.selectOption("#env-select", "ember")
  await page.waitForTimeout(6000)
  await snap("scales-heart-ember", "living-materials-lab-scales-heart.png")

  const box = await canvas.boundingBox()
  if (box) {
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.55)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.45, { steps: 12 })
    await page.mouse.up()
    await page.waitForTimeout(2000)
  }

  await page.close()
  await context.close()
  await browser.close()

  const videoDir = fs.readdirSync(artifacts).find((f) => f.endsWith(".webm"))
  const videoPath = videoDir ? path.join(artifacts, videoDir) : null
  if (videoPath) {
    const target = path.join(artifacts, "living-materials-lab-software-gpu.webm")
    fs.renameSync(videoPath, target)
  }

  const report = {
    pass: true,
    adapterInfo,
    shots,
    video: path.join(artifacts, "living-materials-lab-software-gpu.webm"),
    errors: errors.length,
  }
  fs.writeFileSync(
    path.join(artifacts, "living-materials-lab-webgpu-verify.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  )
  console.log(JSON.stringify(report, null, 2))
  const noisy = errors.filter(
    (e) =>
      !/Instance dropped|GPUPipelineError|popErrorScope|getCompilationInfo/.test(e),
  )
  if (noisy.length > 0) throw new Error(`Console/page errors: ${noisy.join(" | ")}`)
} catch (e) {
  const fail = {
    pass: false,
    adapterInfo: "",
    shots,
    error: e instanceof Error ? e.message : String(e),
    stderr: errors,
  }
  fs.writeFileSync(
    path.join(artifacts, "living-materials-lab-webgpu-verify.json"),
    `${JSON.stringify(fail, null, 2)}\n`,
  )
  console.error(JSON.stringify(fail, null, 2))
  throw e
} finally {
  preview.kill()
}