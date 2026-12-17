import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.MEADOW_LAB_PORT ?? '5294'
const base = `http://127.0.0.1:${PORT}/`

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

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const externals: string[] = []
  page.on('request', (req) => {
    const u = req.url()
    if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:')) externals.push(u)
  })

  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('meadow-viewport').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(12_000)

  await page.getByTestId('biome-select').selectOption('dry')
  await page.waitForTimeout(6000)
  await page.getByTestId('density-slider').evaluate((el) => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  })
  await page.waitForTimeout(1000)
  await page.getByTestId('lod-select').selectOption('far')
  await page.waitForTimeout(4000)
  await page.getByTestId('roll-ball').click()
  await page.waitForTimeout(3000)
  const webglBefore = await page.getByTestId('backend-toggle').isChecked()
  await page.getByTestId('backend-toggle').click()
  await page.waitForTimeout(8000)
  const webglAfter = await page.getByTestId('backend-toggle').isChecked()
  if (webglBefore === webglAfter) {
    throw new Error('backend toggle did not change state')
  }

  const shot = `/opt/cursor/artifacts/weedsjs-meadow-lab-smoke-${name}.png`
  await page
    .getByTestId('meadow-canvas')
    .screenshot({ path: shot, timeout: 90_000 })
  await browser.close()

  if (externals.length > 0) {
    throw new Error(`Unexpected external requests at ${name}: ${externals.join(', ')}`)
  }

  console.log(JSON.stringify({ viewport: name, shot, externals: externals.length }, null, 2))
}

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

try {
  await waitForOk(base)
  await smokeViewport(1440, 900, 'desktop')
  await smokeViewport(390, 844, 'mobile')
} finally {
  vite.kill()
}