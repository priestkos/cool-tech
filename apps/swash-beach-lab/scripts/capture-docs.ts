/**
 * PR evidence: desktop + mobile screenshots and WebM walkthrough on software WebGPU.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import {
  chromiumExecutable,
  lavapipeChromiumEnv,
  lavapipeWebGpuChromiumArgs,
} from './software-chromium-args.ts'
import { verifySwashCanvasHasContent } from './verify-canvas-luminance.ts'

const base = (process.env.LAB_URL ?? 'http://127.0.0.1:5180').replace(/\/$/, '')
const query = '?lang=en&lock=play&quality=medium&ui=0&scene=beach'
const pageUrl = `${base}${query}`
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.join(__dirname, '../docs')
const artifactsDir = '/opt/cursor/artifacts'
fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const chromePath = fs.existsSync(chromiumExecutable) ? chromiumExecutable : undefined
async function adapterInfo(page: import('playwright').Page): Promise<string> {
  return page.evaluate(async () => {
    if (!navigator.gpu) return 'WebGPU unavailable'
    const adapter = await navigator.gpu.requestAdapter()
    if (!adapter) return 'no adapter'
    const info = adapter.info ?? {}
    const desc = (info as { description?: string }).description ?? ''
    const vendor = (info as { vendor?: string }).vendor ?? ''
    const arch = (info as { architecture?: string }).architecture ?? ''
    return [desc, vendor, arch].filter(Boolean).join(' · ') || 'adapter (no info)'
  })
}

async function assertWebGpuTextureHeadroom(page: import('playwright').Page): Promise<void> {
  const limits = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter()
    const device = await adapter?.requestDevice()
    return {
      arch: adapter?.info?.architecture,
      vendor: adapter?.info?.vendor,
      maxTex: device?.limits.maxSampledTexturesPerShaderStage,
    }
  })
  if ((limits.maxTex ?? 0) <= 16) {
    throw new Error(
      `WebGPU adapter ${limits.vendor}/${limits.arch} has maxSampledTexturesPerShaderStage=${limits.maxTex}; Swash needs >16 (docs/SOFTWARE_GPU.md).`,
    )
  }
}

async function runSwashDemo(page: import('playwright').Page): Promise<void> {
  await assertWebGpuTextureHeadroom(page)
  await page.waitForFunction(() => window.__ready === true, undefined, { timeout: 300_000 })
  await page.waitForTimeout(2000)
  await page.evaluate(async () => {
    const sw = window.swash as {
      pin?: (on: boolean) => void
      advance?: (s: number, frames?: number) => Promise<number>
      look?: (p: [number, number, number], t: [number, number, number], fov?: number) => void
      spawn?: (id: string) => number
      spawns?: () => { id: string }[]
    }
    if (!sw) throw new Error('window.swash missing')
    sw.pin?.(false)
    await sw.advance?.(20, 48)
    sw.look?.([8, 2.4, 14], [0, 0.8, 0], 58)
    await sw.advance?.(8, 36)
    const kinds = sw.spawns?.() ?? []
    const id = kinds[0]?.id
    if (id && sw.spawn) sw.spawn(id)
    await sw.advance?.(2, 24)
  })
}

async function captureViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({
    ...(chromePath ? { executablePath: chromePath } : {}),
    args: lavapipeWebGpuChromiumArgs(),
    env: lavapipeChromiumEnv(),
  })
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  await page.goto(pageUrl, {
    waitUntil: 'networkidle',
    timeout: 300_000,
  })
  await runSwashDemo(page)
  const canvasCheck = await verifySwashCanvasHasContent(page, 8)
  const gpu = await adapterInfo(page)
  const docShot = path.join(docsDir, `swash-beach-lab-${name}.png`)
  const artShot = path.join(artifactsDir, `swash-beach-lab-${name}.png`)
  await page.locator('#view').screenshot({ path: docShot })
  fs.copyFileSync(docShot, artShot)
  await context.close()
  await browser.close()
  return { name, gpu, canvasCheck, docShot, artShot }
}

const desktop = await captureViewport(1440, 900, 'desktop-1440x900')
const mobile = await captureViewport(390, 844, 'mobile-390x844')

const browser = await chromium.launch({
  ...(chromePath ? { executablePath: chromePath } : {}),
  args: lavapipeWebGpuChromiumArgs(),
  env: lavapipeChromiumEnv(),
})
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(pageUrl, { waitUntil: 'networkidle', timeout: 300_000 })
await runSwashDemo(page)
await page.evaluate(async () => {
  const sw = window.swash as { advance?: (s: number, frames?: number) => Promise<number> }
  await sw.advance?.(6, 30)
})
await page.goto(`${base}/?lang=en&lock=play&quality=medium&ui=0&scene=lagoon`, {
  waitUntil: 'networkidle',
  timeout: 300_000,
})
await page.waitForFunction(() => window.__ready === true, undefined, { timeout: 300_000 })
await page.evaluate(async () => {
  const sw = window.swash as { advance?: (s: number, frames?: number) => Promise<number> }
  await sw.advance?.(12, 36)
})
const videoGpu = await adapterInfo(page)
const videoCanvasCheck = await verifySwashCanvasHasContent(page, 8)
await context.close()
await browser.close()

const videoFiles = fs.readdirSync(docsDir).filter((f) => f.endsWith('.webm'))
const videoSrc = videoFiles.sort().at(-1)
const docVideo = path.join(docsDir, 'swash-beach-lab-demo.webm')
const artVideo = path.join(artifactsDir, 'swash-beach-lab-demo.webm')
if (videoSrc) {
  fs.renameSync(path.join(docsDir, videoSrc), docVideo)
  fs.copyFileSync(docVideo, artVideo)
}

const report = {
  softwareGpu: true,
  chromiumArgs: lavapipeWebGpuChromiumArgs(),
  lavapipeEnv: {
    VK_ICD_FILENAMES: lavapipeChromiumEnv().VK_ICD_FILENAMES,
    VK_LOADER_DRIVERS_SELECT: lavapipeChromiumEnv().VK_LOADER_DRIVERS_SELECT,
  },
  labUrl: pageUrl,
  gpu: { desktop: desktop.gpu, mobile: mobile.gpu, video: videoGpu },
  captures: { desktop, mobile, videoCanvasCheck },
  paths: {
    docs: { desktop: desktop.docShot, mobile: mobile.docShot, video: docVideo },
    artifacts: { desktop: desktop.artShot, mobile: mobile.artShot, video: artVideo },
  },
}
fs.writeFileSync(path.join(docsDir, 'capture-report.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))

for (const check of [desktop.canvasCheck, mobile.canvasCheck, videoCanvasCheck]) {
  if (!check.ok) {
    console.error('Capture failed luma check:', check)
    process.exit(1)
  }
}