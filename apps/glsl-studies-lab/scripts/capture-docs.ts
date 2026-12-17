import fs from "node:fs"
import path from "node:path"
import { chromium } from "playwright"
import { chromiumExecutable, softwareGpuChromiumArgs } from "./software-chromium-args.ts"

const PORT = process.env.GLSL_LAB_PORT ?? "5295"
const base = `http://127.0.0.1:${PORT}/apps/glsl-studies-lab/`
const docsDir = path.join(import.meta.dir, "../docs")
const VIDEO_WIDTH = 1280
const VIDEO_HEIGHT = 720

async function waitForOk(url: string) {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

function pngMeanLuminance(file: string): number {
  const py =
    "from PIL import Image; import sys; im=Image.open(sys.argv[1]).convert('RGB'); px=im.getdata(); print(sum(sum(p) for p in px)/(len(px)*3))"
  const proc = Bun.spawnSync(["python3", "-c", py, file], { stdout: "pipe", stderr: "pipe" })
  if (proc.exitCode !== 0) throw new Error(`PIL failed: ${proc.stderr.toString()}`)
  return Number(proc.stdout.toString().trim())
}

function pngRightEdgeMean(file: string): number {
  const py = `
from PIL import Image
import sys
im = Image.open(sys.argv[1]).convert("RGB")
w, h = im.size
col = max(0, w - 8)
strip = im.crop((col, 0, w, h)).getdata()
print(sum(sum(p) for p in strip) / (len(strip) * 3))
`
  const proc = Bun.spawnSync(["python3", "-c", py, file], { stdout: "pipe", stderr: "pipe" })
  if (proc.exitCode !== 0) throw new Error(`PIL failed: ${proc.stderr.toString()}`)
  return Number(proc.stdout.toString().trim())
}

async function rendererString(page: import("playwright").Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("[data-testid=study-canvas]") as HTMLCanvasElement | null
    const gl = canvas?.getContext("webgl2")
    if (!gl) return "no WebGL2 context"
    const dbg = gl.getExtension("WEBGL_debug_renderer_info")
    if (!dbg) return "WebGL2 (no debug_renderer_info)"
    const vendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)
    const renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
    return `${vendor} · ${renderer}`
  })
}

async function waitForShaderReady(page: import("playwright").Page, studyId: string) {
  await page.waitForFunction(
    (id) => {
      const canvas = document.querySelector("[data-testid=study-canvas]")
      if (!canvas) return false
      return (
        canvas.getAttribute("data-shader-ready") === "1" &&
        canvas.getAttribute("data-study-id") === id
      )
    },
    studyId,
    { timeout: 90_000 },
  )
  await page.getByTestId("status-line").waitFor({ state: "visible" })
  await page.waitForFunction(() => {
    const line = document.querySelector("[data-testid=status-line]")
    const text = line?.textContent ?? ""
    return text.startsWith("WebGL2 ·") && !text.toLowerCase().includes("failed")
  })
  await page.waitForTimeout(600)
}

async function selectStudyAndAssert(
  page: import("playwright").Page,
  testId: string,
  studyId: string,
  expectedTitle: string,
) {
  await page.getByTestId(testId).click()
  await page.getByTestId("study-title").waitFor({ state: "visible" })
  const title = await page.getByTestId("study-title").textContent()
  if (title?.trim() !== expectedTitle) {
    throw new Error(`Title mismatch for ${studyId}: got "${title}", expected "${expectedTitle}"`)
  }
  await waitForShaderReady(page, studyId)
  const probe = path.join(docsDir, "_probe.png")
  await page.getByTestId("study-canvas").screenshot({ path: probe })
  const mean = pngMeanLuminance(probe)
  if (mean < 12) throw new Error(`Study ${studyId} rendered black (mean=${mean})`)
  return mean
}

function inspectVideoFrames(webmPath: string): { frameCount: number; minMean: number; maxRightEdge: number } {
  const framesDir = path.join(docsDir, "_video-frames")
  fs.rmSync(framesDir, { recursive: true, force: true })
  fs.mkdirSync(framesDir, { recursive: true })
  const pattern = path.join(framesDir, "f-%04d.png")
  const proc = Bun.spawnSync(
    ["ffmpeg", "-y", "-i", webmPath, "-vf", "fps=2", pattern],
    { stdout: "pipe", stderr: "pipe" },
  )
  if (proc.exitCode !== 0) {
    throw new Error(`ffmpeg extract failed: ${proc.stderr.toString()}`)
  }
  const frames = fs.readdirSync(framesDir).filter((f) => f.endsWith(".png")).sort()
  if (frames.length === 0) throw new Error("No frames extracted from demo video")
  let minMean = Number.POSITIVE_INFINITY
  let maxRightEdge = 0
  for (const frame of frames) {
    const full = path.join(framesDir, frame)
    minMean = Math.min(minMean, pngMeanLuminance(full))
    maxRightEdge = Math.max(maxRightEdge, pngRightEdgeMean(full))
  }
  fs.rmSync(framesDir, { recursive: true, force: true })
  return { frameCount: frames.length, minMean, maxRightEdge }
}

fs.mkdirSync(docsDir, { recursive: true })

const preview = Bun.spawn(
  ["bun", "run", "vite", "preview", "--port", PORT, "--host", "127.0.0.1", "--strictPort", "--bypass-lock"],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: "ignore",
    stderr: "inherit",
  },
)

const meta: Record<string, unknown> = { base, videoSize: `${VIDEO_WIDTH}x${VIDEO_HEIGHT}` }

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const shotPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await shotPage.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await shotPage.getByTestId("lab-shell").waitFor({ timeout: 60_000 })
  meta.renderer = await rendererString(shotPage)

  const animalMean = await selectStudyAndAssert(
    shotPage,
    "study-animal-04",
    "animal/04",
    "Ridged butterfly wing scales",
  )
  await shotPage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-desktop-animal.png"),
    fullPage: true,
  })

  const terrainMean = await selectStudyAndAssert(
    shotPage,
    "study-terrain-32",
    "terrain/32",
    "Backlit upland tree stand",
  )
  await shotPage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-desktop-terrain.png"),
    fullPage: true,
  })
  await shotPage.close()

  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobilePage.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await selectStudyAndAssert(
    mobilePage,
    "study-animal-04",
    "animal/04",
    "Ridged butterfly wing scales",
  )
  await mobilePage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-mobile-animal.png"),
    fullPage: true,
  })
  await selectStudyAndAssert(
    mobilePage,
    "study-plants-15",
    "plants/15",
    "Strawberry",
  )
  await mobilePage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-mobile-plants.png"),
    fullPage: true,
  })
  await mobilePage.close()

  const videoPage = await browser.newPage({
    viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
    recordVideo: { dir: docsDir, size: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT } },
  })
  await videoPage.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await videoPage.getByTestId("lab-shell").waitFor({ timeout: 60_000 })

  await selectStudyAndAssert(
    videoPage,
    "study-animal-04",
    "animal/04",
    "Ridged butterfly wing scales",
  )
  await videoPage.getByTestId("play-pause").click()
  await videoPage.waitForTimeout(2500)

  await selectStudyAndAssert(
    videoPage,
    "study-terrain-32",
    "terrain/32",
    "Backlit upland tree stand",
  )
  await videoPage.waitForTimeout(2000)
  await videoPage.getByTestId("play-pause").click()
  await videoPage.waitForTimeout(2500)

  await selectStudyAndAssert(
    videoPage,
    "study-minerals-13",
    "minerals/13",
    "Bismuth hopper crystal",
  )
  await videoPage.waitForTimeout(2000)

  const rawVideo = await videoPage.video()?.path()
  await videoPage.close()
  await browser.close()

  if (!rawVideo || !fs.existsSync(rawVideo)) throw new Error("Missing Playwright video output")
  const target = path.join(docsDir, "glsl-studies-lab-demo-desktop.webm")
  fs.copyFileSync(rawVideo, target)
  const videoCheck = inspectVideoFrames(target)
  if (videoCheck.minMean < 12) {
    throw new Error(`Video has black frames (min mean=${videoCheck.minMean})`)
  }
  if (videoCheck.maxRightEdge > 40 && videoCheck.maxRightEdge < 200) {
    throw new Error(
      `Video shows gray letterbox band on right (edge mean=${videoCheck.maxRightEdge})`,
    )
  }

  meta.desktopVideo = target
  meta.luminance = { animalMean, terrainMean }
  meta.videoFrameAudit = videoCheck
  fs.writeFileSync(path.join(docsDir, "capture-meta.json"), `${JSON.stringify(meta, null, 2)}\n`)
  console.log(JSON.stringify(meta, null, 2))
} finally {
  preview.kill()
}