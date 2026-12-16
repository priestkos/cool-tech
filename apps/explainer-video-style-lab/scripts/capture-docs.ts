import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import {
  assertStageReadyForCapture,
  measureStageMountCrop,
  seekUntilCompositePasses,
  startCaptureFlattenOverlay,
  stopCaptureFlattenOverlay,
  trimVideoToDrawnContent,
  waitBeforeRecording,
  waitCompositeStageVisible,
  waitLoadingOverlayHidden,
} from './capture-helpers.ts'
import { pickFreePort } from './pick-port.ts'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.EXPLAINER_LAB_PORT ?? String(await pickFreePort())
const base = `http://127.0.0.1:${PORT}/`
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'

const WEBGL_STYLE = 'github-3d-skyline'
const CANVAS_STYLE = 'vox-halftone'

async function waitForOk(url: string) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(250)
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function waitForDemoAsset(baseUrl: string) {
  const demo = `${baseUrl}vendor/explainer-video/demos/vox-halftone/index.html`
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(demo)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(250)
  }
  throw new Error(`timeout waiting for vendored demo at ${demo}`)
}

async function waitStageReady(page: import('playwright').Page, timeoutMs = 90_000) {
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stage-mount"]')?.getAttribute('data-stage-ready') === 'true',
    undefined,
    { timeout: timeoutMs },
  )
}

async function readRenderer(page: import('playwright').Page) {
  return page.getByTestId('renderer-string').textContent()
}

async function prepareWebGlStyleForCapture(page: import('playwright').Page) {
  await page.getByTestId(`style-pick-${WEBGL_STYLE}`).click()
  await waitStageReady(page, 120_000)
  const result = await seekUntilCompositePasses(page)
  await page.getByTestId('stage-mount').scrollIntoViewIfNeeded()
  return result
}

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const appRoot = path.join(import.meta.dir, '..')

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: appRoot,
  stdout: 'ignore',
  stderr: 'inherit',
})

async function ensureViteRunning() {
  await Bun.sleep(800)
  if (vite.exitCode !== null) throw new Error(`vite failed on port ${PORT}`)
}

let renderer = 'unknown'
let mobileSeekSec = 0
let mobileMountYavg = 0

try {
  await ensureViteRunning()
  await waitForOk(base)
  await waitForDemoAsset(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const desktopPath = path.join(docsDir, 'explainer-video-style-lab-desktop.png')
  const mobilePath = path.join(docsDir, 'explainer-video-style-lab-mobile.png')
  const mountCheckPath = path.join(docsDir, '.capture-mount-check.png')

  const shotPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await shotPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await shotPage.getByTestId('lab-shell').waitFor()
  await waitStageReady(shotPage)
  await waitCompositeStageVisible(shotPage)
  await shotPage.screenshot({ path: desktopPath, fullPage: false })

  const webglResult = await prepareWebGlStyleForCapture(shotPage)
  const webglRenderer = await readRenderer(shotPage)
  if (webglRenderer) renderer = webglRenderer.replace(/^WebGL renderer:\s*/, '')

  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobilePage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await mobilePage.getByTestId('lab-shell').waitFor()
  const mobileResult = await prepareWebGlStyleForCapture(mobilePage)
  mobileSeekSec = mobileResult.seekSec
  const mountGate = await assertStageReadyForCapture(mobilePage, mountCheckPath)
  mobileMountYavg = mountGate.mount.yavg
  await mobilePage.screenshot({ path: mobilePath, fullPage: false })
  await stopCaptureFlattenOverlay(mobilePage)
  if (fs.existsSync(mountCheckPath)) fs.unlinkSync(mountCheckPath)

  fs.copyFileSync(desktopPath, path.join(artifactsDir, 'explainer-video-style-lab-desktop.png'))
  fs.copyFileSync(mobilePath, path.join(artifactsDir, 'explainer-video-style-lab-mobile.png'))
  await shotPage.close()
  await mobilePage.close()

  const videoPath = path.join(docsDir, 'explainer-video-style-lab-demo.webm')
  const recordPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
  })
  await recordPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await recordPage.getByTestId('lab-shell').waitFor()
  await recordPage.getByTestId(`style-pick-${WEBGL_STYLE}`).click()
  await waitStageReady(recordPage, 120_000)
  await waitLoadingOverlayHidden(recordPage)
  await waitBeforeRecording(recordPage)
  await startCaptureFlattenOverlay(recordPage)
  await recordPage.waitForTimeout(250)
  await recordPage.getByTestId('transport-play').click()
  await recordPage.waitForTimeout(3200)
  await recordPage.getByTestId('transport-play').click()
  await recordPage.waitForTimeout(250)
  await recordPage.getByTestId(`style-pick-${CANVAS_STYLE}`).click()
  await waitLoadingOverlayHidden(recordPage, 120_000)
  await waitStageReady(recordPage, 120_000)
  await seekUntilCompositePasses(recordPage, [3, 4, 5, 6])
  const endMount = `/tmp/explainer-end-mount-${Date.now()}.png`
  await assertStageReadyForCapture(recordPage, endMount)
  fs.unlinkSync(endMount)
  await recordPage.getByTestId('transport-play').click()
  await recordPage.waitForTimeout(3200)
  await recordPage.getByTestId('transport-play').click()
  await seekUntilCompositePasses(recordPage, [3, 4, 5, 6])
  await waitLoadingOverlayHidden(recordPage)
  await recordPage.waitForTimeout(450)

  const stageCrop = await measureStageMountCrop(recordPage)
  await stopCaptureFlattenOverlay(recordPage)
  const rawVid = await recordPage.video()?.path()
  await recordPage.close()
  await browser.close()

  let videoTrim = { leadSec: 0, trailSec: 0 }
  if (rawVid && fs.existsSync(rawVid)) {
    const trimmed = path.join(docsDir, 'explainer-demo-trimmed.webm')
    videoTrim = await trimVideoToDrawnContent(rawVid, trimmed, stageCrop)
    fs.copyFileSync(trimmed, videoPath)
    if (rawVid.includes('page@')) fs.unlinkSync(rawVid)
    fs.unlinkSync(trimmed)
    fs.copyFileSync(videoPath, path.join(artifactsDir, 'explainer-video-style-lab-demo.webm'))
  }

  fs.writeFileSync(
    path.join(docsDir, 'capture-meta.json'),
    `${JSON.stringify(
      {
        renderer,
        capturedAtUtc: new Date().toISOString(),
        chromiumArgs: softwareGpuChromiumArgs(),
        screenshots: ['explainer-video-style-lab-desktop.png', 'explainer-video-style-lab-mobile.png'],
        mobileWebglSeekSec: mobileSeekSec,
        mobileMountYavg,
        mobileCompositeProbe: mobileResult.probe,
        desktopWebglSeekSec: webglResult.seekSec,
        videoTrim,
        blackUnderLlvmpipe: [],
        captureNotes:
          'capture=1 flattens WebGL into 2D canvas for iframe screenshots; seek 8–14s act-2 monolith; luminance gates on composite + stage-mount before shots/video.',
        blackStageRootCause:
          'Transparent 2D HUD over WebGL in iframe: headless element screenshots showed black while canvas readback had towers; fixed via capture-mode flatten in runtime/stage.js.',
      },
      null,
      2,
    )}\n`,
  )
  console.log(
    JSON.stringify(
      {
        renderer,
        desktopPath,
        mobilePath,
        video: videoPath,
        mobileSeekSec,
        mobileMountYavg,
        videoTrim,
      },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}