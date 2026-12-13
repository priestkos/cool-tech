/**
 * Headless smoke on software WebGPU/SwiftShader; fails if canvas stays black.
 */
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'
import { verifyCanvasHasVisibleContent } from './verify-canvas-luminance.ts'

const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: chromiumExecutable } : {}),
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.waitForTimeout(12_000)

  const canvasCheck = await verifyCanvasHasVisibleContent(page, 8)
  const libraryStats = await page.getByTestId('library-stats').textContent()
  const glyphMatch = libraryStats?.match(/glyphs\s+(\d+)/)
  const glyphCount = glyphMatch ? Number(glyphMatch[1]) : 0
  const shot = `/opt/cursor/artifacts/ultra-text-lab-${name}.png`
  await page.screenshot({ path: shot, fullPage: true })

  const webgpuBadge = await page.getByTestId('webgpu-badge').textContent()
  const renderPath = await page.getByTestId('render-path').textContent().catch(() => null)
  const error = await page.getByTestId('boot-error').textContent().catch(() => null)
  const fps = await page.getByTestId('fps-readout').textContent().catch(() => null)

  const result = {
    viewport: name,
    softwareGpu: true,
    chromiumArgs: softwareGpuChromiumArgs(),
    webgpuBadge,
    renderPath,
    fps,
    error,
    canvasCheck,
    glyphCount,
    libraryStats,
    shot,
  }
  console.log(JSON.stringify(result, null, 2))
  await browser.close()

  if (error) throw new Error(`Boot error at ${name}: ${error}`)
  if (glyphCount < 1) {
    throw new Error(`ultra-text reported zero glyphs at ${name}: ${libraryStats}`)
  }
  if (!canvasCheck.ok) {
    throw new Error(
      `Canvas luminance check failed at ${name}: ${canvasCheck.reason} (mean=${canvasCheck.meanLuma})`,
    )
  }
}

await smokeViewport(1440, 900, 'desktop')
await smokeViewport(390, 844, 'mobile')