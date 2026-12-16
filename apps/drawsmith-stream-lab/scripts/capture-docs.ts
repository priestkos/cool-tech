import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.DRAWsmith_LAB_PORT ?? '5298'
const base = `http://127.0.0.1:${PORT}`
const docsDir = path.join(import.meta.dir, '../docs')
const artifactsDir = '/opt/cursor/artifacts'

async function waitForOk(url: string) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* */
    }
    await Bun.sleep(250)
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function waitForDiagram(page: import('playwright').Page) {
  await page.waitForFunction(
    () => {
      const svg = document.querySelector('[data-testid="diagram-host"] svg')
      if (!svg) return false
      return svg.querySelectorAll('path, rect, line, circle, ellipse, polyline, polygon').length > 2
    },
    undefined,
    { timeout: 45_000 },
  )
}

async function trimVideoLeadIn(src: string, dest: string, skipSec = 2) {
  const proc = Bun.spawn(
    ['ffmpeg', '-y', '-ss', String(skipSec), '-i', src, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', dest],
    { stdout: 'ignore', stderr: 'inherit' },
  )
  const code = await proc.exited
  if (code !== 0) throw new Error(`ffmpeg trim failed (${code})`)
}

fs.mkdirSync(docsDir, { recursive: true })
fs.mkdirSync(artifactsDir, { recursive: true })

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const desktopPath = path.join(docsDir, 'drawsmith-stream-lab-desktop.png')
  const mobilePath = path.join(docsDir, 'drawsmith-stream-lab-mobile.png')

  const shotPage = await browser.newPage()
  await shotPage.goto(base, { waitUntil: 'networkidle' })
  await shotPage.getByTestId('stream-play').click()
  await shotPage.waitForTimeout(5000)
  await waitForDiagram(shotPage)
  await shotPage.setViewportSize({ width: 1440, height: 900 })
  await shotPage.waitForTimeout(400)
  await shotPage.screenshot({ path: desktopPath, fullPage: false })
  await shotPage.setViewportSize({ width: 390, height: 844 })
  await shotPage.waitForTimeout(400)
  await shotPage.screenshot({ path: mobilePath, fullPage: true })
  fs.copyFileSync(desktopPath, path.join(artifactsDir, 'drawsmith-stream-lab-desktop.png'))
  fs.copyFileSync(mobilePath, path.join(artifactsDir, 'drawsmith-stream-lab-mobile.png'))
  await shotPage.close()

  const videoPath = path.join(docsDir, 'drawsmith-stream-lab-demo.webm')
  const recordPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
  })
  await recordPage.goto(base, { waitUntil: 'networkidle' })
  await recordPage.getByTestId('stream-restart').click()
  await recordPage.getByTestId('stream-play').click()
  await recordPage.waitForTimeout(7000)
  await waitForDiagram(recordPage)
  await recordPage.getByTestId('fixture-select').click()
  await recordPage.getByRole('option', { name: 'Mermaid sequence' }).click()
  await recordPage.getByTestId('stream-restart').click()
  await recordPage.getByTestId('stream-play').click()
  await recordPage.waitForTimeout(6000)
  await recordPage.getByTestId('mode-editor').click()
  await recordPage.waitForTimeout(1200)

  const rawVid = await recordPage.video()?.path()
  await recordPage.close()
  await browser.close()

  if (rawVid && fs.existsSync(rawVid)) {
    const trimmed = path.join(docsDir, 'drawsmith-stream-lab-demo-trimmed.webm')
    await trimVideoLeadIn(rawVid, trimmed, 2)
    fs.copyFileSync(trimmed, videoPath)
    if (rawVid.includes('page@')) fs.unlinkSync(rawVid)
    fs.unlinkSync(trimmed)
    fs.copyFileSync(videoPath, path.join(artifactsDir, 'drawsmith-stream-lab-demo.webm'))
  }

  for (const f of fs.readdirSync(docsDir)) {
    if (f.startsWith('page@') && f.endsWith('.webm')) fs.unlinkSync(path.join(docsDir, f))
  }

  fs.writeFileSync(
    path.join(docsDir, 'capture-meta.json'),
    `${JSON.stringify(
      {
        capturedAtUtc: new Date().toISOString(),
        screenshots: ['drawsmith-stream-lab-desktop.png', 'drawsmith-stream-lab-mobile.png'],
        video: 'drawsmith-stream-lab-demo.webm',
      },
      null,
      2,
    )}\n`,
  )
  console.log(JSON.stringify({ desktopPath, mobilePath, video: videoPath }, null, 2))
} finally {
  vite.kill()
}