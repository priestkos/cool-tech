import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.DIFFUSERS_LAB_PORT ?? '5299'
const base = `http://127.0.0.1:${PORT}/`
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'

async function waitForOk(url: string) {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

function pngMeanLuminance(file: string): number {
  const data = fs.readFileSync(file)
  const png = PNG.sync.read(data)
  let sum = 0
  for (let i = 0; i < png.data.length; i += 4) {
    sum += png.data[i] + png.data[i + 1] + png.data[i + 2]
  }
  return sum / (png.data.length / 4) / 3
}

async function adapterString(page: import('playwright').Page) {
  return page.evaluate(async () => {
    const gpu = (navigator as Navigator & { gpu?: GPU }).gpu
    if (!gpu) return 'no navigator.gpu'
    const adapter = await gpu.requestAdapter()
    if (!adapter) return 'no adapter'
    const info = adapter.info
    const label = info.description || info.device || info.vendor || 'WebGPU adapter'
    const arch = info.architecture ? ` (${info.architecture})` : ''
    return `${label}${arch}`
  })
}

async function waitForLabReady(page: import('playwright').Page) {
  await page.getByTestId('lab-shell').waitFor({ timeout: 90_000 })
  await page.getByTestId('availability-status').waitFor({ timeout: 90_000 })
  await page.getByTestId('gallery-empty').waitFor({ timeout: 30_000 })
}

async function captureFullPage(
  page: import('playwright').Page,
  width: number,
  height: number,
  pngOut: string,
  setup?: (page: import('playwright').Page) => Promise<void>,
) {
  await page.setViewportSize({ width, height })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForLabReady(page)
  if (setup) await setup(page)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: pngOut, fullPage: true })
  const mean = pngMeanLuminance(pngOut)
  if (mean < 12) throw new Error(`capture too dark (${mean}) at ${pngOut}`)
  return { mean }
}

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

const report: Record<string, unknown> = {}

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const shotPage = await browser.newPage()

  const desktopDoc = path.join(docsDir, 'diffusers-lab-desktop-1440x900.png')
  const mobileDoc = path.join(docsDir, 'diffusers-lab-mobile-390x844.png')

  report.desktop = await captureFullPage(shotPage, 1440, 900, desktopDoc, async (p) => {
    await p.getByTestId('checkpoint-select').click()
    await p.getByRole('option').nth(2).click()
    await p.getByTestId('preset-prompt').first().click()
    await p.waitForTimeout(1000)
  })

  report.webGpuAdapter = await adapterString(shotPage)

  report.mobile = await captureFullPage(shotPage, 390, 844, mobileDoc, async (p) => {
    await p.getByTestId('preset-prompt').first().click()
    await p.waitForTimeout(800)
  })

  fs.copyFileSync(desktopDoc, path.join(artifactsDir, 'diffusers-lab-desktop-1440x900.png'))
  fs.copyFileSync(mobileDoc, path.join(artifactsDir, 'diffusers-lab-mobile-390x844.png'))
  await shotPage.close()

  const videoW = 1440
  const videoH = 900
  const videoPath = path.join(docsDir, 'diffusers-lab-demo-1440x900.webm')
  const context = await browser.newContext({
    viewport: { width: videoW, height: videoH },
    recordVideo: { dir: docsDir, size: { width: videoW, height: videoH } },
  })
  const videoPage = await context.newPage()
  await videoPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForLabReady(videoPage)
  await videoPage.getByTestId('checkpoint-select').click()
  await videoPage.getByRole('option').first().click()
  await videoPage.getByTestId('preset-prompt').first().click()
  await videoPage.getByTestId('recheck-availability').click()
  await videoPage.waitForTimeout(2500)
  await videoPage.getByTestId('gallery-empty').scrollIntoViewIfNeeded()
  await videoPage.waitForTimeout(2000)

  const video = videoPage.video()
  await videoPage.close()
  await context.close()
  const recorded = video ? await video.path() : null
  await browser.close()

  if (recorded && fs.existsSync(recorded)) {
    fs.renameSync(recorded, videoPath)
    fs.copyFileSync(videoPath, path.join(artifactsDir, 'diffusers-lab-demo-1440x900.webm'))
  }
  report.video = videoPath
  console.log(JSON.stringify(report, null, 2))
} finally {
  vite.kill()
}