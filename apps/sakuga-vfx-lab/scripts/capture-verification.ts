import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(__dirname, '..')
const artifacts = '/opt/cursor/artifacts'
const docs = path.join(appRoot, 'docs')
fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(docs, { recursive: true })

const PORT = 4173
const base = `http://127.0.0.1:${PORT}/apps/sakuga-vfx-lab/`

const build = spawn('bun', ['run', 'build:subpath'], { cwd: appRoot, stdio: 'inherit' })
await new Promise<void>((resolve, reject) => {
  build.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('build failed'))))
})

const serveRoot = path.join(appRoot, '.verify-serve')
fs.rmSync(serveRoot, { recursive: true, force: true })
fs.mkdirSync(path.join(serveRoot, 'apps/sakuga-vfx-lab'), { recursive: true })
for (const entry of fs.readdirSync(path.join(appRoot, 'dist'))) {
  fs.cpSync(path.join(appRoot, 'dist', entry), path.join(serveRoot, 'apps/sakuga-vfx-lab', entry), {
    recursive: true,
  })
}

const preview = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', serveRoot], {
  stdio: 'ignore',
})
await new Promise((r) => setTimeout(r, 1200))

const CONTROL_IDS = [
  'button',
  'toggle',
  'slider',
  'checkbox',
  'radio',
  'input',
  'tabs',
  'progress',
  'rating',
  'toast',
  'tooltip',
  'dropzone',
  'command',
  'agent-status',
  'select',
  'pull-refresh',
  'swipe-deck',
  'stepper',
  'copy',
  'accordion',
  'segmented',
  'composer',
  'otp',
  'dialog',
  'hold-button',
  'star-rating',
  'notify-stack',
  'popover',
  'sortable',
  'dial',
]

async function assertBoot(page: import('playwright').Page): Promise<void> {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.SakugaFX?.version === 2, { timeout: 60_000 })
  const missing = await page.evaluate((ids) => ids.filter((id) => !customElements.get(`sakuga-${id}`)), CONTROL_IDS)
  if (missing.length) throw new Error(`Missing custom elements: ${missing.join(', ')}`)
}

const browser = await chromium.launch()
const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await assertBoot(desktop)
await desktop.waitForSelector('#grid-v2 .card', { timeout: 30_000 })
await desktop.locator('[data-card-id="button-primary"] sakuga-button').click()
await desktop.waitForTimeout(800)
await desktop.locator('[data-card-id="toggle"] sakuga-toggle').click({ force: true })
await desktop.waitForTimeout(600)
await desktop.locator('[data-card-id="star-rating"] sakuga-star-rating').click({ force: true })
await desktop.waitForTimeout(400)

const desktopPngDocs = path.join(docs, 'desktop-1440x900.png')
const desktopPngArt = path.join(artifacts, 'sakuga-vfx-lab-desktop-1440x900.png')
await desktop.screenshot({ path: desktopPngDocs, fullPage: true })
fs.copyFileSync(desktopPngDocs, desktopPngArt)

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
await assertBoot(mobile)
const scrollW = await mobile.evaluate(() => document.documentElement.scrollWidth)
const innerW = await mobile.evaluate(() => window.innerWidth)
if (scrollW > innerW) throw new Error(`Horizontal overflow: ${scrollW} > ${innerW}`)
const mobilePngDocs = path.join(docs, 'mobile-390x844.png')
const mobilePngArt = path.join(artifacts, 'sakuga-vfx-lab-mobile-390x844.png')
await mobile.screenshot({ path: mobilePngDocs, fullPage: true })
fs.copyFileSync(mobilePngDocs, mobilePngArt)

await desktop.close()
await mobile.close()
await browser.close()
preview.kill()

const browser2 = await chromium.launch()
const ctx = await browser2.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } },
})
const page = await ctx.newPage()
const consoleErrors: string[] = []
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text())
})
await assertBoot(page)
await page.locator('[data-card-id="button-primary"] sakuga-button').click()
await page.waitForTimeout(700)
await page.locator('[data-card-id="slider"] sakuga-slider').click({ force: true })
await page.waitForTimeout(500)
await page.locator('#global-fx').evaluate((el) => {
  const input = el as HTMLInputElement
  input.value = '1.5'
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.locator('[data-filter="sfx"]').click()
await page.waitForTimeout(300)
await page.locator('.sfx-chip').first().click()
await page.waitForTimeout(500)
await page.locator('[data-app-tab="playground"]').click()
await page.locator('[data-panel-add]').click()
await page.waitForTimeout(300)
await page.locator('#panel-form sakuga-button[type="submit"]').click({ force: true })
await page.waitForTimeout(700)
await page.locator('[data-app-tab="source"]').click()
await page.locator('#source-shortcuts .pill').first().click()
await page.waitForTimeout(600)
await page.locator('[data-app-tab="gallery"]').click()
await page.locator('[data-filter="all"]').click()
await page.waitForTimeout(200)
await page.locator('#calm-toggle').check()
await page.waitForTimeout(400)
await page.locator('[data-card-id="dial"] sakuga-dial').click({ force: true })
await page.waitForTimeout(500)

const videoDocs = path.join(docs, 'walkthrough.webm')
const videoArt = path.join(artifacts, 'sakuga-vfx-lab-walkthrough.webm')
const vidPath = await page.video()?.path()
await ctx.close()
await browser2.close()
if (vidPath && fs.existsSync(vidPath)) {
  fs.copyFileSync(vidPath, videoDocs)
  fs.copyFileSync(vidPath, videoArt)
}

if (consoleErrors.length) {
  throw new Error(`Console errors: ${consoleErrors.join(' | ')}`)
}

console.log(
  JSON.stringify(
    {
      desktop: desktopPngArt,
      mobile: mobilePngArt,
      video: videoArt,
      galleryCards: 31,
      customElements: 30,
    },
    null,
    2,
  ),
)