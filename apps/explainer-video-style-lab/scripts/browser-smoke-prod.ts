import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.EXPLAINER_LAB_PROD_PORT ?? '5297'
const basePath = '/apps/explainer-video-style-lab/'
const base = `http://127.0.0.1:${PORT}${basePath}`

async function waitForOk(url: string) {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(250)
  }
  throw new Error(`timeout waiting for ${url}`)
}

const dist = path.join(import.meta.dir, '../dist')
if (!fs.existsSync(dist)) throw new Error('Run bun run build -- --base=/apps/explainer-video-style-lab/ first')

const preview = Bun.spawn(
  ['bun', 'run', 'vite', 'preview', '--port', PORT, '--host', '127.0.0.1', '--strictPort', '--base', basePath],
  { cwd: `${import.meta.dir}/..`, stdout: 'ignore', stderr: 'inherit' },
)

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const externals: string[] = []
  page.on('request', (req) => {
    const u = req.url()
    const origin = `http://127.0.0.1:${PORT}`
    if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) externals.push(u)
  })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stage-mount"]')?.getAttribute('data-stage-ready') === 'true',
    undefined,
    { timeout: 90_000 },
  )
  const demoRes = await fetch(
    `http://127.0.0.1:${PORT}${basePath}vendor/explainer-video/demos/vox-halftone/index.html?capture=1&hud=0`,
  )
  if (!demoRes.ok) throw new Error(`Demo page HTTP ${demoRes.status}`)
  await browser.close()
  if (externals.length) throw new Error(`External requests: ${externals.join(', ')}`)
  console.log(JSON.stringify({ ok: true, demoStatus: demoRes.status }, null, 2))
} finally {
  preview.kill()
}