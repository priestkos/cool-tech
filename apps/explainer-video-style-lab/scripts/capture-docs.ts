import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import {
  probeStagePixels,
  seekTimeline,
  trimLeadingBlackVideo,
  waitCompositeStageVisible,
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

async function prepareWebGlStyle(page: import('playwright').Page, seekSec = 4) {
  await page.getByTestId(`style-pick-${WEBGL_STYLE}`).click()
  await waitStageReady(page, 120_000)
  await seekTimeline(page, seekSec)
  await page.waitForTimeout(600)
  return waitCompositeStageVisible(page, 90_000)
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
const blackStyles: { id: string; probe: string }[] = []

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

  const shotPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await shotPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await shotPage.getByTestId('lab-shell').waitFor()
  await waitStageReady(shotPage)
  await waitCompositeStageVisible(shotPage)
  await shotPage.screenshot({ path: desktopPath, fullPage: false })

  const webglProbe = await prepareWebGlStyle(shotPage, 4.5)
  const webglRenderer = await readRenderer(shotPage)
  if (webglRenderer) renderer = webglRenderer.replace(/^WebGL renderer:\s*/, '')

  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobilePage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await mobilePage.getByTestId('lab-shell').waitFor()
  const mobileProbe = await prepareWebGlStyle(mobilePage, 4.5)
  await mobilePage.getByTestId('stage-panel').scrollIntoViewIfNeeded()
  await mobilePage.waitForTimeout(500)
  await waitCompositeStageVisible(mobilePage, 60_000)
  const finalMobileProbe = await probeStagePixels(mobilePage)
  if (!finalMobileProbe.ok) {
    throw new Error(`Mobile stage still near-black: ${JSON.stringify(finalMobileProbe)}`)
  }
  await mobilePage.screenshot({ path: mobilePath, fullPage: false })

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
  await prepareWebGlStyle(recordPage, 5)
  await recordPage.getByTestId('transport-play').click()
  await recordPage.waitForTimeout(2500)
  await recordPage.getByTestId(`style-pick-${CANVAS_STYLE}`).click()
  await waitStageReady(recordPage, 120_000)
  await seekTimeline(recordPage, 3)
  await waitCompositeStageVisible(recordPage)
  await recordPage.getByTestId('transport-play').click()
  await recordPage.waitForTimeout(3500)

  const rawVid = await recordPage.video()?.path()
  await recordPage.close()
  await browser.close()

  if (rawVid && fs.existsSync(rawVid)) {
    const trimmed = path.join(docsDir, 'explainer-demo-trimmed.webm')
    const skipSec = await trimLeadingBlackVideo(rawVid, trimmed)
    fs.copyFileSync(trimmed, videoPath)
    if (rawVid.includes('page@')) fs.unlinkSync(rawVid)
    fs.unlinkSync(trimmed)
    fs.copyFileSync(videoPath, path.join(artifactsDir, 'explainer-video-style-lab-demo.webm'))
    console.log(JSON.stringify({ videoTrimSkipSec: skipSec }, null, 2))
  }

  fs.writeFileSync(
    path.join(docsDir, 'capture-meta.json'),
    `${JSON.stringify(
      {
        renderer,
        capturedAtUtc: new Date().toISOString(),
        chromiumArgs: softwareGpuChromiumArgs(),
        screenshots: ['explainer-video-style-lab-desktop.png', 'explainer-video-style-lab-mobile.png'],
        mobileProbe: finalMobileProbe,
        desktopWebglProbe: webglProbe,
        mobileWebglProbe: mobileProbe,
        blackUnderLlvmpipe: blackStyles,
      },
      null,
      2,
    )}\n`,
  )
  console.log(
    JSON.stringify(
      { renderer, desktopPath, mobilePath, video: videoPath, mobileProbe: finalMobileProbe },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}