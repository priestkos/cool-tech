import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const appRoot = path.join(import.meta.dir, '..')
const artifacts = '/opt/cursor/artifacts'
const PORT = 4280 + Math.floor(Math.random() * 40)
const origin = `http://127.0.0.1:${PORT}/`
fs.mkdirSync(artifacts, { recursive: true })

function meanLuma(buf: Buffer): number {
  const png = PNG.sync.read(buf)
  let sum = 0
  let n = 0
  for (let y = 0; y < png.height; y += 4) {
    for (let x = 0; x < png.width; x += 4) {
      const i = (png.width * y + x) << 2
      sum += png.data[i]! + png.data[i + 1]! + png.data[i + 2]!
      n++
    }
  }
  return sum / n / 3
}

const preview = spawn(
  'bun',
  ['x', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: appRoot, stdio: 'ignore' },
)

const errors: string[] = []
try {
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(origin)).ok) break
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    headless: true,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  const ignored = /popErrorScope|WebGPU Device Lost|Instance dropped/i
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const t = m.text()
      if (!ignored.test(t)) errors.push(t)
    }
  })
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('demo-iframe').waitFor({ state: 'attached', timeout: 90_000 })
  await page.getByTestId('transport-play').waitFor({ state: 'visible', timeout: 120_000 })
  await page.waitForFunction(
    () => {
      const btn = document.querySelector('[data-testid="transport-play"]')
      return btn instanceof HTMLButtonElement && !btn.disabled
    },
    undefined,
    { timeout: 120_000 },
  )
  await page.waitForTimeout(4000)
  const shot = path.join(artifacts, 'explainer-video-style-lab-software-gpu.png')
  const crop = await page.screenshot({ path: shot, fullPage: true, animations: 'disabled', timeout: 120_000 })
  const mean = meanLuma(crop)
  await browser.close()
  if (mean <= 12) throw new Error(`Stage too dark: mean ${mean}`)
  if (errors.length) throw new Error(errors.join(' | '))
  console.log(JSON.stringify({ pass: true, meanLuma: mean, shot, errors: 0 }))
} finally {
  preview.kill()
}