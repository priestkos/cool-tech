import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.DAEDALA_LAB_PORT ?? '5196'
const base = `http://127.0.0.1:${PORT}/`
const artifactsDir = '/opt/cursor/artifacts'

async function waitForOk(url: string) {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function packFrame(page: import('playwright').Page, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    await page.locator('[data-testid="viewer-frame"]').waitFor({ state: 'attached', timeout: 5000 }).catch(() => {})
    const nested = page.frames().find((fr) => fr.url().includes('/packs/'))
    if (nested) return nested
    await page.waitForTimeout(250)
  }
  throw new Error('no pack iframe')
}

function pngMeanLuminance(file: string): number {
  const py = `from PIL import Image; import sys; im=Image.open(sys.argv[1]).convert('RGB'); px=im.getdata(); print(sum(sum(p) for p in px)/(len(px)*3))`
  const proc = Bun.spawnSync(['python3', '-c', py, file], { stdout: 'pipe', stderr: 'pipe' })
  if (proc.exitCode !== 0) throw new Error(`PIL failed: ${proc.stderr.toString()}`)
  return Number(proc.stdout.toString().trim())
}

async function waitForNonBlackCanvas(page: import('playwright').Page, sceneId: string) {
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('scene-select').selectOption(sceneId, { timeout: 60_000 })
  await page.waitForTimeout(1500)
  for (let attempt = 0; attempt < 45; attempt++) {
    const frame = await packFrame(page)
    const ready = await frame
      .evaluate(() => !!(window as Window & { __demo?: { ready?: boolean } }).__demo?.ready)
      .catch(() => false)
    if (!ready) {
      await page.waitForTimeout(1000)
      continue
    }
    const tmp = path.join(artifactsDir, '_probe.png')
    const dataUrl = await frame.evaluate(async () => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement | null
      if (!canvas) throw new Error('no canvas')
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
      if (!blob) throw new Error('toBlob failed')
      const buf = await blob.arrayBuffer()
      const bytes = new Uint8Array(buf)
      let bin = ''
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!)
      return `data:image/png;base64,${btoa(bin)}`
    })
    const b64 = dataUrl.replace(/^data:image\/png;base64,/, '')
    fs.writeFileSync(tmp, Buffer.from(b64, 'base64'))
    const mean = pngMeanLuminance(tmp)
    if (mean > 12) return mean
    await page.waitForTimeout(2000)
  }
  throw new Error(`scene ${sceneId} never rendered non-black GPU content`)
}

async function captureCanvas(page: import('playwright').Page, out: string) {
  const frame = await packFrame(page)
  const dataUrl = await frame.evaluate(async () => {
    const canvas = document.querySelector('canvas') as HTMLCanvasElement | null
    if (!canvas) throw new Error('no canvas')
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
    if (!blob) throw new Error('toBlob failed')
    const buf = await blob.arrayBuffer()
    const bytes = new Uint8Array(buf)
    let bin = ''
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!)
    return `data:image/png;base64,${btoa(bin)}`
  })
  fs.writeFileSync(out, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'))
  const mean = pngMeanLuminance(out)
  if (mean < 12) throw new Error(`${out} looks black (mean ${mean})`)
  return mean
}

fs.mkdirSync(artifactsDir, { recursive: true })

const preview = Bun.spawn(
  ['bun', 'run', 'vite', 'preview', '--port', PORT, '--host', '127.0.0.1', '--strictPort'],
  { cwd: `${import.meta.dir}/..`, stdout: 'ignore', stderr: 'inherit' },
)

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  const desktopPath = path.join(artifactsDir, 'desktop.png')
  const mobilePath = path.join(artifactsDir, 'mobile.png')
  const videoDir = path.join(artifactsDir, '_pw-video')
  fs.rmSync(videoDir, { recursive: true, force: true })
  fs.mkdirSync(videoDir, { recursive: true })

  const recordPage = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } },
  })
  await recordPage.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitForNonBlackCanvas(recordPage, 'hello-hills')
  await recordPage.waitForTimeout(2000)
  await recordPage.getByTestId('scene-select').selectOption('growth-veins')
  await waitForNonBlackCanvas(recordPage, 'growth-veins')
  await recordPage.waitForTimeout(3000)
  await recordPage.getByTestId('sim-pause').click()
  await recordPage.waitForTimeout(500)
  await recordPage.getByTestId('sim-play').click()
  await recordPage.waitForTimeout(2000)
  const video = recordPage.video()
  await recordPage.close()
  const webmSrc = video ? await video.path() : null
  await browser.close()

  const browser2 = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser2.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitForNonBlackCanvas(page, 'hello-hills')
  await captureCanvas(page, desktopPath)
  await page.setViewportSize({ width: 390, height: 844 })
  await waitForNonBlackCanvas(page, 'growth-veins')
  await captureCanvas(page, mobilePath)
  await browser2.close()

  const walkthroughPath = path.join(artifactsDir, 'walkthrough.webm')
  if (webmSrc && fs.existsSync(webmSrc)) {
    fs.copyFileSync(webmSrc, walkthroughPath)
  } else {
    throw new Error('no walkthrough video captured')
  }

  console.log(
    JSON.stringify(
      {
        desktop: desktopPath,
        mobile: mobilePath,
        walkthrough: walkthroughPath,
        desktopMean: pngMeanLuminance(desktopPath),
        mobileMean: pngMeanLuminance(mobilePath),
      },
      null,
      2,
    ),
  )
} finally {
  preview.kill()
}