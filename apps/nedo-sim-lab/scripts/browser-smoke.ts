/**
 * Headless smoke: loads the lab, waits for stats or error banner.
 */
import { chromium } from 'playwright'

const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu'] })
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.waitForTimeout(8000)
  const shot = `/opt/cursor/artifacts/nedo-sim-lab-${name}.png`
  await page.screenshot({ path: shot, fullPage: true })
  const webgpuBadge = await page.locator('text=WebGPU').first().textContent()
  const error = await page.locator('.lab-error').textContent().catch(() => null)
  console.log(JSON.stringify({ viewport: name, webgpuBadge, error, shot }))
  await browser.close()
}

await smokeViewport(1440, 900, 'desktop')
await smokeViewport(390, 844, 'mobile')