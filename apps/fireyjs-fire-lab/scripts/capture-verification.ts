import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type BrowserContext, type Page } from 'playwright'
import { PNG } from 'pngjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(__dirname, '..')
const artifacts = '/opt/cursor/artifacts'
const docs = path.join(appRoot, 'docs')
fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(docs, { recursive: true })

const PORT = 4179
const SUBPATH = '/apps/fireyjs-fire-lab/'
const SWIFT_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
]

const walkthrough = ['campfire', 'gas', 'forging', 'lava', 'ash', 'afterburner', 'methalox'] as const

function copyArtifact(from: string, docsName: string, artName: string): string {
  const artPath = path.join(artifacts, artName)
  fs.copyFileSync(from, artPath)
  fs.copyFileSync(from, path.join(docs, docsName))
  return artPath
}

async function waitReady(page: Page, timeout = 120_000): Promise<string> {
  await page.waitForFunction(() => document.body.dataset.ready === 'true', { timeout })
  await page.waitForFunction(() => document.getElementById('boot')?.hasAttribute('hidden'), { timeout })
  await page.waitForFunction(() => !document.getElementById('lab')?.hasAttribute('aria-busy'), { timeout })
  await page.waitForTimeout(400)
  for (let i = 0; i < 20; i++) {
    const renderer = await page.evaluate(() => {
      const readout = document.getElementById('readout')?.textContent ?? ''
      const match = readout.match(/WebGPU|WebGL 2/)
      return match?.[0] ?? ''
    })
    if (renderer) return renderer
    await page.waitForTimeout(250)
  }
  return 'unknown'
}

function sceneUrl(scene: string): string {
  return `http://127.0.0.1:${PORT}${SUBPATH}?gl&scene=${scene}`
}

async function meanCanvasLuma(page: Page): Promise<number> {
  const box = await page.locator('#stage canvas').boundingBox()
  if (!box) throw new Error('canvas missing')
  const buf = await page.screenshot({ type: 'png', clip: box, animations: 'disabled', timeout: 60_000 })
  const png = PNG.sync.read(buf)
  let sum = 0
  let n = 0
  for (let y = 0; y < png.height; y += 6) {
    for (let x = 0; x < png.width; x += 6) {
      const i = (png.width * y + x) << 2
      sum += png.data[i]! + png.data[i + 1]! + png.data[i + 2]!
      n++
    }
  }
  return sum / n / 3
}

async function assertNotBlack(page: Page, label: string): Promise<void> {
  const mean = await meanCanvasLuma(page)
  if (mean <= 18) throw new Error(`${label}: canvas too dark (mean RGB ${mean.toFixed(1)})`)
}

async function boot(page: Page, scene = 'campfire'): Promise<void> {
  await page.goto(sceneUrl(scene), { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await waitReady(page)
}

const build = spawn('bun', ['run', 'build', '--', `--base=${SUBPATH}`], { cwd: appRoot, stdio: 'inherit' })
await new Promise<void>((resolve, reject) => {
  build.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('build failed'))))
})

const serveRoot = path.join(appRoot, '.verify-serve')
fs.rmSync(serveRoot, { recursive: true, force: true })
fs.mkdirSync(path.join(serveRoot, 'apps/fireyjs-fire-lab'), { recursive: true })
for (const entry of fs.readdirSync(path.join(appRoot, 'dist'))) {
  fs.cpSync(path.join(appRoot, 'dist', entry), path.join(serveRoot, 'apps/fireyjs-fire-lab', entry), {
    recursive: true,
  })
}

const preview = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', serveRoot], {
  stdio: 'ignore',
})
await new Promise((r) => setTimeout(r, 1200))

const failedRequests: string[] = []
const consoleErrors: string[] = []

const browser = await chromium.launch({ args: SWIFT_ARGS })
const still = await browser.newContext({ viewport: { width: 1440, height: 900 } })
still.setDefaultNavigationTimeout(90_000)
still.setDefaultTimeout(60_000)
const page = await still.newPage()
page.on('requestfailed', (req) => failedRequests.push(`${req.url()} :: ${req.failure()?.errorText}`))
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text())
})

await boot(page, 'campfire')
let rendererBackend = await waitReady(page)
if (rendererBackend === 'unknown') rendererBackend = 'WebGL 2'
console.log('Renderer:', rendererBackend)
await assertNotBlack(page, 'desktop campfire')

const desktopPath = path.join(docs, 'desktop-1440x900.png')
await page.screenshot({ path: desktopPath })
const desktopArt = copyArtifact(desktopPath, 'desktop-1440x900.png', 'fireyjs-fire-lab-desktop-1440x900.png')

await page.setViewportSize({ width: 390, height: 844 })
await page.waitForTimeout(400)
const scrollW = await page.evaluate(() => document.documentElement.scrollWidth)
const innerW = await page.evaluate(() => window.innerWidth)
if (scrollW > innerW + 1) throw new Error(`Horizontal overflow: ${scrollW} > ${innerW}`)
const mobilePath = path.join(docs, 'mobile-390x844.png')
await page.screenshot({ path: mobilePath })
const mobileArt = copyArtifact(mobilePath, 'mobile-390x844.png', 'fireyjs-fire-lab-mobile-390x844.png')
await still.close()

const videoCtx: BrowserContext = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } },
})
videoCtx.setDefaultNavigationTimeout(90_000)
videoCtx.setDefaultTimeout(60_000)
const videoPage = await videoCtx.newPage()
videoPage.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text())
})

await boot(videoPage, 'campfire')
await assertNotBlack(videoPage, 'video start')

for (const id of walkthrough) {
  if (id !== 'campfire') {
    await boot(videoPage, id)
    await assertNotBlack(videoPage, `video ${id}`)
  }
  await videoPage.waitForTimeout(id === 'forging' ? 2200 : 1600)
}

await boot(videoPage, 'campfire')
await videoPage.waitForTimeout(800)
await videoPage.locator('#wind').evaluate((el) => {
  const input = el as HTMLInputElement
  input.value = '3.5'
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
await videoPage.waitForTimeout(600)
await videoPage.locator('#color').click()
await videoPage.locator('#tints button[data-hue="methane"]').click()
await videoPage.waitForTimeout(700)
await videoPage.locator('#speed').selectOption('2')
await videoPage.keyboard.press('Space')
await videoPage.waitForTimeout(500)
await videoPage.locator('#sound').click()
await videoPage.waitForTimeout(800)

const videoTmp = await videoPage.video()?.path()
await videoPage.close()
await videoCtx.close()
await browser.close()
preview.kill()

if (!videoTmp) throw new Error('No video recorded')
const videoRaw = path.join(docs, 'walkthrough-raw.webm')
const videoDocs = path.join(docs, 'walkthrough.webm')
const videoArt = path.join(artifacts, 'fireyjs-fire-lab-walkthrough.webm')
fs.copyFileSync(videoTmp, videoRaw)
const enc = spawnSync(
  'ffmpeg',
  ['-y', '-i', videoRaw, '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '0', '-vf', 'scale=1280:-2', '-r', '24', '-an', videoDocs],
  { encoding: 'utf8' },
)
if (enc.status !== 0) throw new Error(`ffmpeg failed: ${enc.stderr}`)
fs.rmSync(videoRaw, { force: true })
fs.copyFileSync(videoDocs, videoArt)

if (failedRequests.length) {
  console.error('Failed requests:', failedRequests)
  throw new Error(`${failedRequests.length} failed network requests`)
}

const report = {
  rendererBackend,
  captureBackend: 'WebGL 2 (?gl) with SwiftShader ANGLE',
  desktopArt,
  mobileArt,
  videoArt,
  consoleErrorCount: consoleErrors.length,
}
fs.writeFileSync(path.join(docs, 'capture-report.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))