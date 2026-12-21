import { spawn, spawnSync } from 'node:child_process'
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

async function waitReady(page: import('playwright').Page): Promise<void> {
  await page.waitForFunction(() => window.SakugaFX?.version === 2, { timeout: 60_000 })
  const missing = await page.evaluate((ids) => ids.filter((id) => !customElements.get(`sakuga-${id}`)), CONTROL_IDS)
  if (missing.length) throw new Error(`Missing custom elements: ${missing.join(', ')}`)
  await page.waitForFunction(
    () => !document.body.classList.contains('booting') && /Ready/.test(document.querySelector('#boot-status')?.textContent ?? ''),
    { timeout: 60_000 },
  )
}

async function boot(page: import('playwright').Page): Promise<void> {
  await page.goto(base, { waitUntil: 'networkidle' })
  await waitReady(page)
}

function copyArtifact(from: string, docsPath: string, artName: string): string {
  const artPath = path.join(artifacts, artName)
  fs.copyFileSync(from, artPath)
  fs.copyFileSync(from, docsPath)
  return artPath
}

const browser = await chromium.launch()
const warm = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await boot(warm)
await warm.close()

const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await boot(desktop)
await desktop.waitForSelector('#grid-v2 .card', { timeout: 30_000 })
await desktop.locator('[data-card-id="button-primary"] sakuga-button').click()
await desktop.waitForTimeout(700)
await desktop.locator('[data-card-id="toggle"] sakuga-toggle').click({ force: true })
await desktop.waitForTimeout(500)

const desktopPngDocs = path.join(docs, 'desktop-1440x900.png')
await desktop.screenshot({ path: desktopPngDocs, fullPage: false })
const desktopPngArt = copyArtifact(desktopPngDocs, desktopPngDocs, 'sakuga-vfx-lab-desktop-1440x900.png')

await desktop.locator('[data-app-tab="source"]').click()
await desktop.locator('#source-shortcuts .pill').first().click()
await desktop.waitForFunction(() => {
  const code = document.querySelector('[data-source-code]')
  return code && (code.textContent?.length ?? 0) > 10_000
})
await desktop.waitForTimeout(300)
const sourcePngDocs = path.join(docs, 'source-viewer-desktop.png')
const sourcePngArt = path.join(artifacts, 'sakuga-vfx-lab-source-viewer-desktop.png')
await desktop.screenshot({ path: sourcePngDocs, fullPage: false })
fs.copyFileSync(sourcePngDocs, sourcePngArt)

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
await boot(mobile)
const scrollW = await mobile.evaluate(() => document.documentElement.scrollWidth)
const innerW = await mobile.evaluate(() => window.innerWidth)
if (scrollW > innerW) throw new Error(`Horizontal overflow: ${scrollW} > ${innerW}`)
const mobilePngDocs = path.join(docs, 'mobile-390x844.png')
await mobile.screenshot({ path: mobilePngDocs, fullPage: false })
copyArtifact(mobilePngDocs, mobilePngDocs, 'sakuga-vfx-lab-mobile-390x844.png')

await desktop.close()
await mobile.close()
await browser.close()
preview.kill()

const browser2 = await chromium.launch()
const warm2 = await browser2.newPage({ viewport: { width: 1440, height: 900 } })
await boot(warm2)
await warm2.close()

const ctx = await browser2.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } },
})
const page = await ctx.newPage()
const consoleErrors: string[] = []
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text())
})

await boot(page)
await page.waitForTimeout(700)

await page.locator('[data-card-id="button-primary"] sakuga-button').click()
await page.waitForTimeout(900)
await page.locator('[data-card-id="slider"] sakuga-slider').click({ force: true })
await page.waitForTimeout(800)
await page.locator('#global-fx').evaluate((el) => {
  const input = el as HTMLInputElement
  input.value = '1.5'
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.waitForTimeout(700)
await page.locator('[data-card-id="toggle"] sakuga-toggle').click({ force: true })
await page.waitForTimeout(900)
await page.locator('#calm-toggle').check()
await page.waitForTimeout(600)
await page.locator('#calm-toggle').uncheck()
await page.waitForTimeout(600)
await page.locator('[data-card-id="star-rating"] sakuga-star-rating').click({ force: true })
await page.waitForTimeout(900)
await page.locator('[data-filter="sfx"]').click()
await page.waitForTimeout(400)
await page.locator('.sfx-chip').first().click()
await page.waitForTimeout(800)
await page.locator('[data-filter="all"]').click()
await page.waitForTimeout(300)
await page.locator('[data-app-tab="playground"]').click()
await page.locator('[data-panel-add]').click()
await page.waitForTimeout(500)
await page.locator('#panel-form sakuga-button[type="submit"]').click({ force: true })
await page.waitForTimeout(900)
await page.locator('[data-app-tab="source"]').click()
await page.locator('#source-shortcuts .pill').first().click()
await page.waitForFunction(() => (document.querySelector('[data-source-code]')?.textContent?.length ?? 0) > 5000)
await page.locator('.source-pre').evaluate((el) => {
  el.scrollTop = 120
})
await page.waitForTimeout(1500)
await page.locator('[data-app-tab="gallery"]').click()
await page.waitForTimeout(400)
await page.locator('[data-card-id="dial"] sakuga-dial').scrollIntoViewIfNeeded()
await page.locator('[data-card-id="dial"] sakuga-dial').click({ force: true })
await page.waitForTimeout(1100)
await page.locator('#global-fx').evaluate((el) => {
  const input = el as HTMLInputElement
  input.value = '0.75'
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.waitForTimeout(700)
await page.locator('[data-card-id="hold-button"] sakuga-hold-button').click({ force: true })
await page.waitForTimeout(3200)
await page.waitForTimeout(1200)

const videoDocs = path.join(docs, 'walkthrough.webm')
const videoArt = path.join(artifacts, 'sakuga-vfx-lab-walkthrough.webm')
const rawVidPath = await page.video()?.path()
await ctx.close()
await browser2.close()

if (rawVidPath && fs.existsSync(rawVidPath)) {
  const trimmed = path.join(artifacts, 'sakuga-vfx-lab-walkthrough-trimmed.webm')
  const ff = spawnSync(
    'ffmpeg',
    ['-y', '-i', rawVidPath, '-ss', '0.2', '-c', 'copy', trimmed],
    { encoding: 'utf8' },
  )
  const outVid = ff.status === 0 && fs.existsSync(trimmed) ? trimmed : rawVidPath
  fs.copyFileSync(outVid, videoDocs)
  fs.copyFileSync(outVid, videoArt)
}

if (consoleErrors.length) {
  throw new Error(`Console errors: ${consoleErrors.join(' | ')}`)
}

console.log(
  JSON.stringify(
    {
      desktop: desktopPngArt,
      mobile: path.join(artifacts, 'sakuga-vfx-lab-mobile-390x844.png'),
      sourceViewer: sourcePngArt,
      video: videoArt,
    },
    null,
    2,
  ),
)