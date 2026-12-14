import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.PUPPET_LAB_PORT ?? '5295'
const base = `http://127.0.0.1:${PORT}`
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'

async function waitForOk(url: string) {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(250)
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function readRenderer(page: import('playwright').Page) {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="renderer-string"]')
    return el?.textContent?.replace(/^WebGL renderer:\s*/, '') ?? null
  })
}

async function assertCanvasVisible(page: import('playwright').Page) {
  const ok = await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="stage-mount"] canvas') as HTMLCanvasElement | null
    if (!canvas) return false
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      if (ext) {
        const name = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) as string
        ;(window as unknown as { __labRenderer?: string }).__labRenderer = name
      }
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return true
    const w = canvas.width
    const h = canvas.height
    const d = ctx.getImageData(Math.floor(w * 0.5), Math.floor(h * 0.4), 16, 16).data
    let lit = 0
    for (let i = 0; i < d.length; i += 4) if (d[i]! + d[i + 1]! + d[i + 2]! > 30) lit++
    return lit > 10
  })
  if (!ok) throw new Error('Capture failed: stage canvas appears blank')
}

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

let renderer = 'unknown'

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 90_000 })
  await page.getByTestId('lab-shell').waitFor()
  await page.waitForTimeout(1500)
  await page.getByTestId('theatre-select').selectOption('carnival')
  await page.getByTestId('puppet-select').selectOption('usher')
  await page.getByTestId('gesture-grid').getByRole('button', { name: 'bow' }).click()
  await page.waitForTimeout(1500)

  await assertCanvasVisible(page)
  renderer = (await readRenderer(page)) ?? 'unknown'

  const screenshot = path.join(docsDir, 'puppet-theater-lab-desktop.png')
  await page.screenshot({ path: screenshot, fullPage: false })
  fs.copyFileSync(screenshot, path.join(artifactsDir, 'puppet-theater-lab-desktop.png'))

  const videoPath = path.join(docsDir, 'puppet-theater-lab-demo.webm')
  const recordPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
  })
  await recordPage.goto(base, { waitUntil: 'networkidle' })
  await recordPage.waitForTimeout(1200)
  await recordPage.getByTestId('theatre-select').selectOption('abyss')
  await recordPage.waitForTimeout(900)
  await recordPage.getByTestId('place-select').selectOption('sea')
  await recordPage.waitForTimeout(900)
  await recordPage.getByTestId('expression-grid').getByRole('button', { name: 'happy' }).click()
  await recordPage.waitForTimeout(800)
  await recordPage.getByTestId('loop-grid').getByRole('button', { name: 'dance' }).click()
  await recordPage.waitForTimeout(800)
  await recordPage.getByTestId('mode-scene').click()
  await recordPage.waitForTimeout(800)
  await recordPage.getByTestId('scene-play').click()
  await recordPage.waitForTimeout(4500)
  const vid = await recordPage.video()?.path()
  await recordPage.close()
  await browser.close()
  if (vid) {
    fs.copyFileSync(vid, videoPath)
    fs.copyFileSync(vid, path.join(artifactsDir, 'puppet-theater-lab-demo.webm'))
  }

  fs.writeFileSync(
    path.join(docsDir, 'capture-meta.json'),
    `${JSON.stringify({ renderer, capturedAtUtc: new Date().toISOString(), chromiumArgs: softwareGpuChromiumArgs() }, null, 2)}\n`,
  )
  console.log(JSON.stringify({ renderer, screenshot, video: videoPath }, null, 2))
} finally {
  vite.kill()
}