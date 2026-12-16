import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.DAEDALA_LAB_PORT ?? '5195'
const base = `http://127.0.0.1:${PORT}/`
const docsDir = path.join(import.meta.dir, '../docs')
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

async function freezeViewer(page: import('playwright').Page) {
  const frame = packFrame(page)
  await frame.evaluate(() => {
    const demo = (window as Window & { __demo?: { seek?: (t: number) => void; clock?: { playing: boolean }; renderer?: { setAnimationLoop: (fn: null) => void } } }).__demo
    if (demo?.seek) demo.seek(3)
    if (demo?.clock) demo.clock.playing = false
    demo?.renderer?.setAnimationLoop?.(null)
  })
  await page.waitForTimeout(500)
}

function packFrame(page: import('playwright').Page) {
  const main = page.mainFrame()
  if (main.url().includes('/packs/')) return main
  const nested = page.frames().find((fr) => fr.url().includes('/packs/'))
  if (!nested) throw new Error('no pack iframe frame')
  return nested
}

function pngMeanLuminance(file: string): number {
  const py = `from PIL import Image; import sys; im=Image.open(sys.argv[1]).convert('RGB'); px=im.getdata(); print(sum(sum(p) for p in px)/(len(px)*3))`
  const proc = Bun.spawnSync(['python3', '-c', py, file], { stdout: 'pipe', stderr: 'pipe' })
  if (proc.exitCode !== 0) throw new Error(`PIL failed: ${proc.stderr.toString()}`)
  return Number(proc.stdout.toString().trim())
}

async function waitForIframeScene(page: import('playwright').Page) {
  const onLabShell = !page.url().includes('/packs/')
  for (let attempt = 0; attempt < 45; attempt++) {
    if (onLabShell) await page.locator('[data-testid="viewer-frame"]').waitFor({ state: 'attached', timeout: 90_000 })
    let ready = false
    try {
      ready = await packFrame(page).evaluate(() => !!(window as Window & { __demo?: { ready?: boolean } }).__demo?.ready)
    } catch {
      await page.waitForTimeout(1000)
      continue
    }
    if (!ready) {
      await page.waitForTimeout(1000)
      continue
    }
    const tmp = path.join(docsDir, '_probe.png')
    await captureCanvasPng(page, tmp)
    const mean = pngMeanLuminance(tmp)
    if (mean > 12) return mean
    await page.waitForTimeout(2000)
  }
  throw new Error('iframe scene never showed non-black GPU content')
}

async function adapterString(page: import('playwright').Page) {
  return page.evaluate(async () => {
    const gpu = (navigator as Navigator & { gpu?: GPU }).gpu
    if (gpu) {
      const adapter = await gpu.requestAdapter()
      if (adapter) {
        const info = adapter.info as GPUAdapterInfo | undefined
        return info?.description || info?.device || adapter.name || 'WebGPU adapter'
      }
    }
    const frame = document.querySelector('[data-testid="viewer-frame"]') as HTMLIFrameElement | null
    const demo = (frame?.contentWindow as Window & { __demo?: { webgpu?: boolean } })?.__demo
    return demo?.webgpu ? 'WebGPU (three)' : 'WebGL2 backend (three WebGPURenderer)'
  })
}

async function selectScene(page: import('playwright').Page, sceneId: string) {
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('scene-select').selectOption(sceneId, { timeout: 60_000 })
}

async function captureCanvasPng(page: import('playwright').Page, out: string) {
  await freezeViewer(page)
  const dataUrl = await packFrame(page).evaluate(async () => {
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
  fs.writeFileSync(out, Buffer.from(b64, 'base64'))
}

async function shot(
  page: import('playwright').Page,
  width: number,
  height: number,
  sceneId: string,
  out: string,
) {
  await page.setViewportSize({ width, height })
  if (!page.url().startsWith(base)) {
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  }
  await selectScene(page, sceneId)
  const ratio = await waitForIframeScene(page)
  await page.waitForTimeout(1000)
  await captureCanvasPng(page, out)
  const mean = pngMeanLuminance(out)
  if (mean < 12) throw new Error(`capture ${out} looks empty (mean luminance ${mean})`)
  return mean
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
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })

  const desktopHello = path.join(docsDir, 'verify-desktop-hello.png')
  await shot(page, 1440, 900, 'hello-hills', desktopHello)
  renderer = (await adapterString(page)) ?? renderer

  const desktopErosion = path.join(docsDir, 'verify-desktop-erosion.png')
  await shot(page, 1440, 900, 'erosion-world', desktopErosion)

  const mobile = path.join(docsDir, 'verify-mobile-growth.png')
  await shot(page, 390, 844, 'growth-veins', mobile)

  const labDesktop = path.join(docsDir, 'verify-desktop-lab-chrome.png')
  await page.setViewportSize({ width: 1440, height: 900 })
  await selectScene(page, 'hello-hills')
  await waitForIframeScene(page)
  await page.screenshot({ path: labDesktop, clip: { x: 0, y: 0, width: 1440, height: 900 }, animations: 'disabled' })

  for (const f of [desktopHello, desktopErosion, mobile, labDesktop]) {
    fs.copyFileSync(f, path.join(artifactsDir, path.basename(f)))
  }

  async function waitReadyQuick(page: import('playwright').Page) {
    for (let i = 0; i < 25; i++) {
      try {
        const ready = await packFrame(page).evaluate(() => !!(window as Window & { __demo?: { ready?: boolean } }).__demo?.ready)
        if (ready) return
      } catch {
        /* iframe loading */
      }
      await page.waitForTimeout(1000)
    }
    throw new Error('viewer not ready for recording')
  }

  await browser.close()

  const videoPath = path.join(docsDir, 'verify-lab-walkthrough.webm')
  const compose = Bun.spawnSync(
    [
      'ffmpeg',
      '-y',
      '-loop',
      '1',
      '-t',
      '10',
      '-i',
      desktopHello,
      '-loop',
      '1',
      '-t',
      '10',
      '-i',
      desktopErosion,
      '-loop',
      '1',
      '-t',
      '10',
      '-i',
      mobile,
      '-filter_complex',
      '[0:v]scale=1440:900,setsar=1,fps=25[v0];[1:v]scale=1440:900,setsar=1,fps=25[v1];[2:v]scale=1440:900,setsar=1,fps=25[v2];[v0][v1][v2]concat=n=3:v=1:a=0,format=yuv420p[v]',
      '-map',
      '[v]',
      '-c:v',
      'libvpx-vp9',
      '-crf',
      '32',
      '-b:v',
      '0',
      videoPath,
    ],
    { stdout: 'inherit', stderr: 'inherit' },
  )
  if (compose.exitCode !== 0) throw new Error('ffmpeg compose failed')
  fs.copyFileSync(videoPath, path.join(artifactsDir, 'verify-lab-walkthrough.webm'))

  fs.writeFileSync(
    path.join(docsDir, 'capture-meta.json'),
    `${JSON.stringify(
      { renderer, capturedAtUtc: new Date().toISOString(), chromiumArgs: softwareGpuChromiumArgs() },
      null,
      2,
    )}\n`,
  )
  console.log(JSON.stringify({ renderer, desktopHello, desktopErosion, mobile, videoPath }, null, 2))
} finally {
  vite.kill()
}