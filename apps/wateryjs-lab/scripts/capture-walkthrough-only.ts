import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { chromiumExecutable, webgl2SwiftShaderArgs } from './software-chromium-args.ts'

const PORT = String(5400 + Math.floor(Math.random() * 200))
process.env.WATERY_PORT = PORT
const origin = `http://127.0.0.1:${PORT}/apps/wateryjs-lab/`
const GL = 'gl=1&q=1'
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'

async function waitSceneReady(page: import('playwright').Page) {
  await page.waitForFunction(
    () => {
      const status = document.getElementById('status')
      const canvas = document.querySelector('canvas') as HTMLCanvasElement | null
      const load = document.getElementById('load')
      const statusHidden =
        !status || status.hidden || getComputedStyle(status).display === 'none' || !status.textContent?.trim()
      const loadGone = !load || load.hidden || getComputedStyle(load).display === 'none'
      return statusHidden && loadGone && canvas && canvas.width > 100
    },
    undefined,
    { timeout: 300_000 },
  )
  await page.waitForTimeout(3000)
}

const steps = [
  `index.html?${GL}`,
  `index.html?scene=falls&${GL}`,
  `index.html?scene=lake&view=snell&env=original&${GL}`,
  `index.html?study=lagoon&view=coral&env=original&${GL}`,
  `index.html?study=glacier&${GL}`,
  `examples/lab.html?${GL}`,
]

const preview = Bun.spawn(['bun', 'run', 'scripts/static-preview.ts'], {
  cwd: `${import.meta.dir}/..`,
  env: { ...process.env, WATERY_PORT: PORT },
  stderr: 'inherit',
})
await Bun.sleep(1500)

const browser = await chromium.launch({ executablePath: chromiumExecutable, args: webgl2SwiftShaderArgs() })
const page = await browser.newPage({
  viewport: { width: 1024, height: 640 },
  recordVideo: { dir: artifactsDir, size: { width: 1024, height: 640 } },
})
const video = page.video()

try {
  for (const rel of steps) {
    await page.goto(`${origin}${rel}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await waitSceneReady(page)
    await page.locator('#quality').selectOption('1').catch(() => {})
    await page.locator('#plants').click().catch(() => {})
    await page.waitForTimeout(1800)
    if (rel.includes('examples/lab')) {
      await page.locator('button[data-p="ocean"]').click().catch(() => {})
      await page.waitForTimeout(3000)
    }
  }
} finally {
  await page.close()
  await browser.close()
  preview.kill()
}

const raw = await video?.path()
const out = path.join(docsDir, 'wateryjs-lab-walkthrough.webm')
if (raw) {
  const ff = Bun.spawn(
    [
      'ffmpeg',
      '-y',
      '-i',
      raw,
      '-c:v',
      'libvpx-vp9',
      '-t',
      '75',
      '-b:v',
      '110k',
      '-an',
      out,
    ],
    { stderr: 'inherit' },
  )
  await ff.exited
  fs.copyFileSync(out, path.join(artifactsDir, 'wateryjs-lab-walkthrough.webm'))
  console.log('saved', out, fs.statSync(out).size)
}