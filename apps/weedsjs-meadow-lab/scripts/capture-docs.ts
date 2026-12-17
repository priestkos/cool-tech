import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'
import { trimMeadowDemoVideo } from './trim-meadow-video.mjs'

const PORT = process.env.MEADOW_LAB_PORT ?? '5295'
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
    if (gpu) {
      const adapter = await gpu.requestAdapter()
      if (adapter) {
        const info = adapter.info as GPUAdapterInfo | undefined
        return info?.description || info?.device || 'WebGPU adapter'
      }
    }
    return 'WebGL2 (three WebGPURenderer fallback)'
  })
}

async function readHudCounts(page: import('playwright').Page) {
  const instances = await page.getByTestId('instance-count').innerText()
  const triangles = await page.getByTestId('triangle-count').innerText()
  return { instances, triangles }
}

async function waitForMeadowReady(page: import('playwright').Page, timeoutMs = 120_000) {
  await page.getByTestId('lab-shell').waitFor({ timeout: 90_000 })
  await page.getByTestId('meadow-canvas').waitFor({ timeout: 90_000 })
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const dims = await page.getByTestId('meadow-canvas').evaluate((canvas) => {
      const el = canvas as HTMLCanvasElement
      return { w: el.width, h: el.height }
    })
    const hud = await page.getByTestId('instance-count').innerText().catch(() => '0 instances')
    const instances = Number.parseInt(hud.replace(/[^\d]/g, ''), 10)
    const triText = await page.getByTestId('triangle-count').innerText().catch(() => '')
    const triangles = Number.parseInt(triText.replace(/[^\d]/g, ''), 10)
  const distinct = instances > 0 && triangles > 0 && instances !== triangles
    if (dims.w > 8 && dims.h > 8 && instances > 100 && distinct) return
    await page.waitForTimeout(800)
  }
  throw new Error('meadow never became visible (canvas or instance count)')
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
  await waitForMeadowReady(page)
  if (setup) await setup(page)
  await page.waitForTimeout(2000)
  await page.screenshot({ path: pngOut, fullPage: false })
  const mean = pngMeanLuminance(pngOut)
  if (mean < 12) throw new Error(`capture too dark (${mean}) at ${pngOut}`)
  return { mean, hud: await readHudCounts(page) }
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
  report.renderer = await adapterString(shotPage)

  const desktopDoc = path.join(docsDir, 'meadow-desktop.png')
  const mobileDoc = path.join(docsDir, 'meadow-mobile.png')

  report.desktop = await captureFullPage(shotPage, 1440, 900, desktopDoc, async (p) => {
    await p.getByTestId('biome-select').selectOption('reeds')
    await p.waitForTimeout(5000)
    await p.getByTestId('lod-select').selectOption('near')
    await p.waitForTimeout(3000)
  })

  report.mobile = await captureFullPage(shotPage, 390, 844, mobileDoc, async (p) => {
    await p.getByTestId('biome-select').selectOption('dry')
    await p.waitForTimeout(4000)
  })

  fs.copyFileSync(desktopDoc, path.join(artifactsDir, 'meadow-desktop.png'))
  fs.copyFileSync(mobileDoc, path.join(artifactsDir, 'meadow-mobile.png'))
  await shotPage.close()

  const videoW = 1440
  const videoH = 900
  const videoPath = path.join(docsDir, 'meadow-demo.webm')
  const context = await browser.newContext({
    viewport: { width: videoW, height: videoH },
    recordVideo: { dir: docsDir, size: { width: videoW, height: videoH } },
  })
  const videoPage = await context.newPage()
  await videoPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await waitForMeadowReady(videoPage)
  await videoPage.waitForTimeout(1500)

  await videoPage.getByTestId('biome-select').selectOption('meadow')
  await videoPage.waitForTimeout(4000)
  report.lodDesign = await readHudCounts(videoPage)
  await videoPage.getByTestId('lod-select').selectOption('far')
  await videoPage.waitForTimeout(4000)
  report.lodFar = await readHudCounts(videoPage)
  await videoPage.getByTestId('biome-select').selectOption('floodplain')
  await videoPage.waitForTimeout(5000)
  await videoPage.getByTestId('lod-select').selectOption('near')
  await videoPage.waitForTimeout(3000)
  report.lodNear = await readHudCounts(videoPage)
  await videoPage.getByTestId('roll-ball').click()
  await videoPage.waitForTimeout(8000)

  const video = videoPage.video()
  await videoPage.close()
  await context.close()
  const recorded = video ? await video.path() : null
  await browser.close()

  if (recorded && fs.existsSync(recorded)) {
    const rawPath = path.join(docsDir, 'meadow-demo-raw.webm')
    fs.copyFileSync(recorded, rawPath)
    report.videoTrim = trimMeadowDemoVideo(rawPath, videoPath)
    fs.unlinkSync(rawPath)
    fs.copyFileSync(videoPath, path.join(artifactsDir, 'meadow-demo.webm'))
  }
  report.video = videoPath
  console.log(JSON.stringify(report, null, 2))
} finally {
  vite.kill()
}