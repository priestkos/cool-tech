import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, webgl2SwiftShaderArgs } from './software-chromium-args.ts'

const PORT = process.env.WATERY_PORT ?? String(5400 + Math.floor(Math.random() * 200))
process.env.WATERY_PORT = PORT
const BASE_PATH = '/apps/wateryjs-lab/'
const origin = `http://127.0.0.1:${PORT}${BASE_PATH}`
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'
const GL = 'gl=1&q=1'

async function waitForServer(url: string) {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

function meanLuminance(file: string): number {
  const png = PNG.sync.read(fs.readFileSync(file))
  let sum = 0
  for (let i = 0; i < png.data.length; i += 4) {
    sum += png.data[i] + png.data[i + 1] + png.data[i + 2]
  }
  return sum / (png.data.length / 4) / 3
}

async function waitSceneReady(page: import('playwright').Page, timeoutMs = 300_000) {
  await page.waitForFunction(
    () => {
      const status = document.getElementById('status')
      const canvas = document.querySelector('canvas') as HTMLCanvasElement | null
      const load = document.getElementById('load')
      const statusHidden =
        !status || status.hidden || getComputedStyle(status).display === 'none' || !status.textContent?.trim()
      const loadHidden =
        !load || load.hidden || getComputedStyle(load).display === 'none' || !load.textContent?.includes('WateryJS')
      const canvasOk = canvas && canvas.width > 16 && canvas.height > 16
      return statusHidden && loadHidden && canvasOk && !(window as { failure?: string }).failure
    },
    undefined,
    { timeout: timeoutMs },
  )
  await page.waitForTimeout(4000)
}

async function assertPageErrors(page: import('playwright').Page) {
  if (await page.evaluate(() => Boolean((window as { failure?: string }).failure))) {
    throw new Error(`page failure: ${await page.evaluate(() => (window as { failure?: string }).failure)}`)
  }
}

async function rendererInfo(page: import('playwright').Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    const renderer =
      ext && gl
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : (gl as WebGLRenderingContext | null)?.getParameter?.(gl.RENDERER)
    return String(renderer ?? 'unknown')
  })
}

const walkthroughSteps: { label: string; url: string; action?: (page: import('playwright').Page) => Promise<void> }[] =
  [
    { label: 'creek', url: `index.html?${GL}` },
    { label: 'rapids', url: `index.html?scene=rapids&${GL}` },
    { label: 'falls', url: `index.html?scene=falls&${GL}` },
    {
      label: 'under-lilies',
      url: `index.html?scene=lake&view=snell&env=original&${GL}`,
    },
    {
      label: 'lagoon-coral',
      url: `index.html?study=lagoon&view=coral&env=original&${GL}`,
    },
    { label: 'glacier', url: `index.html?study=glacier&${GL}` },
    {
      label: 'cove',
      url: `examples/lab.html?${GL}`,
      action: async (page) => {
        await page.locator('button[data-p="ocean"]').click({ timeout: 10_000 }).catch(() => {})
        await page.waitForTimeout(3000)
      },
    },
  ]

const sceneUrlsForNetworkAudit = [
  `index.html?${GL}`,
  `index.html?scene=rapids&${GL}`,
  `index.html?scene=falls&${GL}`,
  `index.html?scene=lake&${GL}`,
  `index.html?scene=lake&view=snell&env=original&${GL}`,
  `index.html?scene=rain&${GL}`,
  `index.html?scene=shore&${GL}`,
  `index.html?scene=shore&study=barrel&view=ride&${GL}`,
  `index.html?study=swash&view=reef&q=2&env=original&${GL}`,
  `index.html?study=lagoon&view=coral&q=2&env=original&${GL}`,
  `index.html?study=lagoon&view=garden&q=2&${GL}`,
  `index.html?study=lagoon&view=meadow&${GL}`,
  `index.html?study=mangrove&${GL}`,
  `index.html?study=swell&${GL}`,
  `index.html?study=skiff&${GL}`,
  `index.html?study=offshore&${GL}`,
  `index.html?study=connected&${GL}`,
  `index.html?study=freeze&${GL}`,
  `index.html?study=icicles&${GL}`,
  `index.html?study=glacier&${GL}`,
  `index.html?study=pack&${GL}`,
  `index.html?scene=falls&study=frost&${GL}`,
  `examples/lab.html?${GL}`,
]

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const preview = Bun.spawn(['bun', 'run', 'scripts/static-preview.ts'], {
  cwd: `${import.meta.dir}/..`,
  env: { ...process.env, WATERY_PORT: PORT },
  stdout: 'ignore',
  stderr: 'inherit',
})
await Bun.sleep(1500)

const networkLog: { scene: string; requests: string[]; failures: string[] }[] = []

try {
  await waitForServer(`${origin}index.html`)

  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: webgl2SwiftShaderArgs(),
  })

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await desktop.goto(`${origin}index.html?${GL}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitSceneReady(desktop)
  await assertPageErrors(desktop)
  const desktopRenderer = await rendererInfo(desktop)
  const desktopPng = path.join(docsDir, 'wateryjs-lab-desktop-1440x900.png')
  await desktop.screenshot({ path: desktopPng })
  fs.copyFileSync(desktopPng, path.join(artifactsDir, 'wateryjs-lab-desktop-1440x900.png'))
  const desktopMean = meanLuminance(desktopPng)
  if (desktopMean < 8) throw new Error(`desktop screenshot too dark (mean ${desktopMean})`)

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await mobile.goto(`${origin}index.html?${GL}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitSceneReady(mobile)
  await assertPageErrors(mobile)
  const mobilePng = path.join(docsDir, 'wateryjs-lab-mobile-390x844.png')
  await mobile.screenshot({ path: mobilePng })
  fs.copyFileSync(mobilePng, path.join(artifactsDir, 'wateryjs-lab-mobile-390x844.png'))
  const mobileMean = meanLuminance(mobilePng)
  if (mobileMean < 8) throw new Error(`mobile screenshot too dark (mean ${mobileMean})`)

  const walkPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: artifactsDir, size: { width: 1440, height: 900 } },
  })
  const video = walkPage.video()
  for (const step of walkthroughSteps) {
    await walkPage.goto(`${origin}${step.url}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await waitSceneReady(walkPage)
    if (step.action) await step.action(walkPage)
    await walkPage.locator('#quality').selectOption('2').catch(() => {})
    await walkPage.waitForTimeout(2500)
    const plants = walkPage.locator('#plants')
    if (await plants.isVisible().catch(() => false)) {
      await plants.click().catch(() => {})
      await walkPage.waitForTimeout(2000)
    }
  }
  await walkPage.close()
  const rawVideo = await video?.path()
  const walkWebm = path.join(docsDir, 'wateryjs-lab-walkthrough.webm')
  if (rawVideo) fs.copyFileSync(rawVideo, walkWebm)
  fs.copyFileSync(walkWebm, path.join(artifactsDir, 'wateryjs-lab-walkthrough.webm'))

  for (const rel of sceneUrlsForNetworkAudit) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const requests: string[] = []
    const failures: string[] = []
    page.on('request', (r) => requests.push(r.url()))
    page.on('requestfailed', (r) => failures.push(`${r.url()} ${r.failure()?.errorText ?? ''}`))
    page.on('pageerror', (e) => failures.push(`pageerror:${e.message}`))
    try {
      await page.goto(`${origin}${rel}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
      await waitSceneReady(page, rel.includes('q=2') ? 360_000 : 300_000)
      if (rel.includes('index.html') && rel.includes('scene=') && !rel.includes('study=')) {
        const sound = page.locator('#sound')
        if (await sound.isVisible().catch(() => false)) {
          await sound.click()
          await page.waitForTimeout(2000)
        }
      }
    } catch (e) {
      failures.push(`ready:${String(e)}`)
    }
    networkLog.push({ scene: rel, requests, failures })
    await page.close()
  }

  await browser.close()

  fs.writeFileSync(
    path.join(docsDir, 'capture-meta.json'),
    JSON.stringify(
      {
        backend: 'WebGL 2 (forced ?gl=1)',
        chromiumArgs: webgl2SwiftShaderArgs(),
        desktopRenderer,
        desktopMeanLuminance: desktopMean,
        mobileMeanLuminance: mobileMean,
        capturedAtUtc: new Date().toISOString(),
      },
      null,
      2,
    ),
  )

  const failedScenes = networkLog.filter((s) => s.failures.length)
  if (failedScenes.length) {
    throw new Error(`network/page failures: ${JSON.stringify(failedScenes.slice(0, 3))}`)
  }

  console.log(
    JSON.stringify({
      ok: true,
      desktopRenderer,
      desktopMean,
      mobileMean,
      scenesAudited: networkLog.length,
    }),
  )
} finally {
  preview.kill()
}