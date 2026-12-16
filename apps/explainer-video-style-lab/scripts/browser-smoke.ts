import { chromium } from 'playwright'
import { pickFreePort } from './pick-port.ts'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.EXPLAINER_LAB_PORT ?? String(await pickFreePort())
const base = `http://127.0.0.1:${PORT}/`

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

async function waitStageReady(page: import('playwright').Page) {
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stage-mount"]')?.getAttribute('data-stage-ready') === 'true',
    undefined,
    { timeout: 60_000 },
  )
}

async function assertCanvasVisible(page: import('playwright').Page) {
  await page.waitForFunction(
    () => {
      const iframe = document.querySelector('[data-testid="demo-iframe"]') as HTMLIFrameElement | null
      const doc = iframe?.contentDocument
      const canvas = doc?.getElementById('explainer-canvas') as HTMLCanvasElement | null
      if (!canvas || canvas.width < 100) return false
      const ctx = canvas.getContext('2d')
      if (!ctx) return false
      const w = canvas.width
      const h = canvas.height
      const img = ctx.getImageData(Math.floor(w * 0.4), Math.floor(h * 0.4), 24, 24)
      let sum = 0
      let vivid = 0
      for (let i = 0; i < img.data.length; i += 4) {
        const r = img.data[i]!
        const g = img.data[i + 1]!
        const b = img.data[i + 2]!
        sum += r + g + b
        if (Math.max(r, g, b) - Math.min(r, g, b) > 15) vivid++
      }
      return sum > 800 && vivid > 40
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

  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor()
  await waitStageReady(page)
  await assertCanvasVisible(page)

  await page.getByTestId('style-pick-kurzgesagt-cosmos').click()
  await waitStageReady(page)
  await assertCanvasVisible(page)

  await page.getByTestId('style-pick-github-3d-skyline').click()
  await waitStageReady(page)
  await assertCanvasVisible(page)

  await page.getByTestId('transport-play').click()
  await page.waitForTimeout(1500)
  await page.getByTestId('transport-restart').click()
  await page.getByTestId('timeline-scrub').evaluate((el: HTMLInputElement) => {
    el.value = '4'
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.waitForTimeout(400)

  await page.getByTestId('export-webm').click()
  await page.waitForTimeout(8000)
  const dl = page.getByTestId('export-download')
  if (await dl.count()) await dl.waitFor({ timeout: 20_000 })

  const shot = `/opt/cursor/artifacts/explainer-video-style-lab-smoke-${name}.png`
  await page.screenshot({ path: shot, fullPage: width < 500 })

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
  await Bun.sleep(800)
  if (vite.exitCode !== null) throw new Error('vite failed to start')
  await waitForOk(base)
  await smokeViewport(1440, 900, 'desktop')
  await smokeViewport(390, 844, 'mobile')
} finally {
  vite.kill()
}