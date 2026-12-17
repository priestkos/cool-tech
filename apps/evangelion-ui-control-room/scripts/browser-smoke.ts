import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.EVA_LAB_PORT ?? '5291'
const base = `http://127.0.0.1:${PORT}/`

async function waitForOk(url: string, attempts = 80) {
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
  await page.getByTestId('control-room').waitFor({ timeout: 60_000 })
  await page.getByTestId('theme-switcher').getByRole('button', { name: 'MODERN' }).click()
  await page.waitForTimeout(800)
  await page.getByTestId('alarm-cycle').click()
  await page.waitForTimeout(600)
  await page.getByTestId('primitive-gallery').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1200)

  const shot = `/opt/cursor/artifacts/evangelion-ui-control-room-smoke-${name}.png`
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