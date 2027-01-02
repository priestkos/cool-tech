import fs, { mkdirSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import { waitForBonesSceneReady } from './bones-scene-ready.ts'

async function assertSceneRendered(page: import('playwright').Page) {
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    const st = await page.evaluate(() => {
      const doc = document.querySelector('iframe')?.contentDocument
      const win = document.querySelector('iframe')?.contentWindow as
        | (Window & { bones?: { frames?: number } })
        | null
      return {
        splash: Boolean(doc?.getElementById('w')),
        frames: win?.bones?.frames ?? 0,
      }
    })
    if (!st.splash && st.frames >= 12) return
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw new Error('scene not ready for screenshot (splash or low frame count)')
}
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'
import { LAB_SOFTWARE_GPU_QUERY } from '../src/lib/lab-software-gpu.ts'

const PORT = process.env.BONES_LAB_PORT ?? '5322'
const base = `http://127.0.0.1:${PORT}/?${LAB_SOFTWARE_GPU_QUERY}`
const docsDir = path.join(import.meta.dir, '..', 'docs')
const artifacts = '/opt/cursor/artifacts'
mkdirSync(docsDir, { recursive: true })
mkdirSync(artifacts, { recursive: true })

function meanLuminance(file: string): number {
  const script = path.join(import.meta.dir, 'png-mean-luminance.mjs')
  const r = spawnSync(process.execPath, [script, file], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(r.stderr || 'luminance failed')
  return Number.parseFloat(r.stdout.trim())
}

async function waitForOk(url: string) {
  for (let i = 0; i < 90; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

const cwd = `${import.meta.dir}/..`
if (!process.env.BONES_SKIP_BUILD) {
  spawnSync('bun', ['run', 'build'], { cwd, stdio: 'inherit' })
}
const vite = Bun.spawn(
  ['bun', 'run', 'vite', 'preview', '--port', PORT, '--host', '127.0.0.1', '--strictPort'],
  { cwd, stdout: 'ignore', stderr: 'inherit' },
)

let renderer = 'WebGPU (ANGLE GL software path)'
try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    headless: true,
    args: softwareGpuChromiumArgs(),
  })
  const videoScratch = fs.mkdtempSync(path.join(import.meta.dir, '..', '.tmp-video-'))
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: videoScratch, size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  page.setDefaultTimeout(300_000)
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await page.locator('iframe').waitFor({ timeout: 60_000 })
  await page.getByTestId('bones-lab-shell').waitFor({ timeout: 60_000 })

  await page.getByRole('button', { name: 'Town' }).click()
  await waitForBonesSceneReady(page, { expectedSrcPart: 'town_demo' })
  await page.waitForTimeout(12000)
  await page
    .locator('text=/\\d+\\.\\d+ FPS|\\d+ frames/')
    .first()
    .waitFor({ timeout: 360_000 })
    .catch(() => undefined)

  const desktopShot = path.join(artifacts, 'bones-scene-lab-demo.png')
  await assertSceneRendered(page)
  await page.screenshot({ path: desktopShot, animations: 'disabled' })
  const lum = meanLuminance(desktopShot)
  if (lum < 6) throw new Error(`capture too dark: ${lum}`)
  const splashPixels = spawnSync(
    process.execPath,
    [path.join(import.meta.dir, 'png-splash-heuristic.mjs'), desktopShot],
    { encoding: 'utf8' },
  )
  if (splashPixels.status === 0 && Number.parseFloat(splashPixels.stdout) > 0.12) {
    throw new Error(`capture still looks like BONES splash (score ${splashPixels.stdout.trim()})`)
  }

  const draft = page.locator('#recipe')
  await draft.fill('snowy alpine hamlet with a steeple')
  await page.getByRole('button', { name: /Apply recipe/i }).click()
  await waitForBonesSceneReady(page, { expectedSrcPart: 'town_demo' })

  const seedInput = page.locator('input[type="number"]')
  await seedInput.fill('42')
  await page.getByRole('button', { name: 'Reload' }).click()
  await waitForBonesSceneReady(page, { expectedSrcPart: 'town_demo' })

  await page.getByRole('button', { name: 'Terrain' }).click()
  await waitForBonesSceneReady(page, { expectedSrcPart: 'terrain_demo' })
  await page.waitForTimeout(2500)

  const badge = await page
    .getByTestId('bones-renderer-badge')
    .textContent({ timeout: 15_000 })
    .catch(() => null)
  if (badge?.trim()) renderer = badge.trim()

  const rawVideoPath = await page.video()?.path()
  await page.close()
  await context.close()
  await browser.close()

  const dest = path.join(artifacts, 'bones-scene-lab-walkthrough.webm')
  const scratchWebm = fs
    .readdirSync(videoScratch)
    .find((name) => name.endsWith('.webm'))
  const raw =
    rawVideoPath && fs.existsSync(rawVideoPath)
      ? rawVideoPath
      : scratchWebm
        ? path.join(videoScratch, scratchWebm)
        : undefined
  if (!raw || !fs.existsSync(raw)) {
    throw new Error('No walkthrough webm was recorded')
  }
  const rawDest = path.join(docsDir, 'walkthrough-raw.webm')
  fs.copyFileSync(raw, rawDest)
  if (fs.statSync(rawDest).size > 25_000_000) {
    const trim = spawnSync(
      'ffmpeg',
      ['-y', '-sseof', '-50', '-i', rawDest, '-c:v', 'libvpx-vp9', '-b:v', '1.2M', dest],
      { encoding: 'utf8' },
    )
    if (trim.status !== 0) throw new Error(trim.stderr || 'ffmpeg trim failed')
  } else {
    fs.copyFileSync(rawDest, dest)
  }
  const bytes = fs.statSync(dest).size
  if (bytes < 10_000) throw new Error(`walkthrough webm too small: ${bytes}`)
  fs.rmSync(videoScratch, { recursive: true, force: true })

  const meta = {
    renderer,
    luminance: lum,
    desktopShot,
    video: dest,
    capturedAt: new Date().toISOString(),
    chromeArgs: softwareGpuChromiumArgs(),
  }
  await Bun.write(path.join(docsDir, 'capture-meta.json'), JSON.stringify(meta, null, 2))
  console.log(JSON.stringify(meta, null, 2))
} finally {
  vite.kill()
}