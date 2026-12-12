/**
 * PR evidence: screenshot + WebM video using software WebGPU; rejects blank canvas.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'
import { verifyCanvasHasVisibleContent } from './verify-canvas-luminance.ts'

const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.join(__dirname, '../docs')
fs.mkdirSync(docsDir, { recursive: true })

const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: chromiumExecutable } : {}),
  args: softwareGpuChromiumArgs(),
})
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
await page.waitForTimeout(10_000)

await page.getByTestId('preset-heading').click()
await page.waitForTimeout(2500)
await page.getByTestId('preset-ui-panel').click()
await page.waitForTimeout(2500)
await page.getByTestId('preset-paragraph').click()
await page.waitForTimeout(1500)
await page.getByTestId('stress-slider').fill('4')
await page.waitForTimeout(3500)

const canvasCheck = await verifyCanvasHasVisibleContent(page, 8)
const screenshotPath = path.join(docsDir, 'ultra-text-lab-screenshot.png')
await page.getByTestId('viewport').screenshot({ path: screenshotPath })

const adapterLine = await page.getByTestId('webgpu-badge').textContent()
const bootError = await page.getByTestId('boot-error').textContent().catch(() => null)

await context.close()
await browser.close()

const videoFiles = fs.readdirSync(docsDir).filter((f) => f.endsWith('.webm'))
const videoSrc = videoFiles.sort().at(-1)
if (videoSrc) {
  fs.renameSync(path.join(docsDir, videoSrc), path.join(docsDir, 'ultra-text-lab-demo.webm'))
}

const report = {
  softwareGpu: true,
  chromiumArgs: softwareGpuChromiumArgs(),
  adapterLine,
  bootError,
  canvasCheck,
  screenshotPath,
  videoPath: path.join(docsDir, 'ultra-text-lab-demo.webm'),
}
fs.writeFileSync(path.join(docsDir, 'capture-report.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))

if (bootError) {
  console.error('Capture aborted: boot error on software WebGPU:', bootError)
  process.exit(1)
}
if (!canvasCheck.ok) {
  console.error(
    'Capture failed: 3D canvas appears blank on software WebGPU:',
    canvasCheck.reason,
    'meanLuma=',
    canvasCheck.meanLuma,
  )
  process.exit(1)
}