/**
 * Screenshots and walkthrough video for the PR (software WebGPU path).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { chromiumExecutable, swiftShaderWebGpuArgs } from './software-chromium-args.ts'

const base = (process.env.LAB_URL ?? 'http://127.0.0.1:5199/apps/mote-planet-lab/').replace(/\/?$/, '/')
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.join(__dirname, '../docs')
const artifactsDir = '/opt/cursor/artifacts'
fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const REQUIRED = [
  'atomic-vec2u-min-max',
  'subgroups',
  'texture-formats-tier1',
  'float32-filterable',
] as const

interface PageState {
  ready: string | undefined
  aboutVisible: boolean
  whyText: string
  canvasW: number
  missing: string[]
  vendor: string
  arch: string
}

async function readState(page: import('playwright').Page): Promise<PageState> {
  return page.evaluate(async (required) => {
    const root = document.documentElement
    const why = document.getElementById('why')
    const about = document.getElementById('about')
    const canvas = document.getElementById('view') as HTMLCanvasElement | null
    let missing: string[] = []
    let vendor = ''
    let arch = ''
    if (navigator.gpu) {
      const adapter = await navigator.gpu.requestAdapter()
      if (adapter) {
        vendor = adapter.info?.vendor ?? ''
        arch = adapter.info?.architecture ?? ''
        missing = required.filter((f) => !adapter.features.has(f))
        if (adapter.limits.maxComputeWorkgroupStorageSize < 25 * 1024) {
          missing.push('workgroup storage < 25 KiB')
        }
      } else missing = ['no adapter']
    } else missing = ['no navigator.gpu']
    const aboutVisible = about
      ? getComputedStyle(about).display !== 'none' && !about.hidden
      : false
    return {
      ready: root.dataset.ready,
      aboutVisible,
      whyText: why?.textContent?.trim() ?? '',
      canvasW: canvas?.width ?? 0,
      missing,
      vendor,
      arch,
    }
  }, [...REQUIRED])
}

async function captureOne(
  name: string,
  width: number,
  height: number,
  query: string,
  fullPage: boolean,
) {
  const chromePath = fs.existsSync(chromiumExecutable) ? chromiumExecutable : undefined
  const browser = await chromium.launch({
    ...(chromePath ? { executablePath: chromePath } : {}),
    args: swiftShaderWebGpuArgs(),
  })
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  const pageUrl = new URL(
    query ? (query.startsWith('?') ? query.slice(1) : query) : '',
    base,
  ).href
  await page.goto(pageUrl, {
    waitUntil: 'networkidle',
    timeout: 120_000,
  })
  await page.waitForFunction(
    () => {
      const r = document.documentElement.dataset.ready
      return r === 'true' || r === 'failed' || document.documentElement.classList.contains('cannot')
    },
    undefined,
    { timeout: 30_000 },
  ).catch(() => undefined)
  await page.waitForTimeout(1500)
  const state = await readState(page)
  const docShot = path.join(docsDir, `mote-planet-lab-${name}.png`)
  const artShot = path.join(artifactsDir, `mote-planet-lab-${name}.png`)
  if (fullPage) {
    await page.screenshot({ path: docShot, fullPage: true })
  } else {
    await page.screenshot({ path: docShot })
  }
  fs.copyFileSync(docShot, artShot)
  await context.close()
  await browser.close()
  return { name, state, docShot, artShot }
}

async function recordWalkthrough() {
  const chromePath = fs.existsSync(chromiumExecutable) ? chromiumExecutable : undefined
  const browser = await chromium.launch({
    ...(chromePath ? { executablePath: chromePath } : {}),
    args: swiftShaderWebGpuArgs().filter((a) => a !== '--headless=new'),
    headless: false,
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: artifactsDir, size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.waitForTimeout(3000)
  const strip = page.locator('#lab-strip')
  if (await strip.count()) await strip.hover()
  await page.waitForTimeout(1500)
  for (const label of ['Orbit', 'Pebbles']) {
    const btn = page.getByRole('button', { name: label })
    if (await btn.count()) {
      await btn.click()
      await page.waitForTimeout(2000)
    }
  }
  await page.waitForTimeout(2000)
  const video = page.video()
  const webm = path.join(docsDir, 'mote-planet-lab-walkthrough.webm')
  const artWebm = path.join(artifactsDir, 'mote-planet-lab-walkthrough.webm')
  await context.close()
  if (video) {
    await video.saveAs(webm)
    fs.copyFileSync(webm, artWebm)
  }
  await browser.close()
  return { webm, artWebm }
}

const results = []
results.push(await captureOne('unsupported-desktop-1440x900', 1440, 900, '', false))
results.push(await captureOne('unsupported-mobile-390x844', 390, 844, '', true))
results.push(await captureOne('unsupported-room1-1440x900', 1440, 900, '?room=1', false))
results.push(await captureOne('unsupported-marbles-1440x900', 1440, 900, '?scene=marbles', false))

let videoPaths = { webm: '', artWebm: '' }
try {
  videoPaths = await recordWalkthrough()
} catch (e) {
  console.error('walkthrough recording failed', e)
}

const summary = {
  capturedAtUtc: new Date().toISOString(),
  base,
  results,
  video: videoPaths,
  planetRendered: results.every((r) => r.state.ready === 'true' && !r.state.aboutVisible),
}
fs.writeFileSync(path.join(docsDir, 'capture-summary.json'), `${JSON.stringify(summary, null, 2)}\n`)
console.log(JSON.stringify(summary, null, 2))