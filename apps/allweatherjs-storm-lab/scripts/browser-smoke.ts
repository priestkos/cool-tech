import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.STORM_LAB_PORT ?? '5296'
const base = `http://127.0.0.1:${PORT}/?webgl=1`
const origin = new URL(base).origin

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

async function assertNoContextLoss(page: import('playwright').Page) {
  const loss = await page.evaluate(() => document.body.dataset.webglContextLossCount ?? '0')
  if (loss !== '0') throw new Error(`WebGL context lost ${loss} time(s)`)
  if (await page.getByTestId('valley-lost').isVisible()) {
    throw new Error('Valley lost badge is visible')
  }
}

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const externals: string[] = []
  let contextLossEvents = 0
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(String(err)))
  page.on('request', (req) => {
    const u = req.url()
    if (u.startsWith('data:') || u.startsWith('blob:')) return
    try {
      if (new URL(u).origin === origin) return
    } catch {
      /* ignore */
    }
    externals.push(u)
  })
  await page.addInitScript(() => {
    document.addEventListener(
      'webglcontextlost',
      () => {
        const n = Number(document.body.dataset.webglContextLossEvents ?? 0) + 1
        document.body.dataset.webglContextLossEvents = String(n)
      },
      true,
    )
  })

  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('backend-label').filter({ hasText: 'WebGL' }).waitFor({ timeout: 120_000 })
  await page.getByTestId('storm-ready').waitFor({ timeout: 120_000 })
  for (let i = 0; i < 45; i++) {
    const w = await page.evaluate(() => document.querySelector('canvas')?.width ?? 0)
    if (w > 280) break
    await page.waitForTimeout(1000)
  }
  await page.waitForTimeout(10_000)

  const box = await page.getByTestId('front-slider').boundingBox()
  if (box) await page.mouse.click(box.x + box.width * 0.4, box.y + box.height / 2)
  await page.waitForTimeout(2000)
  const wind = await page.getByTestId('wind-slider').boundingBox()
  if (wind) await page.mouse.click(wind.x + wind.width * 0.5, wind.y + wind.height / 2)
  await page.waitForTimeout(1500)
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="season-winter"]')?.click()
  })
  await page.waitForTimeout(4000)
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-testid="enable-audio"]')?.click()
    document.querySelector<HTMLElement>('[data-testid="strike-lightning"]')?.click()
  })
  await page.waitForTimeout(3000)

  contextLossEvents = Number(
    await page.evaluate(() => document.body.dataset.webglContextLossEvents ?? '0'),
  )
  await assertNoContextLoss(page)

  const shot = `/opt/cursor/artifacts/allweatherjs-storm-lab-smoke-${name}.png`
  await page.screenshot({ path: shot, fullPage: true, timeout: 90_000, animations: 'disabled' })
  await browser.close()

  if (externals.length > 0) {
    throw new Error(`Unexpected external requests at ${name}: ${externals.join(', ')}`)
  }
  if (consoleErrors.length > 0) {
    throw new Error(`Console errors at ${name}: ${consoleErrors.join('; ')}`)
  }
  if (pageErrors.length > 0) {
    throw new Error(`Page errors at ${name}: ${pageErrors.join('; ')}`)
  }
  if (contextLossEvents > 0) {
    throw new Error(`webglcontextlost fired ${contextLossEvents} times`)
  }

  console.log(JSON.stringify({ viewport: name, shot, contextLossEvents, externals: 0 }, null, 2))
}

const vite = Bun.spawn(
  ['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort', '--bypass-lock'],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: 'ignore',
    stderr: 'inherit',
  },
)

try {
  await waitForOk(base)
  await smokeViewport(1440, 900, 'desktop')
  await smokeViewport(390, 844, 'mobile')
} finally {
  vite.kill()
}