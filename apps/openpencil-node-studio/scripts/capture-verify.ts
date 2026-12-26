import { chromium } from 'playwright'

import { ARTIFACTS_DIR, ensureArtifactsDir } from './artifacts-dir.mjs'

const PORT = process.env.OPENCIL_STUDIO_PORT ?? '5198'
const base = process.env.LAB_URL ?? `http://127.0.0.1:${PORT}`

async function waitForOk(url: string, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

function launch() {
  return chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  })
}

async function assertScreenshotHasContent(png: Buffer) {
  if (png.length < 8_000) throw new Error('Screenshot too small to contain a rendered canvas')
  let bright = 0
  for (let i = 0; i < png.length; i += 400) {
    if (png[i]! > 40 || png[i + 1]! > 40 || png[i + 2]! > 40) bright++
  }
  if (bright < 5) throw new Error('Screenshot appears uniformly dark (CanvasKit may have failed)')
}

async function capture() {
  ensureArtifactsDir()
  const browser = await launch()
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: ARTIFACTS_DIR, size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('studio-root').waitFor({ timeout: 90_000 })
  await page.waitForTimeout(3500)
  await page.evaluate(() => {
    const fit = (window as Window & { __studioFitViewport?: () => void }).__studioFitViewport
    fit?.()
  })
  await page.waitForTimeout(1200)
  const initial = await page.screenshot({ fullPage: true })
  await assertScreenshotHasContent(initial)
  await Bun.write(`${ARTIFACTS_DIR}/openpencil-studio-initial.png`, initial)

  await page.getByRole('button', { name: 'HTML' }).click()
  await page.getByTestId('html-snippet').first().click()
  await page.waitForTimeout(5000)
  const htmlShot = await page.screenshot({ fullPage: true })
  await assertScreenshotHasContent(htmlShot)
  await Bun.write(`${ARTIFACTS_DIR}/openpencil-studio-html-import.png`, htmlShot)

  await page.getByRole('button', { name: 'Tokens' }).click()
  await page.getByRole('button', { name: 'Presets' }).click()
  await page.getByRole('button', { name: 'design-system' }).click()
  await page.waitForTimeout(2500)
  const tokenShot = await page.screenshot({ fullPage: true })
  await Bun.write(`${ARTIFACTS_DIR}/openpencil-studio-design-md.png`, tokenShot)

  await page.getByTestId('canvas-panel').locator('canvas').first().click({ position: { x: 420, y: 320 } })
  await page.mouse.wheel(0, -120)
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Plan' }).click()
  await page.getByTestId('plan-action').first().click()
  await page.waitForTimeout(1500)

  const video = await page.video()
  await page.close()
  await context.close()
  if (video) {
    await video.saveAs(`${ARTIFACTS_DIR}/openpencil-studio-verify.webm`)
  }
  await browser.close()
}

const vite = Bun.spawn(['bun', 'run', 'vite', 'preview', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  env: { ...process.env, NODE_ENV: 'production' },
  stdout: 'ignore',
  stderr: 'inherit',
})

try {
  await waitForOk(base)
  await capture()
  console.log(JSON.stringify({ ok: true, artifacts: ARTIFACTS_DIR }, null, 2))
} finally {
  vite.kill()
}