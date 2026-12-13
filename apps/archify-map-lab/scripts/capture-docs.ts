import { chromium } from 'playwright'
import { copyFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptsDir = path.dirname(fileURLToPath(import.meta.url))
const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'
const docsDir = path.join(scriptsDir, '../docs')
mkdirSync(docsDir, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
await page.getByTestId('validation-ok').waitFor({ timeout: 120_000 })
await page.waitForTimeout(2_000)

const screenshotPath = path.join(docsDir, 'archify-map-lab-screenshot.png')
await page.screenshot({ path: screenshotPath, fullPage: true })

const videoDir = '/opt/cursor/artifacts'
mkdirSync(videoDir, { recursive: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } },
})
const vPage = await context.newPage()
await vPage.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
await vPage.getByTestId('validation-ok').waitFor({ timeout: 120_000 })
await vPage.getByTestId('fixture-select').selectOption('mco-runtime.architecture.json')
await vPage.waitForTimeout(3_000)
await vPage.getByTestId('delta-button').click()
await vPage.waitForTimeout(2_000)
const chip = vPage.getByTestId('component-trace').locator('button').first()
await chip.click()
await vPage.waitForTimeout(2_000)
await context.close()

const video = vPage.video()
const rawVideo = video ? await video.path() : null
const docsVideo = path.join(docsDir, 'archify-map-lab-demo.mp4')
if (rawVideo) {
  copyFileSync(rawVideo, docsVideo)
}
await browser.close()
console.log(JSON.stringify({ screenshotPath, docsVideo }, null, 2))