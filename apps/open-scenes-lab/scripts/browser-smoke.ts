/**
 * Software-GPU smoke: swiftshader/angle paths; luminance check on viewer screenshot (not 2D canvas readback).
 */
import { mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { chromium } from 'playwright'

const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'
const repoRoot = path.resolve(import.meta.dir, '..')
const docsDir = path.join(repoRoot, 'docs')
mkdirSync(docsDir, { recursive: true })

function meanLuminancePng(file: string): number {
  const script = path.join(import.meta.dir, 'png-mean-luminance.mjs')
  const r = spawnSync(process.execPath, [script, file], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(r.stderr || 'luminance failed')
  return Number.parseFloat(r.stdout.trim())
}

const chromeArgs = [
  '--enable-unsafe-webgpu',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--disable-gpu-sandbox',
]

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({ headless: true, args: chromeArgs })
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 180_000 })
  await page.waitForTimeout(26_000)

  const shot = path.join(docsDir, `smoke-${name}.png`)
  await page.locator('.viewer-wrap').screenshot({ path: shot })

  const lum = meanLuminancePng(shot)
  const badge = await page.locator('.badge').first().textContent()
  console.log(JSON.stringify({ viewport: name, lum, badge, shot }))

  if (lum < 6) {
    await browser.close()
    throw new Error(`Viewer too dark (mean luminance ${lum}); likely failed GPU render`)
  }

  await page.getByRole('button', { name: /drizzle/i }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /HD/i }).click()
  await page.waitForTimeout(1500)
  await browser.close()
  return shot
}

const desktopShot = path.join(docsDir, 'lab-desktop.png')
await smokeViewport(1440, 900, 'desktop-1440x900')
await smokeViewport(390, 844, 'mobile-390x844')

// Copy primary desktop capture for docs
await Bun.write(desktopShot, Bun.file(path.join(docsDir, 'smoke-desktop-1440x900.png')))

const browser = await chromium.launch({ headless: true, args: chromeArgs })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(base, { waitUntil: 'networkidle', timeout: 180_000 })
await page.waitForTimeout(4000)
await page.getByRole('button', { name: /01C/i }).click()
await page.waitForTimeout(6000)
await page.getByRole('button', { name: /drizzle/i }).click()
await page.waitForTimeout(3000)
const video = page.video()
await page.close()
await context.close()
await browser.close()

if (video) {
  const raw = await video.path()
  const dest = path.join(docsDir, 'lab-walkthrough.webm')
  await Bun.write(dest, Bun.file(raw))
  const lum = meanLuminancePng(desktopShot)
  console.log(JSON.stringify({ video: dest, screenshot: desktopShot, desktopLuminance: lum }))
}