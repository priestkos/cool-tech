/**
 * PR evidence: screenshot + WebM video using software WebGPU; rejects blank canvas.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'
import { verifyMapCanvasHasContent } from './verify-canvas-luminance.ts'

const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.join(__dirname, '../docs')
fs.mkdirSync(docsDir, { recursive: true })

const chromePath = fs.existsSync(chromiumExecutable) ? chromiumExecutable : undefined
const browser = await chromium.launch({
  ...(chromePath ? { executablePath: chromePath } : {}),
  args: softwareGpuChromiumArgs(),
})
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(base, { waitUntil: 'networkidle', timeout: 180_000 })
await page.waitForTimeout(12_000)

await page.getByTestId('fly-matterhorn').click()
await page.waitForTimeout(6000)
await page.getByTestId('fly-manhattan').click()
await page.waitForTimeout(6000)
await page.getByTestId('fly-rome').click()
await page.waitForTimeout(6000)
await page.getByTestId('projection-globe').click()
await page.waitForTimeout(3000)
await page.getByTestId('fly-overview').click()
await page.waitForTimeout(5000)

const canvasCheck = await verifyMapCanvasHasContent(page, 6)
const screenshotPath = path.join(docsDir, 'immersive-map-lab-screenshot.png')
await page.getByTestId('viewport').screenshot({ path: screenshotPath })

const adapterLine = await page.getByTestId('webgpu-badge').textContent()
const bootError = await page.getByTestId('boot-error').textContent().catch(() => null)
const readout = await page.getByTestId('camera-readout').textContent()

await context.close()
await browser.close()

const videoFiles = fs.readdirSync(docsDir).filter((f) => f.endsWith('.webm'))
const videoSrc = videoFiles.sort().at(-1)
if (videoSrc) {
  fs.renameSync(path.join(docsDir, videoSrc), path.join(docsDir, 'immersive-map-lab-demo.webm'))
}

const report = {
  softwareGpu: true,
  chromiumArgs: softwareGpuChromiumArgs(),
  adapterLine,
  bootError,
  readout,
  canvasCheck,
  screenshotPath,
  videoPath: path.join(docsDir, 'immersive-map-lab-demo.webm'),
}
fs.writeFileSync(path.join(docsDir, 'capture-report.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))

if (bootError) {
  console.error('Capture aborted: boot error on software WebGPU:', bootError)
  process.exit(1)
}
if (!canvasCheck.ok) {
  console.error(
    'Capture failed: map canvas appears blank on software WebGPU:',
    canvasCheck.reason,
    'meanLuma=',
    canvasCheck.meanLuma,
  )
  process.exit(1)
}