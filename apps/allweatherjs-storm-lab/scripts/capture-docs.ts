import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.STORM_LAB_PORT ?? '5297'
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

async function rendererLabel(page: import('playwright').Page) {
  return page.getByTestId('backend-label').innerText()
}

async function waitForCanvasReady(page: import('playwright').Page, minWidth = 280) {
  await page.getByTestId('storm-ready').waitFor({ timeout: 120_000 })
  for (let i = 0; i < 90; i++) {
    const w = await page.evaluate(() => document.querySelector('canvas')?.width ?? 0)
    if (w >= minWidth) {
      await page.waitForTimeout(20_000)
      return
    }
    await page.waitForTimeout(1000)
  }
  throw new Error('canvas never reached render size')
}

async function captureSetup(page: import('playwright').Page) {
  await page.waitForTimeout(4000)
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="play-front"]')?.click()
  })
  await page.waitForTimeout(3000)
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="season-winter"]')?.click()
  })
  await page.waitForTimeout(2000)
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="season-autumn"]')?.click()
  })
  await page.waitForTimeout(3000)
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="enable-audio"]')?.click()
    document.querySelector<HTMLElement>('[data-testid="strike-lightning"]')?.click()
  })
  await page.waitForTimeout(2500)
}

const vite = Bun.spawn(
  ['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort', '--bypass-lock'],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: 'ignore',
    stderr: 'inherit',
  },
)

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  for (const [name, width, height] of [
    ['desktop-1440x900', 1440, 900],
    ['mobile-390x844', 390, 844],
  ] as const) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
    await page.getByTestId('backend-toggle').click({ force: true })
    await page.getByTestId('backend-label').filter({ hasText: 'WebGL' }).waitFor({ timeout: 120_000 })
    await waitForCanvasReady(page, width < 500 ? 260 : 400)
    await captureSetup(page)
    const docPng = path.join(docsDir, `storm-lab-${name}.png`)
    const artPng = path.join(artifactsDir, `allweatherjs-storm-lab-${name}.png`)
    await page.screenshot({ path: docPng, fullPage: true, timeout: 90_000, animations: 'disabled' })
    fs.copyFileSync(docPng, artPng)
    const mean = pngMeanLuminance(docPng)
    if (mean < 24) throw new Error(`Screenshot ${name} too dark (mean ${mean})`)
    await page.close()
  }

  const videoPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: artifactsDir, size: { width: 1440, height: 900 } },
  })
  await videoPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await videoPage.getByTestId('backend-toggle').click()
  await videoPage.getByTestId('backend-label').filter({ hasText: 'WebGL' }).waitFor({ timeout: 120_000 })
  const renderer = await rendererLabel(videoPage)
  await captureSetup(videoPage)
  await videoPage.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="play-front"]')?.click()
  })
  await videoPage.waitForTimeout(8000)
  const video = await videoPage.video()
  await videoPage.close()
  const webm = await video?.path()
  const docWebm = path.join(docsDir, 'storm-lab-walkthrough.webm')
  if (webm) fs.copyFileSync(webm, docWebm)
  const artWebm = path.join(artifactsDir, 'allweatherjs-storm-lab-walkthrough.webm')
  if (webm) fs.copyFileSync(webm, artWebm)
  await browser.close()

  console.log(
    JSON.stringify(
      {
        renderer,
        docs: fs.readdirSync(docsDir),
        artifacts: ['allweatherjs-storm-lab-desktop-1440x900.png', 'allweatherjs-storm-lab-mobile-390x844.png', 'allweatherjs-storm-lab-walkthrough.webm'],
      },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}