import fs from "node:fs"
import path from "node:path"
import { chromium } from "playwright"
import { chromiumExecutable, softwareGpuChromiumArgs } from "./software-chromium-args.ts"

const PORT = process.env.GLSL_LAB_PORT ?? "5295"
const base = `http://127.0.0.1:${PORT}/apps/glsl-studies-lab/`
const docsDir = path.join(import.meta.dir, "../docs")
const VIDEO_WIDTH = 1280
const VIDEO_HEIGHT = 720
const VIDEO_HOLD_MS = 3500
const VIDEO_FRAME_MS = 500

type StudyCalib = {
  studyId: string
  title: string
  canvasMean: number
  pixelSum: number
}

type VideoSegment = {
  title: string
  studyId: string
  canvasMean: number
  startSec: number
  endSec: number
}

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

async function readPixelSum(page: import("playwright").Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector("[data-testid=study-canvas]") as HTMLCanvasElement | null
    const attr = canvas?.getAttribute("data-pixel-sum")
    if (attr) return Number(attr)
    const gl = canvas?.getContext("webgl2")
    if (!canvas || !gl) return 0
    gl.finish()
    const pw = Math.min(96, canvas.width || 96)
    const ph = Math.min(72, canvas.height || 72)
    const pixels = new Uint8Array(pw * ph * 4)
    gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    let sum = 0
    for (let i = 0; i < pixels.length; i++) sum += pixels[i]
    return sum
  })
}

async function waitForRaf(page: import("playwright").Page, count = 2) {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let left = n
        const step = () => {
          left -= 1
          if (left <= 0) resolve()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    count,
  )
}

async function waitForStableCanvas(
  page: import("playwright").Page,
  studyId: string,
  expectedTitle: string,
  previousPixelSum: number | null,
) {
  await page.getByTestId("study-title").filter({ hasText: expectedTitle }).waitFor({ timeout: 90_000 })
  await page.waitForFunction(
    (id) => {
      const canvas = document.querySelector("[data-testid=study-canvas]")
      return (
        canvas?.getAttribute("data-shader-ready") === "1" &&
        canvas?.getAttribute("data-study-id") === id
      )
    },
    studyId,
    { timeout: 90_000 },
  )

  const minDelta = 25_000
  for (let attempt = 0; attempt < 150; attempt++) {
    await waitForRaf(page, 2)
    const sum = await readPixelSum(page)
    if (sum <= 0) {
      await page.waitForTimeout(80)
      continue
    }
    if (previousPixelSum != null && Math.abs(sum - previousPixelSum) < minDelta) {
      await page.waitForTimeout(80)
      continue
    }
    const stableA = sum
    await page.waitForTimeout(200)
    await waitForRaf(page, 2)
    const stableB = await readPixelSum(page)
    await page.waitForTimeout(200)
    await waitForRaf(page, 2)
    const stableC = await readPixelSum(page)
    if (
      Math.abs(stableB - stableA) < 1500 &&
      Math.abs(stableC - stableB) < 1500 &&
      (previousPixelSum == null || Math.abs(stableC - previousPixelSum) >= minDelta)
    ) {
      const title = await page.getByTestId("study-title").textContent()
      if (title?.trim() !== expectedTitle) {
        throw new Error(`Title drift during stable wait: ${title}`)
      }
      return stableC
    }
  }
  throw new Error(`Canvas pixels did not stabilize for ${studyId} (${expectedTitle})`)
}

async function selectStudyAndAssert(
  page: import("playwright").Page,
  testId: string,
  studyId: string,
  expectedTitle: string,
  previousPixelSum: number | null,
): Promise<StudyCalib> {
  await page.getByTestId(testId).click()
  await waitForStableCanvas(page, studyId, expectedTitle, previousPixelSum)
  const probe = path.join(docsDir, "_probe.png")
  await page.getByTestId("study-canvas").screenshot({ path: probe })
  const canvasMean = pngMeanLuminance(probe)
  if (canvasMean < 12) throw new Error(`Study ${studyId} rendered black (mean=${canvasMean})`)
  const pixelSum = await readPixelSum(page)
  return { studyId, title: expectedTitle, canvasMean, pixelSum }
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
const videoSegments: VideoSegment[] = []
let videoPixelSum: number | null = null

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const shotPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await shotPage.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await shotPage.getByTestId("lab-shell").waitFor({ timeout: 60_000 })
  meta.renderer = await shotPage.evaluate(() => {
    const canvas = document.querySelector("[data-testid=study-canvas]") as HTMLCanvasElement | null
    const gl = canvas?.getContext("webgl2")
    if (!gl) return "no WebGL2"
    const dbg = gl.getExtension("WEBGL_debug_renderer_info")
    if (!dbg) return "WebGL2"
    const vendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)
    const renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
    return `${vendor} · ${renderer}`
  })

  let shotPixelSum: number | null = null
  const animalCalib = await selectStudyAndAssert(
    shotPage,
    "study-animal-04",
    "animal/04",
    "Ridged butterfly wing scales",
    null,
  )
  shotPixelSum = animalCalib.pixelSum
  const animalMean = animalCalib.canvasMean
  await shotPage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-desktop-animal.png"),
    fullPage: true,
  })

  const terrainMean = (
    await selectStudyAndAssert(
      shotPage,
      "study-terrain-32",
      "terrain/32",
      "Backlit upland tree stand",
      shotPixelSum,
    )
  ).canvasMean
  await shotPage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-desktop-terrain.png"),
    fullPage: true,
  })
  await shotPage.close()

  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobilePage.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  let mobilePixelSum: number | null = null
  mobilePixelSum = (
    await selectStudyAndAssert(
      mobilePage,
      "study-animal-04",
      "animal/04",
      "Ridged butterfly wing scales",
      null,
    )
  ).pixelSum
  await mobilePage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-mobile-animal.png"),
    fullPage: true,
  })
  await selectStudyAndAssert(
    mobilePage,
    "study-plants-15",
    "plants/15",
    "Strawberry",
    mobilePixelSum,
  )
  await mobilePage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-mobile-plants.png"),
    fullPage: true,
  })
  await mobilePage.close()

  const videoPage = await browser.newPage({
    viewport: { width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
  })
  await videoPage.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await videoPage.getByTestId("lab-shell").waitFor({ timeout: 60_000 })
  const canvasBox = await videoPage.getByTestId("study-canvas").boundingBox()
  if (!canvasBox) throw new Error("Missing canvas box")
  meta.canvasCropBox = [
    Math.floor(canvasBox.x),
    Math.floor(canvasBox.y),
    Math.ceil(canvasBox.x + canvasBox.width),
    Math.ceil(canvasBox.y + canvasBox.height),
  ]

  const framesDir = path.join(docsDir, "_video-shots")
  fs.rmSync(framesDir, { recursive: true, force: true })
  fs.mkdirSync(framesDir, { recursive: true })
  let frameIndex = 0
  let timelineSec = 0

  const captureFrames = async (ms: number, calib?: StudyCalib) => {
    const shots = Math.max(1, Math.round(ms / VIDEO_FRAME_MS))
    for (let i = 0; i < shots; i++) {
      const framePath = path.join(framesDir, `shot-${String(frameIndex).padStart(4, "0")}.png`)
      await videoPage.screenshot({ path: framePath })
      const title = (await videoPage.getByTestId("study-title").textContent())?.trim() ?? ""
      const probe = path.join(docsDir, "_frame-probe.png")
      await videoPage.getByTestId("study-canvas").screenshot({ path: probe })
      const canvasMean = pngMeanLuminance(probe)
      if (canvasMean < 12) throw new Error(`Black frame at ${timelineSec}s`)
      if (calib) {
        if (title !== calib.title) {
          throw new Error(`Frame title "${title}" != "${calib.title}" at t=${timelineSec}s`)
        }
        if (Math.abs(canvasMean - calib.canvasMean) > 28) {
          throw new Error(
            `Frame canvas mean ${canvasMean} != ${calib.canvasMean} for ${calib.title} at t=${timelineSec}s`,
          )
        }
      }
      frameIndex += 1
      timelineSec += VIDEO_FRAME_MS / 1000
    }
  }

  const pushSegment = (calib: StudyCalib, startSec: number, endSec: number) => {
    videoSegments.push({
      title: calib.title,
      studyId: calib.studyId,
      canvasMean: calib.canvasMean,
      startSec,
      endSec,
    })
  }

  const recordStudy = async (testId: string, studyId: string, title: string) => {
    const segStart = timelineSec
    const calib = await selectStudyAndAssert(videoPage, testId, studyId, title, videoPixelSum)
    await captureFrames(VIDEO_HOLD_MS, calib)
    pushSegment(calib, segStart, timelineSec)
    videoPixelSum = calib.pixelSum
    return calib
  }

  await recordStudy("study-animal-04", "animal/04", "Ridged butterfly wing scales")
  await videoPage.getByTestId("play-pause").click()
  await captureFrames(2500)

  await recordStudy("study-terrain-32", "terrain/32", "Backlit upland tree stand")
  await videoPage.getByTestId("play-pause").click()
  await captureFrames(2500)

  await recordStudy("study-minerals-13", "minerals/13", "Bismuth hopper crystal")
  await captureFrames(2000)

  await videoPage.close()
  await browser.close()

  const target = path.join(docsDir, "glsl-studies-lab-demo-desktop.webm")
  const fps = 1000 / VIDEO_FRAME_MS
  const encode = Bun.spawnSync(
    [
      "ffmpeg",
      "-y",
      "-framerate",
      String(fps),
      "-i",
      path.join(framesDir, "shot-%04d.png"),
      "-c:v",
      "libvpx-vp9",
      "-pix_fmt",
      "yuv420p",
      target,
    ],
    { stdout: "pipe", stderr: "pipe" },
  )
  if (encode.exitCode !== 0) {
    throw new Error(`ffmpeg encode failed: ${encode.stderr.toString()}`)
  }
  fs.rmSync(framesDir, { recursive: true, force: true })
  const videoCheck = inspectVideoFrames(target)
  if (videoCheck.minMean < 12) {
    throw new Error(`Video has black frames (min mean=${videoCheck.minMean})`)
  }
  if (videoCheck.maxRightEdge > 40 && videoCheck.maxRightEdge < 200) {
    throw new Error(`Video gray letterbox band (edge mean=${videoCheck.maxRightEdge})`)
  }

  meta.videoSegments = videoSegments
  meta.desktopVideo = target
  meta.luminance = { animalMean, terrainMean }
  meta.videoFrameAudit = videoCheck
  const metaPath = path.join(docsDir, "capture-meta.json")
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`)

  const audit = Bun.spawnSync(["python3", path.join(import.meta.dir, "audit-video-sync.py"), metaPath, target], {
    stdout: "pipe",
    stderr: "pipe",
  })
  if (audit.exitCode !== 0) {
    throw new Error(audit.stderr.toString() || audit.stdout.toString())
  }
  console.log(audit.stdout.toString())
  console.log(JSON.stringify(meta, null, 2))
} finally {
  preview.kill()
}