import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { pickFreePort } from './pick-port.ts'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.EXPLAINER_LAB_PORT ?? String(await pickFreePort())
const base = `http://127.0.0.1:${PORT}/`
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'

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

async function assertSceneNotBlank(page: import('playwright').Page) {
  await page.waitForFunction(
    () => {
      const iframe = document.querySelector('[data-testid="demo-iframe"]') as HTMLIFrameElement | null
      const canvas = iframe?.contentDocument?.getElementById('explainer-canvas') as HTMLCanvasElement | null
      if (!canvas?.width) return false
      const ctx = canvas.getContext('2d')
      if (!ctx) return false
      const w = canvas.width
      const h = canvas.height
      const data = ctx.getImageData(Math.floor(w * 0.35), Math.floor(h * 0.35), 32, 32).data
      let vivid = 0
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]!
        const g = data[i + 1]!
        const b = data[i + 2]!
        if (Math.max(r, g, b) - Math.min(r, g, b) > 12 && r + g + b > 40) vivid++
      }
      return vivid > 80
    },
    undefined,
    { timeout: 45_000 },
  )
}

async function readRenderer(page: import('playwright').Page) {
  return page.getByTestId('renderer-string').textContent()
}

async function trimVideoLeadIn(src: string, dest: string, skipSec = 2.5) {
  const proc = Bun.spawn(
    ['ffmpeg', '-y', '-ss', String(skipSec), '-i', src, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', dest],
    { stdout: 'ignore', stderr: 'inherit' },
  )
  if ((await proc.exited) !== 0) throw new Error('ffmpeg failed')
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

try {
  await ensureViteRunning()
  await waitForOk(base)
  await waitForDemoAsset(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const warmup = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await warmup.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await warmup.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await waitStageReady(warmup)
  await assertSceneNotBlank(warmup)
  renderer = (await readRenderer(warmup))?.replace(/^WebGL renderer:\s*/, '') ?? renderer
  await warmup.close()

  const desktopPath = path.join(docsDir, 'explainer-video-style-lab-desktop.png')
  const mobilePath = path.join(docsDir, 'explainer-video-style-lab-mobile.png')
  const shotPage = await browser.newPage()
  await shotPage.goto(base, { waitUntil: 'networkidle' })
  await shotPage.getByTestId('lab-shell').waitFor()
  await shotPage.setViewportSize({ width: 1440, height: 900 })
  await waitStageReady(shotPage)
  await assertSceneNotBlank(shotPage)
  await shotPage.screenshot({ path: desktopPath, fullPage: false })

  await shotPage.getByTestId('style-pick-github-3d-skyline').click()
  await waitStageReady(shotPage, 120_000)
  await assertSceneNotBlank(shotPage)
  const webglRenderer = await readRenderer(shotPage)
  if (webglRenderer) renderer = webglRenderer.replace(/^WebGL renderer:\s*/, '')
  await shotPage.getByTestId('transport-play').click()
  await shotPage.waitForTimeout(1200)

  await shotPage.setViewportSize({ width: 390, height: 844 })
  await shotPage.getByTestId('stage-panel').scrollIntoViewIfNeeded()
  await shotPage.waitForTimeout(500)
  await assertSceneNotBlank(shotPage)
  await shotPage.screenshot({ path: mobilePath, fullPage: false })
  fs.copyFileSync(desktopPath, path.join(artifactsDir, 'explainer-video-style-lab-desktop.png'))
  fs.copyFileSync(mobilePath, path.join(artifactsDir, 'explainer-video-style-lab-mobile.png'))
  await shotPage.close()

  const videoPath = path.join(docsDir, 'explainer-video-style-lab-demo.webm')
  const recordPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
  })
  await recordPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await recordPage.getByTestId('lab-shell').waitFor()
  await waitStageReady(recordPage, 120_000)
  await recordPage.getByTestId('transport-play').click()
  await recordPage.waitForTimeout(3000)
  await recordPage.getByTestId('style-pick-kurzgesagt-cosmos').click()
  await waitStageReady(recordPage, 120_000)
  await recordPage.getByTestId('transport-play').click()
  await recordPage.waitForTimeout(3000)
  await recordPage.getByTestId('style-pick-github-3d-skyline').click()
  await waitStageReady(recordPage, 120_000)
  await recordPage.getByTestId('timeline-scrub').evaluate((el: HTMLInputElement) => {
    el.value = '5'
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await recordPage.waitForTimeout(1500)

  const rawVid = await recordPage.video()?.path()
  await recordPage.close()
  await browser.close()

  if (rawVid && fs.existsSync(rawVid)) {
    const trimmed = path.join(docsDir, 'explainer-demo-trimmed.webm')
    await trimVideoLeadIn(rawVid, trimmed, 2.5)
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
      },
      null,
      2,
    )}\n`,
  )
  console.log(JSON.stringify({ renderer, desktopPath, mobilePath, video: videoPath }, null, 2))
} finally {
  vite.kill()
}