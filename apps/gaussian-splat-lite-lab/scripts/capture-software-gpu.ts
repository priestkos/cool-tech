import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const appRoot = path.join(import.meta.dir, '..')
const artifacts = '/opt/cursor/artifacts'
const PORT = 4190 + Math.floor(Math.random() * 50)
const origin = `http://127.0.0.1:${PORT}/`
fs.mkdirSync(artifacts, { recursive: true })

function meanLuma(buf: Buffer): number {
  const png = PNG.sync.read(buf)
  let sum = 0
  let n = 0
  for (let y = 0; y < png.height; y += 6) {
    for (let x = 0; x < png.width; x += 6) {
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
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await page.waitForTimeout(15000)
  const canvas = page.locator('canvas').first()
  await canvas.waitFor({ state: 'visible', timeout: 90_000 })
  const shot = path.join(artifacts, 'gaussian-splat-lite-lab-software-gpu.png')
  const buf = await page.screenshot({ path: shot })
  const mean = meanLuma(buf)
  await browser.close()
  if (mean <= 8) throw new Error(`Viewport too dark: mean ${mean}`)
  const filtered = errors.filter(
    (e) => !e.includes('popErrorScope') && !e.includes('WebGPU Device Lost'),
  )
  if (filtered.length) throw new Error(filtered.join(' | '))
  console.log(JSON.stringify({ pass: true, meanLuma: mean, shot, errors: 0 }))
} finally {
  preview.kill()
}