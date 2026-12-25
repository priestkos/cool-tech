import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from 'playwright'
import { PNG } from 'pngjs'
import { catalog } from '../demo/catalog.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(__dirname, '..')
const PORT = 4179
const SUBPATH = '/apps/fireyjs-fire-lab/'
const SWIFT_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
]

async function waitReady(page: Page): Promise<void> {
  await page.waitForFunction(() => document.body.dataset.ready === 'true', { timeout: 90_000 })
  await page.waitForFunction(() => document.getElementById('boot')?.hasAttribute('hidden'), { timeout: 90_000 })
  await page.waitForFunction(() => !document.getElementById('lab')?.hasAttribute('aria-busy'), { timeout: 90_000 })
  await page.waitForTimeout(350)
}

async function meanLuma(page: Page): Promise<number> {
  const box = await page.locator('#stage canvas').boundingBox()
  if (!box) return 0
  const buf = await page.screenshot({ type: 'png', clip: box, animations: 'disabled', timeout: 60_000 })
  const png = PNG.sync.read(buf)
  let sum = 0
  let n = 0
  for (let y = 0; y < png.height; y += 8) {
    for (let x = 0; x < png.width; x += 8) {
      const i = (png.width * y + x) << 2
      sum += png.data[i]! + png.data[i + 1]! + png.data[i + 2]!
      n++
    }
  }
  return sum / n / 3
}

const serveRoot = path.join(appRoot, '.verify-serve')
if (!fs.existsSync(path.join(serveRoot, 'apps/fireyjs-fire-lab/index.html'))) {
  throw new Error('Run capture or build + serve setup first')
}

const preview = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', serveRoot], {
  stdio: 'ignore',
})
await new Promise((r) => setTimeout(r, 800))

const results: { id: string; mean: number; failedRequests: string[]; ok: boolean }[] = []

for (const { id } of catalog) {
  const failed: string[] = []
  const browser = await chromium.launch({ args: SWIFT_ARGS })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('requestfailed', (req) => failed.push(req.url()))
  const url = `http://127.0.0.1:${PORT}${SUBPATH}?gl&scene=${id}`
  await page.goto(url, { waitUntil: 'load', timeout: 90_000 })
  await waitReady(page)
  const mean = await meanLuma(page)
  results.push({ id, mean, failedRequests: failed, ok: mean > 12 && failed.length === 0 })
  console.log(id, mean.toFixed(1), failed.length ? `FAIL:${failed.length}` : 'ok')
  await browser.close()
}

preview.kill()

const out = path.join(appRoot, 'docs', 'scene-audit.json')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, `${JSON.stringify({ scenes: results, allOk: results.every((r) => r.ok) }, null, 2)}\n`)
if (!results.every((r) => r.ok)) process.exit(1)