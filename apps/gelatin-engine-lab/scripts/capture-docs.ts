import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.GELATIN_LAB_PORT ?? '5311'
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

async function waitCanvas(page: import('playwright').Page) {
  for (let i = 0; i < 90; i++) {
    const w = await page.evaluate(() => document.querySelector('canvas')?.width ?? 0)
    if (w > 120) break
    await page.waitForTimeout(1000)
  }
  await page.waitForTimeout(10_000)
}

async function captureViewport(page: import('playwright').Page, name: string) {
  const docsPath = path.join(docsDir, `${name}.png`)
  const artifactPath = path.join(artifactsDir, `gelatin-engine-lab-${name}.png`)
  await page.screenshot({ path: docsPath, fullPage: true, animations: 'disabled', timeout: 120_000 })
  fs.copyFileSync(docsPath, artifactPath)
  return { docsPath, artifactPath, mean: pngMeanLuminance(docsPath) }
}

const vite = Bun.spawn(
  ['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort', '--bypass-lock'],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: 'ignore',
    stderr: 'inherit',
  },
)

try {
  await waitForOk(base)
  fs.mkdirSync(docsDir, { recursive: true })
  fs.mkdirSync(artifactsDir, { recursive: true })

  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await waitCanvas(page)

  // WebGPU displacement on/off (if active backend is webgpu)
  const backendText = await page.getByTestId('backend-label').innerText()
  await page.getByTestId('scene-water').click()
  await page.waitForTimeout(4000)
  await page.getByTestId('displacement-toggle').click() // ensure on
  await page.waitForTimeout(3000)
  const dispOn = await captureViewport(page, 'desktop-1440x900-water-displacement-on')

  await page.getByTestId('displacement-toggle').click() // off
  await page.waitForTimeout(3000)
  const dispOff = await captureViewport(page, 'desktop-1440x900-water-displacement-off')

  if (backendText.toLowerCase().includes('webgpu')) {
    if (Math.abs(dispOn.mean - dispOff.mean) < 0.35) {
      throw new Error(
        `WebGPU displacement on/off captures too similar: ${dispOn.mean} vs ${dispOff.mean}`,
      )
    }
  }

  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="material-water-waves"]')?.click()
  })
  await page.waitForTimeout(2000)
  await page.getByTestId('scene-studio').click()
  await page.waitForTimeout(4000)
  await page.getByTestId('scene-terrain').click()
  await page.waitForTimeout(4000)
  await page.getByTestId('backend-webgl2').click()
  await page.waitForTimeout(12_000)
  await page.getByTestId('backend-software').click()
  await page.waitForTimeout(12_000)
  await page.getByTestId('scene-constraints').click()
  await page.waitForTimeout(3000)
  await page.getByTestId('constraint-stack').click()
  await page.waitForTimeout(2000)

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobile.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await mobile.getByTestId('lab-shell').waitFor()
  await waitCanvas(mobile)
  const mobileShot = await captureViewport(mobile, 'mobile-390x844')

  const scrollW = await mobile.evaluate(() => document.documentElement.scrollWidth)
  const clientW = await mobile.evaluate(() => document.documentElement.clientWidth)
  if (scrollW > clientW + 2) {
    throw new Error(`Mobile horizontal overflow: ${scrollW} > ${clientW}`)
  }

  const videoDocs = path.join(docsDir, 'walkthrough.webm')
  const videoArtifact = path.join(artifactsDir, 'gelatin-engine-lab-walkthrough.webm')

  await page.getByTestId('backend-webgpu').click().catch(() => undefined)
  await page.waitForTimeout(8000)
  await page.getByTestId('export-png').click()
  await page.waitForTimeout(2000)

  const videoContext = await browser.newContext({
    recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
    viewport: { width: 1440, height: 900 },
  })
  const walk = await videoContext.newPage()
  await walk.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await walk.getByTestId('lab-shell').waitFor()
  await waitCanvas(walk)
  await walk.getByTestId('scene-water').click()
  await walk.waitForTimeout(2500)
  await walk.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="scene-water"]')?.click()
  })
  await walk.waitForTimeout(2000)
  await walk.getByTestId('displacement-toggle').click()
  await walk.waitForTimeout(2000)
  await walk.getByTestId('backend-webgl2').click()
  await walk.waitForTimeout(8000)
  await walk.getByTestId('backend-software').click()
  await walk.waitForTimeout(8000)
  await walk.getByTestId('scene-constraints').click()
  await walk.waitForTimeout(2500)
  await walk.getByTestId('export-png').click()
  await walk.waitForTimeout(2000)
  const rawVideoPath = await walk.video()?.path()
  await walk.close()
  await videoContext.close()
  if (!rawVideoPath || !fs.existsSync(rawVideoPath)) {
    throw new Error('No walkthrough webm was recorded')
  }
  fs.copyFileSync(rawVideoPath, videoDocs)
  fs.copyFileSync(videoDocs, videoArtifact)

  await browser.close()

  console.log(
    JSON.stringify(
      {
        renderer: 'software WebGPU/WebGL via ANGLE GL (llvmpipe)',
        desktop: dispOn.artifactPath,
        mobile: mobileShot.artifactPath,
        video: videoArtifact,
        displacementCheck: { on: dispOn.mean, off: dispOff.mean, backend: backendText },
      },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}