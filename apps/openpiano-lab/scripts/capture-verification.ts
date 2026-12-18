/**
 * Software-GPU WebGL2 verification captures for OpenPiano Lab.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(__dirname, '..')
const artifacts = '/opt/cursor/artifacts'
const docs = path.join(appRoot, 'docs')
fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(docs, { recursive: true })

const build = spawn('bun', ['x', 'vite', 'build'], { cwd: appRoot, stdio: 'inherit' })
await new Promise<void>((resolve, reject) => {
  build.on('exit', (code: number | null) =>
    code === 0 ? resolve() : reject(new Error('build failed')),
  )
})

const PORT = 4173
const base = `http://127.0.0.1:${PORT}/`

function luminanceStats(png: PNG) {
  const { width, height, data } = png
  let sum = 0
  let sumSq = 0
  let n = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (width * y + x) << 2
      const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
      sum += l
      sumSq += l * l
      n++
    }
  }
  const mean = sum / n
  const variance = sumSq / n - mean * mean
  return { mean, variance }
}

function canvasRegionStats(png: PNG, canvasBox: { x: number; y: number; w: number; h: number }) {
  const { width, data } = png
  let sum = 0
  let sumSq = 0
  let n = 0
  const x0 = Math.max(0, Math.floor(canvasBox.x))
  const y0 = Math.max(0, Math.floor(canvasBox.y))
  const x1 = Math.min(png.width, Math.ceil(canvasBox.x + canvasBox.w))
  const y1 = Math.min(png.height, Math.ceil(canvasBox.y + canvasBox.h))
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (width * y + x) << 2
      const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
      sum += l
      sumSq += l * l
      n++
    }
  }
  const mean = sum / n
  const variance = sumSq / n - mean * mean
  return { mean, variance, samples: n }
}

async function freezeWebGlCanvas(page: import('playwright').Page) {
  await page.evaluate(() => {
    const canvas = document.querySelector('#scene') as HTMLCanvasElement | null
    if (!canvas) return
    const still = document.createElement('img')
    still.src = canvas.toDataURL('image/png')
    still.id = 'scene-still'
    still.setAttribute('role', 'img')
    still.style.width = '100%'
    still.style.height = '100%'
    still.style.display = 'block'
    canvas.replaceWith(still)
    document.getElementById('player')?.classList.remove('quiet', 'playing', 'pending')
  })
}

async function verifyScreenshot(file: string, page: import('playwright').Page) {
  const buf = fs.readFileSync(file)
  const png = PNG.sync.read(buf)
  const full = luminanceStats(png)
  const box =
    (await page.locator('#scene').boundingBox()) ??
    (await page.locator('#scene-still').boundingBox())
  if (!box) throw new Error('canvas missing for luminance check')
  const region = canvasRegionStats(png, { x: box.x, y: box.y, w: box.width, h: box.height })
  const ok =
    full.mean > 8 &&
    full.variance > 120 &&
    region.mean > 6 &&
    region.variance > 80 &&
    region.samples > 1000
  return { ok, full, region }
}

async function waitForPianoReady(page: import('playwright').Page) {
  await page.waitForSelector('#scene', { timeout: 120_000 })
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector('#scene') as HTMLCanvasElement | null
      if (!canvas || canvas.width < 64) return false
      const gl = canvas.getContext('webgl2')
      return !!gl
    },
    { timeout: 120_000 },
  )
  await page.waitForSelector('#play:not([disabled])', { timeout: 120_000 })
}

const preview = spawn('bun', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(PORT)], {
  cwd: appRoot,
  stdio: 'ignore',
})
await new Promise((r) => setTimeout(r, 2500))

const browserArgs = [
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--use-gl=angle',
  '--use-angle=swiftshader',
]

try {
  const browser = await chromium.launch({ args: browserArgs })
  const desktopPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors: string[] = []
  desktopPage.on('pageerror', (e) => errors.push(String(e)))
  desktopPage.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  await desktopPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForPianoReady(desktopPage)
  await desktopPage.evaluate(() => document.getElementById('player')?.classList.remove('quiet'))
  await desktopPage.click('#play', { force: true })
  for (let i = 0; i < 16; i++) {
    await desktopPage.waitForTimeout(500)
    await desktopPage.mouse.move(400 + i * 10, 400)
  }
  await desktopPage.click('#camera', { force: true, timeout: 5000 }).catch(() => {})
  await desktopPage.locator('#angles input').nth(2).click({ force: true, timeout: 3000 }).catch(() => {})
  await desktopPage.click('#play', { force: true })
  await desktopPage.waitForTimeout(300)
  await freezeWebGlCanvas(desktopPage)
  await desktopPage.addStyleTag({
    content: '*{animation:none!important;transition:none!important}',
  })

  const desktopArt = path.join(artifacts, 'openpiano-lab-desktop-1440x900.png')
  const desktopDoc = path.join(docs, 'desktop-1440x900.png')
  await desktopPage.screenshot({ path: desktopArt, timeout: 30_000, animations: 'disabled' })
  fs.copyFileSync(desktopArt, desktopDoc)
  const desktopCheck = await verifyScreenshot(desktopArt, desktopPage)

  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobilePage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForPianoReady(mobilePage)
  await mobilePage.evaluate(() => document.getElementById('player')?.classList.remove('quiet'))
  await mobilePage.click('#play', { force: true })
  await mobilePage.waitForTimeout(6000)
  await mobilePage.click('#play', { force: true })
  await mobilePage.waitForTimeout(300)
  await freezeWebGlCanvas(mobilePage)
  await mobilePage.addStyleTag({
    content: '*{animation:none!important;transition:none!important}',
  })
  const mobileArt = path.join(artifacts, 'openpiano-lab-mobile-390x844.png')
  const mobileDoc = path.join(docs, 'mobile-390x844.png')
  await mobilePage.screenshot({ path: mobileArt, timeout: 30_000, animations: 'disabled' })
  fs.copyFileSync(mobileArt, mobileDoc)
  const mobileCheck = await verifyScreenshot(mobileArt, mobilePage)

  const videoPath = path.join(artifacts, 'openpiano-lab-walkthrough.webm')
  const videoDoc = path.join(docs, 'walkthrough.webm')
  const recordContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } },
  })
  const recordPage = await recordContext.newPage()
  await recordPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForPianoReady(recordPage)
  await recordPage.evaluate(() => document.getElementById('player')?.classList.remove('quiet'))
  await recordPage.click('#score', { force: true })
  await recordPage.locator('#pieces button.work').nth(1).click({ force: true })
  await recordPage.waitForTimeout(1500)
  await recordPage.click('#play', { force: true })
  await recordPage.waitForTimeout(5000)
  await recordPage.click('#camera', { force: true }).catch(() => {})
  await recordPage.locator('#angles input').nth(1).click({ force: true }).catch(() => {})
  await recordPage.waitForTimeout(2500)
  await freezeWebGlCanvas(recordPage)
  await recordPage.waitForTimeout(400)
  await recordContext.close()
  const recorded = fs
    .readdirSync(artifacts)
    .filter((f) => f.endsWith('.webm'))
    .map((f) => path.join(artifacts, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]
  if (recorded && recorded !== videoPath) {
    fs.renameSync(recorded, videoPath)
  }
  if (fs.existsSync(videoPath)) fs.copyFileSync(videoPath, videoDoc)

  await browser.close()

  const report = {
    desktop: { path: desktopArt, ...desktopCheck },
    mobile: { path: mobileArt, ...mobileCheck },
    video: videoPath,
    consoleErrors: errors,
  }
  console.log(JSON.stringify(report, null, 2))
  if (!desktopCheck.ok || !mobileCheck.ok) {
    throw new Error('Screenshot luminance verification failed (blank or flat canvas).')
  }
  if (errors.length) {
    throw new Error(`Page errors during smoke: ${errors.join('; ')}`)
  }
} finally {
  preview.kill()
}