/**
 * Headless smoke on software WebGPU; fails if map canvas stays black.
 */
import fs from 'node:fs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'
import { verifyMapCanvasHasContent } from './verify-canvas-luminance.ts'

const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'

async function exerciseAndCheck(width: number, height: number, name: string) {
  const chromePath = fs.existsSync(chromiumExecutable) ? chromiumExecutable : undefined
  const browser = await chromium.launch({
    ...(chromePath ? { executablePath: chromePath } : {}),
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 180_000 })
  await page.waitForTimeout(14_000)

  await page.getByTestId('projection-flat').click()
  await page.waitForTimeout(2000)
  await page.getByTestId('projection-globe').click()
  await page.waitForTimeout(2500)

  await page.getByTestId('fly-matterhorn').click()
  await page.waitForTimeout(5000)
  await page.getByTestId('fly-manhattan').click()
  await page.waitForTimeout(5000)
  await page.getByTestId('fly-rome').click()
  await page.waitForTimeout(5000)

  await page.getByTestId('toggle-terrain').click()
  await page.waitForTimeout(1500)
  await page.getByTestId('toggle-terrain').click()
  await page.waitForTimeout(1500)
  await page.getByTestId('toggle-buildings').click()
  await page.waitForTimeout(1500)
  await page.getByTestId('toggle-buildings').click()
  await page.waitForTimeout(1500)

  await page.getByTestId('geojson-apply').click()
  await page.waitForTimeout(2000)
  await page.getByTestId('pin-toggle-1').click()
  await page.waitForTimeout(1000)

  const canvasCheck = await verifyMapCanvasHasContent(page, 6)
  const shot = `/opt/cursor/artifacts/immersive-map-lab-${name}.png`
  await page.getByTestId('viewport').screenshot({ path: shot })

  const webgpuBadge = await page.getByTestId('webgpu-badge').textContent()
  const error = await page.getByTestId('boot-error').textContent().catch(() => null)
  const readout = await page.getByTestId('camera-readout').textContent()

  const result = {
    viewport: name,
    softwareGpu: true,
    chromiumArgs: softwareGpuChromiumArgs(),
    webgpuBadge,
    readout,
    error,
    canvasCheck,
    shot,
  }
  console.log(JSON.stringify(result, null, 2))
  await browser.close()

  if (error) throw new Error(`Boot error at ${name}: ${error}`)
  if (!canvasCheck.ok) {
    throw new Error(
      `Canvas luminance check failed at ${name}: ${canvasCheck.reason} (mean=${canvasCheck.meanLuma})`,
    )
  }
}

await exerciseAndCheck(1440, 900, 'desktop')
await exerciseAndCheck(390, 844, 'mobile')