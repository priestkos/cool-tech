import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.GELATIN_LAB_PORT ?? '5310'
const base = `http://127.0.0.1:${PORT}/`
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

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const externals: string[] = []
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

  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('gelatin-ready').waitFor({ timeout: 60_000 })
  for (let i = 0; i < 60; i++) {
    const w = await page.evaluate(() => document.querySelector('canvas')?.width ?? 0)
    if (w > 120) break
    await page.waitForTimeout(1000)
  }
  await page.waitForTimeout(8000)

  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth)
  const clientW = await page.evaluate(() => document.documentElement.clientWidth)
  if (scrollW > clientW + 2) {
    throw new Error(`Horizontal overflow at ${name}: scrollWidth=${scrollW} clientWidth=${clientW}`)
  }

  const shot = `/opt/cursor/artifacts/gelatin-engine-lab-smoke-${name}.png`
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

  console.log(JSON.stringify({ viewport: name, shot, externals: 0 }, null, 2))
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