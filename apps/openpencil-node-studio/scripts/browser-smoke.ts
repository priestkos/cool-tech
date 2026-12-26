import { chromium } from 'playwright'

import { ARTIFACTS_DIR, ensureArtifactsDir } from './artifacts-dir.mjs'

const PORT = process.env.OPENCIL_STUDIO_PORT ?? '5197'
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

async function launch() {
  return chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  })
}

async function smoke() {
  const browser = await launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('studio-root').waitFor({ timeout: 60_000 })
  await page.getByTestId('canvas-panel').waitFor()
  await page.waitForTimeout(3000)

  const canvas = page.locator('canvas').first()
  ensureArtifactsDir()
  const shot = await canvas.screenshot({ path: `${ARTIFACTS_DIR}/openpencil-smoke-canvas.png` })
  if (!shot || shot.length < 1000) throw new Error('Canvas screenshot too small')

  await page.getByRole('button', { name: 'HTML' }).click()
  await page.getByTestId('html-snippet').first().click()
  await page.waitForTimeout(4000)

  await browser.close()
  console.log(JSON.stringify({ ok: true, base }, null, 2))
}

const vite = Bun.spawn(['bun', 'run', 'vite', 'preview', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

try {
  await waitForOk(base)
  await smoke()
} finally {
  vite.kill()
}