import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.GELATIN_LAB_PORT ?? '5311'
const base = `http://127.0.0.1:${PORT}/`
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'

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
  const data = fs.readFileSync(file)
  const png = PNG.sync.read(data)
  let sum = 0
  for (let i = 0; i < png.data.length; i += 4) {
    sum += png.data[i] + png.data[i + 1] + png.data[i + 2]
  }
  return sum / (png.data.length / 4) / 3
}

/** Heuristic: displaced water uses cyan-ish viewport pixels (not empty grey sky). */
function pngCyanPixelCount(file: string): number {
  const png = PNG.sync.read(fs.readFileSync(file))
  let count = 0
  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i]
    const g = png.data[i + 1]
    const b = png.data[i + 2]
    if (g > 90 && b > 110 && b >= r && g >= r * 0.85) count++
  }
  return count
}

function assertDisplacedWaterVisible(file: string, label: string) {
  const cyan = pngCyanPixelCount(file)
  if (cyan < 400) {
    throw new Error(
      `${label}: expected visible cyan water mesh (cyan pixels=${cyan}, file=${file})`,
    )
  }
}

async function trimWalkthroughVideo(
  inputPath: string,
  outputPath: string,
  skipSeconds: number,
  maxDurationSeconds = 38,
) {
  const skip = Math.max(0, skipSeconds - 0.25).toFixed(2)
  const proc = Bun.spawn(
    [
      'ffmpeg',
      '-y',
      '-ss',
      skip,
      '-i',
      inputPath,
      '-t',
      String(maxDurationSeconds),
      '-c:v',
      'libvpx-vp9',
      '-b:v',
      '1M',
      outputPath,
    ],
    { stdout: 'inherit', stderr: 'inherit' },
  )
  const code = await proc.exited
  if (code !== 0) {
    throw new Error(`ffmpeg trim failed with exit ${code}`)
  }
}

async function waitForViewerReady(page: import('playwright').Page, timeoutMs = 120_000) {
  await page.locator('[data-viewer-ready="true"]').waitFor({ timeout: timeoutMs })
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector('canvas')
      return Boolean(canvas && canvas.width > 80)
    },
    { timeout: timeoutMs },
  )
  await page.getByTestId('viewer-mounting').waitFor({ state: 'hidden', timeout: timeoutMs }).catch(() => undefined)
  await page.waitForTimeout(2500)
}

async function waitForBackendRemount(page: import('playwright').Page, backend: 'webgpu' | 'webgl2' | 'software') {
  await page.getByTestId(`backend-${backend}`).click()
  await page
    .waitForFunction(
      () => document.querySelector('[data-viewer-ready="false"]') !== null,
      { timeout: 15_000 },
    )
    .catch(() => undefined)
  await waitForViewerReady(page)
  const pattern =
    backend === 'webgl2' ? /webgl\s*2/i : backend === 'software' ? /software/i : /webgpu/i
  await page.getByTestId('backend-label').filter({ hasText: pattern }).waitFor({ timeout: 60_000 })
}

async function ensureWaterScene(page: import('playwright').Page) {
  await page.getByTestId('scene-water').click()
  await page.getByTestId('material-water-waves').click()
  await waitForViewerReady(page)
}

async function ensureDisplacement(page: import('playwright').Page, wantOn: boolean) {
  const on = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="displacement-toggle"]')
    return el?.getAttribute('data-checked') === 'true' || el?.getAttribute('aria-checked') === 'true'
  })
  if (on !== wantOn) await page.getByTestId('displacement-toggle').click()
  await waitForViewerReady(page)
}

async function switchBackend(page: import('playwright').Page, backend: 'webgpu' | 'webgl2' | 'software') {
  await waitForBackendRemount(page, backend)
}

async function captureViewport(page: import('playwright').Page, name: string) {
  const docsPath = path.join(docsDir, `${name}.png`)
  const artifactPath = path.join(artifactsDir, `gelatin-engine-lab-${name}.png`)
  await page.screenshot({ path: docsPath, fullPage: true, animations: 'disabled', timeout: 120_000 })
  fs.copyFileSync(docsPath, artifactPath)
  return { docsPath, artifactPath, mean: pngMeanLuminance(docsPath) }
}

const vite = Bun.spawn(
  ['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort', '--bypass-lock'],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: 'ignore',
    stderr: 'inherit',
  },
)

try {
  await waitForOk(base)
  fs.mkdirSync(docsDir, { recursive: true })
  fs.mkdirSync(artifactsDir, { recursive: true })

  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForViewerReady(page)
  await ensureWaterScene(page)
  await ensureDisplacement(page, true)
  const dispBadge = await page.getByText(/Displacement:/).first().innerText()
  if (!dispBadge.toLowerCase().includes('gpu-native') && !dispBadge.toLowerCase().includes('cpu-baked')) {
    throw new Error(`Expected displacement on, badge: ${dispBadge}`)
  }
  const dispOn = await captureViewport(page, 'desktop-1440x900-water-displacement-on')
  assertDisplacedWaterVisible(dispOn.docsPath, 'WebGPU displacement on')
  fs.copyFileSync(dispOn.docsPath, path.join(docsDir, 'desktop-1440x900.png'))
  fs.copyFileSync(dispOn.docsPath, path.join(artifactsDir, 'gelatin-engine-lab-desktop-1440x900.png'))

  await ensureDisplacement(page, false)
  const dispOff = await captureViewport(page, 'desktop-1440x900-water-displacement-off')

  if (Math.abs(dispOn.mean - dispOff.mean) < 0.2) {
    console.warn(
      `Warning: displacement on/off luminance close: ${dispOn.mean} vs ${dispOff.mean}`,
    )
  }

  await ensureDisplacement(page, true)
  await switchBackend(page, 'webgl2')
  const webgl2Badge = await page.getByText(/Displacement:/).first().innerText()
  if (!webgl2Badge.includes('CPU-baked')) {
    throw new Error(`WebGL2 should show CPU-baked displacement: ${webgl2Badge}`)
  }
  const webgl2Shot = await captureViewport(page, 'desktop-1440x900-webgl2-cpu-displacement-on')
  assertDisplacedWaterVisible(webgl2Shot.docsPath, 'WebGL2 CPU displacement on')

  await switchBackend(page, 'software')
  const swBadge = await page.getByText(/Displacement:/).first().innerText()
  if (!swBadge.includes('CPU-baked')) {
    throw new Error(`Software should show CPU-baked displacement: ${swBadge}`)
  }
  const softwareShot = await captureViewport(page, 'desktop-1440x900-software-cpu-displacement-on')
  assertDisplacedWaterVisible(softwareShot.docsPath, 'Software CPU displacement on')

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobile.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForViewerReady(mobile)
  await ensureWaterScene(mobile)
  await ensureDisplacement(mobile, true)
  const mobileShot = await captureViewport(mobile, 'mobile-390x844')

  const scrollW = await mobile.evaluate(() => document.documentElement.scrollWidth)
  const clientW = await mobile.evaluate(() => document.documentElement.clientWidth)
  if (scrollW > clientW + 2) {
    throw new Error(`Mobile horizontal overflow: ${scrollW} > ${clientW}`)
  }

  await page.close()

  const videoScratch = fs.mkdtempSync(path.join(import.meta.dir, '../.tmp-video-'))
  const videoContext = await browser.newContext({
    recordVideo: { dir: videoScratch, size: { width: 1440, height: 900 } },
    viewport: { width: 1440, height: 900 },
  })
  const walk = await videoContext.newPage()
  const videoRecordStart = Date.now()
  await walk.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await walk.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await waitForViewerReady(walk)
  await ensureWaterScene(walk)
  await ensureDisplacement(walk, true)
  const trimSkipSeconds = (Date.now() - videoRecordStart) / 1000
  await walk.waitForTimeout(2000)
  await walk.getByTestId('uniform-waveFreq').focus().catch(() => undefined)
  await walk.waitForTimeout(1500)
  await walk.getByRole('tab', { name: 'GLSL 300 es' }).click()
  await walk.waitForTimeout(1500)
  await walk.getByRole('tab', { name: 'CPU vertex' }).click()
  await walk.waitForTimeout(1500)
  await switchBackend(walk, 'webgl2')
  await walk.waitForTimeout(2500)
  await switchBackend(walk, 'software')
  await walk.waitForTimeout(2500)
  await walk.getByTestId('scene-constraints').click()
  await waitForViewerReady(walk)
  await walk.getByTestId('constraint-stack').click()
  await walk.waitForTimeout(2000)
  await walk.getByTestId('export-png').click()
  await walk.waitForTimeout(1500)

  const videoDocs = path.join(docsDir, 'walkthrough.webm')
  const videoArtifact = path.join(artifactsDir, 'gelatin-engine-lab-walkthrough.webm')
  const rawVideoPath = await walk.video()?.path()
  await walk.close()
  await videoContext.close()
  if (!rawVideoPath || !fs.existsSync(rawVideoPath)) {
    throw new Error('No walkthrough webm was recorded')
  }
  const trimmedTemp = path.join(docsDir, 'walkthrough-trimmed.webm')
  await trimWalkthroughVideo(rawVideoPath, trimmedTemp, trimSkipSeconds, 38)
  fs.copyFileSync(trimmedTemp, videoDocs)
  fs.copyFileSync(videoDocs, videoArtifact)
  fs.unlinkSync(trimmedTemp)
  fs.rmSync(videoScratch, { recursive: true, force: true })

  await browser.close()

  console.log(
    JSON.stringify(
      {
        renderer: 'software WebGPU/WebGL via ANGLE GL (llvmpipe)',
        displacementOn: dispOn.artifactPath,
        webgl2: `${artifactsDir}/gelatin-engine-lab-desktop-1440x900-webgl2-cpu-displacement-on.png`,
        software: `${artifactsDir}/gelatin-engine-lab-desktop-1440x900-software-cpu-displacement-on.png`,
        mobile: mobileShot.artifactPath,
        video: videoArtifact,
        displacementCheck: { on: dispOn.mean, off: dispOff.mean, dispBadge },
        webgl2Badge,
        swBadge,
      },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}