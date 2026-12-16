import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.DRAWsmith_LAB_PORT ?? '5297'
const base = `http://127.0.0.1:${PORT}`

async function waitForOk(url: string, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(250)
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function waitForSvg(page: import('playwright').Page) {
  await page.waitForFunction(
    () => {
      const svg = document.querySelector('[data-testid="diagram-host"] svg')
      if (!svg) return false
      const rects = svg.querySelectorAll('rect, path, line, polyline, polygon, circle, ellipse')
      return rects.length > 2
    },
    undefined,
    { timeout: 45_000 },
  )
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

  await page.goto(base, { waitUntil: 'networkidle', timeout: 90_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 30_000 })

  await page.getByTestId('stream-play').click()
  await page.waitForTimeout(3500)
  await waitForSvg(page)

  await page.getByTestId('fixture-select').click()
  await page.getByRole('option', { name: 'Mermaid sequence' }).click()
  await page.getByTestId('stream-restart').click()
  await page.getByTestId('stream-play').click()
  await page.waitForTimeout(3000)

  await page.getByTestId('mode-editor').click()
  await page.getByTestId('editor-source').fill('flowchart TD\n  smoke[Smoke] --> pass[Pass]')
  await page.waitForTimeout(1200)
  await waitForSvg(page)

  await page.getByTestId('colors-select').click()
  await page.getByRole('option', { name: 'Dark' }).click()
  await page.waitForTimeout(500)

  await page.getByTestId('export-svg').click()
  await page.waitForTimeout(400)

  const shot = `/opt/cursor/artifacts/drawsmith-stream-lab-smoke-${name}.png`
  await page.screenshot({ path: shot, fullPage: true })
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