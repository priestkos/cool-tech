import fs from "node:fs"
import path from "node:path"
import { chromium } from "playwright"
import { chromiumExecutable, softwareGpuChromiumArgs } from "./software-chromium-args.ts"

const PORT = process.env.GLSL_LAB_PORT ?? "5295"
const base = `http://127.0.0.1:${PORT}/apps/glsl-studies-lab/`
const docsDir = path.join(import.meta.dir, "../docs")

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

async function assertStudyVisible(page: import("playwright").Page, testId: string) {
  await page.getByTestId(testId).click()
  await page.waitForTimeout(4000)
  const probe = path.join(docsDir, "_probe.png")
  await page.getByTestId("study-canvas").screenshot({ path: probe })
  const mean = pngMeanLuminance(probe)
  if (mean < 12) throw new Error(`Study ${testId} rendered black (mean=${mean})`)
  return mean
}

fs.mkdirSync(docsDir, { recursive: true })

const preview = Bun.spawn(
  ["bun", "run", "vite", "preview", "--port", PORT, "--host", "127.0.0.1", "--strictPort"],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: "ignore",
    stderr: "inherit",
  },
)

const meta: Record<string, unknown> = { base }

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const desktopPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: docsDir, size: { width: 1280, height: 720 } },
  })
  await desktopPage.goto(base, { waitUntil: "networkidle", timeout: 120_000 })
  await desktopPage.getByTestId("lab-shell").waitFor({ timeout: 60_000 })
  meta.renderer = await rendererString(desktopPage)

  const animalMean = await assertStudyVisible(desktopPage, "study-animal-04")
  await desktopPage.screenshot({ path: path.join(docsDir, "glsl-studies-lab-desktop-animal.png"), fullPage: true })
  await desktopPage.getByTestId("play-pause").click()
  await desktopPage.waitForTimeout(2000)

  const terrainMean = await assertStudyVisible(desktopPage, "study-terrain-32")
  await desktopPage.screenshot({
    path: path.join(docsDir, "glsl-studies-lab-desktop-terrain.png"),
    fullPage: true,
  })
  await desktopPage.waitForTimeout(1500)
  const desktopVideo = await desktopPage.video()?.path()
  await desktopPage.close()

  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobilePage.goto(base, { waitUntil: "networkidle", timeout: 120_000 })
  await assertStudyVisible(mobilePage, "study-animal-04")
  await mobilePage.screenshot({ path: path.join(docsDir, "glsl-studies-lab-mobile-animal.png"), fullPage: true })
  await assertStudyVisible(mobilePage, "study-plants-15")
  await mobilePage.screenshot({ path: path.join(docsDir, "glsl-studies-lab-mobile-plants.png"), fullPage: true })
  await mobilePage.close()
  await browser.close()

  if (desktopVideo && fs.existsSync(desktopVideo)) {
    const target = path.join(docsDir, "glsl-studies-lab-demo-desktop.webm")
    fs.copyFileSync(desktopVideo, target)
    meta.desktopVideo = target
  }

  meta.luminance = { animalMean, terrainMean }
  fs.writeFileSync(path.join(docsDir, "capture-meta.json"), `${JSON.stringify(meta, null, 2)}\n`)
  console.log(JSON.stringify(meta, null, 2))
} finally {
  preview.kill()
}