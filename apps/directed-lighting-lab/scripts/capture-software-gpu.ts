import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const appRoot = path.join(import.meta.dir, '..')
const artifacts = '/opt/cursor/artifacts'
const distDir = path.join(appRoot, 'dist')
const PORT = 4173 + Math.floor(Math.random() * 200)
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

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('dist/ missing — run bun run build first')
}

const preview = spawn(
  'bun',
  ['x', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: appRoot, stdio: 'ignore' },
)

async function waitReady(url: string) {
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`preview not ready: ${url}`)
}

const errors: string[] = []
let mean = 0
let statusLabel = ''
let webgpuReady = false

try {
  await waitReady(origin)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    headless: true,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await page.waitForTimeout(12_000)
  statusLabel = await page.locator('div').filter({ hasText: 'WebGPU' }).first().innerText().catch(() => '')
  webgpuReady = /WebGPU active/i.test(statusLabel)
  const canvas = page.locator('canvas').first()
  await canvas.waitFor({ state: 'visible', timeout: 90_000 }).catch(() => {})
  const shot = path.join(artifacts, 'directed-lighting-lab-software-gpu.png')
  const buf = await page.screenshot({ path: shot, animations: 'disabled' })
  mean = meanLuma(buf)
  await browser.close()
  if (webgpuReady && mean <= 12) {
    throw new Error(`Canvas too dark (mean RGB ${mean.toFixed(1)})`)
  }
  const filtered = errors.filter((e) => !e.includes('popErrorScope'))
  if (filtered.length > 0) {
    throw new Error(`Console/page errors: ${filtered.join(' | ')}`)
  }
  console.log(
    JSON.stringify({
      pass: true,
      webgpuReady,
      statusLabel,
      meanLuma: mean,
      shot,
      errors: errors.length,
      ignoredWebGpuPopErrorScope: errors.length - filtered.length,
    }),
  )
} finally {
  preview.kill()
}