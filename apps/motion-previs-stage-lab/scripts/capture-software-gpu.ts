import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium, type Page } from 'playwright'
import { PNG } from 'pngjs'
import { chromiumExecutable, webgl2SwiftShaderArgs } from './software-chromium-args.ts'

const appRoot = path.join(import.meta.dir, '..')
const artifacts = '/opt/cursor/artifacts'
const distDir = path.join(appRoot, 'dist')
const PORT = 4173 + Math.floor(Math.random() * 200)
const origin = `http://127.0.0.1:${PORT}/`

fs.mkdirSync(artifacts, { recursive: true })

function meanCanvasLumaFromPng(buf: Buffer): number {
  const png = PNG.sync.read(buf)
  let sum = 0
  let n = 0
  for (let y = 0; y < png.height; y += 8) {
    for (let x = 0; x < png.width; x += 8) {
      const i = (png.width * y + x) << 2
      sum += png.data[i]! + png.data[i + 1]! + png.data[i + 2]!
      n++
    }
  }
  return sum / n / 3
}

async function largestVisibleStageCanvas(page: Page) {
  return page.evaluate(() => {
    const nodes = [...document.querySelectorAll('canvas[data-engine^="three.js"]')]
    const visible = nodes.filter((node) => {
      const el = node as HTMLElement
      const rect = el.getBoundingClientRect()
      return rect.width >= 80 && rect.height >= 80 && getComputedStyle(el).visibility !== 'hidden'
    })
    visible.sort(
      (a, b) =>
        b.getBoundingClientRect().width * b.getBoundingClientRect().height -
        a.getBoundingClientRect().width * a.getBoundingClientRect().height,
    )
    const top = visible[0]
    if (!top) return null
    const rect = top.getBoundingClientRect()
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
  })
}

async function meanStageCanvasLuma(page: Page): Promise<number> {
  let box: { x: number; y: number; width: number; height: number } | null = null
  for (let i = 0; i < 30; i++) {
    box = await largestVisibleStageCanvas(page)
    if (box && box.width >= 80) break
    await page.waitForTimeout(2000)
  }
  if (!box) throw new Error('no visible Three.js canvas')
  const buf = await page.screenshot({
    type: 'png',
    clip: box,
    animations: 'disabled',
    timeout: 60_000,
  })
  return meanCanvasLumaFromPng(buf)
}

async function assertCanvasNotBlack(page: Page, label: string): Promise<number> {
  const mean = await meanStageCanvasLuma(page)
  if (mean <= 12) {
    throw new Error(`${label}: canvas too dark (mean RGB ${mean.toFixed(1)})`)
  }
  return mean
}

async function waitForLabReady(page: Page): Promise<void> {
  await page.waitForSelector('[data-testid="cool-tech-lab-banner"]', { timeout: 120_000 })
  await page.waitForTimeout(10_000)
}

async function dismissWelcomeIfPresent(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog')
  if (await dialog.isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Close guide' }).click()
    await dialog.waitFor({ state: 'hidden', timeout: 30_000 })
  }
}

async function switchToFullStageViewport(page: Page): Promise<void> {
  await page.evaluate(() => {
    const btn = document.querySelector<HTMLButtonElement>(
      'button[title="Full-Width 3D Virtual Soundstage (Orbit & Blocking View)"]',
    )
    btn?.click()
  })
  await page.waitForTimeout(2500)
}

async function collapseSidebarsForMobile(page: Page): Promise<void> {
  await page.getByTitle('Hide Shot Bible (Collapse Left Sidebar)').click({ timeout: 10_000 }).catch(() => {})
  await page.getByTitle('Collapse Parameters Deck').click({ timeout: 10_000 }).catch(() => {})
  await page.waitForTimeout(800)
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('dist/ missing — run bun run build first')
}

const preview = spawn(
  'bun',
  ['x', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'],
  {
    cwd: appRoot,
    stdio: 'ignore',
    env: { ...process.env, NODE_ENV: 'production' },
  },
)

async function waitForPreviewReady(url: string, attempts = 30): Promise<void> {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (res.ok) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`preview server not ready at ${url}`)
}

await waitForPreviewReady(origin)

const report: Record<string, unknown> = {
  capturedAtUtc: new Date().toISOString(),
  chromium: chromiumExecutable,
  chromiumArgs: webgl2SwiftShaderArgs(),
  origin,
  frames: [] as { label: string; meanLuma: number }[],
}

try {
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    headless: true,
    args: webgl2SwiftShaderArgs(),
  })

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true,
    recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } },
  })

  await context.addInitScript(() => {
    localStorage.setItem('comfy_ai_director_welcome_dismissed_v1', JSON.stringify(true))
  })

  const page = await context.newPage()
  const video = page.video()

  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await dismissWelcomeIfPresent(page)
  await waitForLabReady(page)
  await switchToFullStageViewport(page)

  const desktopMean = await assertCanvasNotBlack(page, 'desktop-1440x900')
  const desktopPath = path.join(artifacts, 'desktop.png')
  await page.screenshot({ path: desktopPath, fullPage: false, animations: 'disabled' })
  report.frames.push({ label: 'desktop.png', meanLuma: desktopMean })

  await page.setViewportSize({ width: 390, height: 844 })
  await collapseSidebarsForMobile(page)
  await switchToFullStageViewport(page)
  const mobileMean = await assertCanvasNotBlack(page, 'mobile-390x844')
  const mobilePath = path.join(artifacts, 'mobile.png')
  await page.screenshot({ path: mobilePath, fullPage: false, animations: 'disabled' })
  report.frames.push({ label: 'mobile.png', meanLuma: mobileMean })

  await page.getByTestId('cool-tech-lab-banner').click().catch(() => {})
  await page.keyboard.press('ArrowRight').catch(() => {})
  await page.waitForTimeout(2500)

  await page.close()
  await context.close()
  await browser.close()

  const rawVideo = await video?.path()
  const walkthroughPath = path.join(artifacts, 'walkthrough.webm')
  if (rawVideo && fs.existsSync(rawVideo)) {
    const ff = spawn(
      'ffmpeg',
      ['-y', '-i', rawVideo, '-c:v', 'libvpx-vp9', '-b:v', '180k', '-an', '-t', '45', walkthroughPath],
      { stdio: 'inherit' },
    )
    await new Promise<void>((resolve, reject) => {
      ff.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))))
    })
  } else {
    throw new Error('walkthrough video not recorded')
  }

  report.artifacts = {
    desktop: desktopPath,
    mobile: mobilePath,
    walkthrough: walkthroughPath,
  }
  report.pass = true

  const metaPath = path.join(appRoot, 'docs', 'software-gpu-capture.json')
  fs.mkdirSync(path.dirname(metaPath), { recursive: true })
  fs.writeFileSync(metaPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(JSON.stringify(report, null, 2))
} finally {
  preview.kill()
}