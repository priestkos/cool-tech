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

async function waitForExploreStage(page: import('playwright').Page) {
  await page.waitForFunction(
    () => {
      const mount = document.querySelector('[data-testid="stage-mount"]') as HTMLElement | null
      if (!mount || mount.dataset.stageReady !== 'true' || mount.dataset.stageFrame !== 'open') return false
      const canvas = mount.querySelector('canvas') as HTMLCanvasElement | null
      if (!canvas || canvas.width < 16) return false
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
      if (!gl) return false
      const w = canvas.width
      const h = canvas.height
      const buf = new Uint8Array(12 * 12 * 4)
      gl.readPixels(Math.floor(w * 0.48), Math.floor(h * 0.42), 12, 12, gl.RGBA, gl.UNSIGNED_BYTE, buf)
      let vivid = 0
      for (let i = 0; i < buf.length; i += 4) {
        const r = buf[i]!
        const g = buf[i + 1]!
        const b = buf[i + 2]!
        const sum = r + g + b
        if (Math.max(r, g, b) - Math.min(r, g, b) > 18 && sum > 60) vivid++
      }
      return vivid > 12
    },
    undefined,
    { timeout: 45_000 },
  )
}

async function readRenderer(page: import('playwright').Page) {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="renderer-string"]')
    return el?.textContent?.replace(/^WebGL renderer:\s*/, '') ?? null
  })
}

async function captureViewportShot(page: import('playwright').Page, width: number, height: number, out: string) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(600)
  await waitForExploreStage(page)
  if (width < 500) {
    await page.getByTestId('stage-panel').scrollIntoViewIfNeeded()
    await page.waitForTimeout(500)
    await page.screenshot({ path: out, fullPage: false })
    return
  }
  await page.screenshot({ path: out, fullPage: false })
}

async function trimVideoLeadIn(src: string, dest: string, skipSec = 2.5) {
  const proc = Bun.spawn(
    ['ffmpeg', '-y', '-ss', String(skipSec), '-i', src, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', dest],
    { stdout: 'ignore', stderr: 'inherit' },
  )
  const code = await proc.exited
  if (code !== 0) throw new Error(`ffmpeg trim failed (${code})`)
}

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const stray = path.join(docsDir, 'page@5f285ef4f9702cfb7ddc4c2b295547c0.webm')
if (fs.existsSync(stray)) fs.unlinkSync(stray)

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

  const warmup = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await warmup.goto(base, { waitUntil: 'networkidle', timeout: 90_000 })
  await warmup.getByTestId('lab-shell').waitFor()
  await warmup.getByTestId('puppet-select').selectOption('usher')
  await waitForExploreStage(warmup)
  await warmup.getByTestId('gesture-grid').getByRole('button', { name: 'wave' }).click()
  await warmup.waitForTimeout(800)
  renderer = (await readRenderer(warmup)) ?? renderer
  await warmup.close()

  const desktopPath = path.join(docsDir, 'puppet-theater-lab-desktop.png')
  const mobilePath = path.join(docsDir, 'puppet-theater-lab-mobile.png')
  const shotPage = await browser.newPage()
  await shotPage.goto(base, { waitUntil: 'networkidle' })
  await shotPage.getByTestId('puppet-select').selectOption('usher')
  await captureViewportShot(shotPage, 1440, 900, desktopPath)
  await captureViewportShot(shotPage, 390, 844, mobilePath)
  fs.copyFileSync(desktopPath, path.join(artifactsDir, 'puppet-theater-lab-desktop.png'))
  fs.copyFileSync(mobilePath, path.join(artifactsDir, 'puppet-theater-lab-mobile.png'))
  await shotPage.close()

  const videoPath = path.join(docsDir, 'puppet-theater-lab-demo.webm')
  const recordPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
  })
  await recordPage.goto(base, { waitUntil: 'networkidle' })
  await recordPage.getByTestId('lab-shell').waitFor()
  await recordPage.getByTestId('puppet-select').selectOption('pim')
  await waitForExploreStage(recordPage)
  await recordPage.waitForTimeout(1500)
  await recordPage.getByTestId('expression-grid').getByRole('button', { name: 'surprised' }).click()
  await recordPage.waitForTimeout(700)
  await recordPage.getByTestId('gesture-grid').getByRole('button', { name: 'bow' }).click()
  await recordPage.waitForTimeout(1200)
  await recordPage.getByTestId('loop-grid').getByRole('button', { name: 'sway' }).click()
  await recordPage.waitForTimeout(1800)
  await recordPage.getByTestId('theatre-select').selectOption('woodland')
  await recordPage.waitForTimeout(1600)
  await recordPage.getByTestId('place-select').selectOption('forest')
  await recordPage.waitForTimeout(1600)
  await recordPage.getByTestId('mode-scene').click()
  await recordPage.waitForTimeout(1200)
  await recordPage.getByTestId('scene-play').click()
  await recordPage.waitForTimeout(8000)

  const rawVid = await recordPage.video()?.path()
  await recordPage.close()
  await browser.close()

  if (rawVid && fs.existsSync(rawVid)) {
    const trimmed = path.join(docsDir, 'puppet-theater-lab-demo-trimmed.webm')
    await trimVideoLeadIn(rawVid, trimmed, 3.5)
    fs.copyFileSync(trimmed, videoPath)
    if (rawVid !== videoPath && rawVid.includes('page@')) fs.unlinkSync(rawVid)
    fs.unlinkSync(trimmed)
    fs.copyFileSync(videoPath, path.join(artifactsDir, 'puppet-theater-lab-demo.webm'))
  }
  for (const f of fs.readdirSync(docsDir)) {
    if (f.startsWith('page@') && f.endsWith('.webm')) fs.unlinkSync(path.join(docsDir, f))
  }

  fs.writeFileSync(
    path.join(docsDir, 'capture-meta.json'),
    `${JSON.stringify(
      {
        renderer,
        capturedAtUtc: new Date().toISOString(),
        chromiumArgs: softwareGpuChromiumArgs(),
        screenshots: ['puppet-theater-lab-desktop.png', 'puppet-theater-lab-mobile.png'],
      },
      null,
      2,
    )}\n`,
  )
  console.log(JSON.stringify({ renderer, desktopPath, mobilePath, video: videoPath }, null, 2))
} finally {
  vite.kill()
}