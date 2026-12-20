import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.STORM_LAB_PORT ?? '5297'
const base = `http://127.0.0.1:${PORT}/?webgl=1`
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

async function assertNoContextLoss(page: import('playwright').Page) {
  const loss = await page.evaluate(() => document.body.dataset.webglContextLossCount ?? '0')
  if (loss !== '0') throw new Error(`WebGL context lost ${loss} time(s)`)
  if (await page.getByTestId('valley-lost').isVisible()) {
    throw new Error('Valley lost badge is visible')
  }
}

async function bootWebGL(page: import('playwright').Page) {
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('backend-label').filter({ hasText: 'WebGL' }).waitFor({ timeout: 120_000 })
  await page.getByTestId('storm-ready').waitFor({ timeout: 120_000 })
  for (let i = 0; i < 90; i++) {
    const w = await page.evaluate(() => document.querySelector('canvas')?.width ?? 0)
    if (w >= 280) break
    await page.waitForTimeout(1000)
  }
  await page.waitForTimeout(12_000)
  await assertNoContextLoss(page)
}

async function clickSlider(page: import('playwright').Page, testId: string, fraction: number) {
  const box = await page.getByTestId(testId).boundingBox()
  if (!box) throw new Error(`missing slider ${testId}`)
  await page.mouse.click(box.x + box.width * fraction, box.y + box.height / 2)
}

async function recordWalkthrough(page: import('playwright').Page) {
  await clickSlider(page, 'front-slider', 0.25)
  await page.waitForTimeout(2500)
  await clickSlider(page, 'front-slider', 0.65)
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-testid="play-front"]')?.click())
  await page.waitForTimeout(7000)
  await clickSlider(page, 'wind-slider', 0.55)
  await page.waitForTimeout(2000)
  await clickSlider(page, 'precip-slider', 0.8)
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-testid="season-autumn"]')?.click())
  await page.waitForTimeout(4500)
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-testid="season-winter"]')?.click())
  await page.waitForTimeout(5000)
  await clickSlider(page, 'front-slider', 0.56)
  await page.waitForTimeout(4500)
  const audioBtn = page.getByTestId('enable-audio')
  await audioBtn.scrollIntoViewIfNeeded()
  await audioBtn.click({ timeout: 15_000 })
  await page.waitForTimeout(800)
  const strikeBtn = page.getByTestId('strike-lightning')
  await strikeBtn.scrollIntoViewIfNeeded()
  await strikeBtn.click({ timeout: 15_000 })
  await page.waitForTimeout(2500)
  await strikeBtn.click({ timeout: 15_000 })
  await page.waitForTimeout(6000)
  await assertNoContextLoss(page)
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
    await bootWebGL(page)
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-testid="season-autumn"]')?.click())
    await page.waitForTimeout(3000)
    const docPng = path.join(docsDir, `storm-lab-${name}.png`)
    const artPng = path.join(artifactsDir, `allweatherjs-storm-lab-${name}.png`)
    await page.screenshot({ path: docPng, fullPage: true, timeout: 90_000, animations: 'disabled' })
    fs.copyFileSync(docPng, artPng)
    const mean = pngMeanLuminance(docPng)
    if (mean < 24) throw new Error(`Screenshot ${name} too dark (mean ${mean})`)
    await assertNoContextLoss(page)
    await page.close()
  }

  const videoPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: artifactsDir, size: { width: 1440, height: 900 } },
  })
  await bootWebGL(videoPage)
  const renderer = await videoPage.getByTestId('backend-label').innerText()
  await recordWalkthrough(videoPage)
  await videoPage.waitForTimeout(2000)
  const video = await videoPage.video()
  await videoPage.close()
  const webm = await video?.path()
  const docWebm = path.join(docsDir, 'storm-lab-walkthrough.webm')
  if (webm) fs.copyFileSync(webm, docWebm)
  fs.copyFileSync(docWebm, path.join(artifactsDir, 'allweatherjs-storm-lab-walkthrough.webm'))
  await browser.close()

  console.log(
    JSON.stringify(
      {
        renderer,
        docs: fs.readdirSync(docsDir),
        artifacts: [
          'allweatherjs-storm-lab-desktop-1440x900.png',
          'allweatherjs-storm-lab-mobile-390x844.png',
          'allweatherjs-storm-lab-walkthrough.webm',
        ],
      },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}