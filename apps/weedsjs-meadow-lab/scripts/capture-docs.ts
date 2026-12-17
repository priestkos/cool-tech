import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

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

async function captureViewport(
  page: import('playwright').Page,
  width: number,
  height: number,
  pngOut: string,
) {
  await page.setViewportSize({ width, height })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 90_000 })
  await page.waitForTimeout(14_000)
  await page.getByTestId('biome-select').selectOption('reeds')
  await page.waitForTimeout(6000)
  await page.getByTestId('lod-select').selectOption('near')
  await page.waitForTimeout(5000)
  await page.getByTestId('roll-ball').click()
  await page.waitForTimeout(4000)
  await page.getByTestId('meadow-canvas').screenshot({ path: pngOut })
  const mean = pngMeanLuminance(pngOut)
  if (mean < 12) throw new Error(`capture too dark (${mean}) at ${pngOut}`)
  return mean
}

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

let renderer = 'unknown'
try {
  await waitForOk(base)
  const videoPath = path.join(docsDir, 'meadow-demo.webm')
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const context = await browser.newContext({
    recordVideo: { dir: docsDir, size: { width: 1280, height: 720 } },
  })
  const page = await context.newPage()
  renderer = await adapterString(page)

  const desktopDoc = path.join(docsDir, 'meadow-desktop.png')
  const mobileDoc = path.join(docsDir, 'meadow-mobile.png')
  await captureViewport(page, 1440, 900, desktopDoc)
  await captureViewport(page, 390, 844, mobileDoc)

  const desktopArt = path.join(artifactsDir, 'weedsjs-meadow-desktop.png')
  const mobileArt = path.join(artifactsDir, 'weedsjs-meadow-mobile.png')
  fs.copyFileSync(desktopDoc, desktopArt)
  fs.copyFileSync(mobileDoc, mobileArt)

  await page.getByRole('tab', { name: 'Crops' }).click()
  await page.waitForTimeout(1500)
  await page.getByTestId('crop-select').selectOption('wheat')
  await page.waitForTimeout(6000)
  await page.getByTestId('roll-ball').click()
  await page.waitForTimeout(6000)

  const video = page.video()
  await page.close()
  await context.close()
  const recorded = video ? await video.path() : null
  await browser.close()
  if (recorded && fs.existsSync(recorded)) {
    fs.copyFileSync(recorded, videoPath)
    fs.copyFileSync(recorded, path.join(artifactsDir, 'weedsjs-meadow-demo.webm'))
  }
  console.log(
    JSON.stringify({ renderer, desktopDoc, mobileDoc, video: videoPath }, null, 2),
  )
} finally {
  vite.kill()
}