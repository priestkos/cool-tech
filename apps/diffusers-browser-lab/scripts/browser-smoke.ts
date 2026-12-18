import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.DIFFUSERS_LAB_PORT ?? '5298'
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

async function collectConsole(page: import('playwright').Page) {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = await collectConsole(page)
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('lab-shell').waitFor({ timeout: 60_000 })
  await page.getByTestId('availability-status').waitFor({ timeout: 90_000 })
  await page.waitForTimeout(2000)

  await page.getByTestId('preset-prompt').first().click()
  await page.getByTestId('seed-input').fill('7')
  await page.getByTestId('recheck-availability').click()
  await page.waitForTimeout(1500)

  await page.getByTestId('gallery-empty').waitFor()
  await page.getByTestId('load-btn').waitFor()
  const status = await page.getByTestId('status-line').innerText()
  if (/Downloading|Step \d+/.test(status)) {
    throw new Error(`Pipeline appears active without user load at ${name}: ${status}`)
  }

  const shot = `/opt/cursor/artifacts/diffusers-browser-lab-smoke-${name}.png`
  await page.screenshot({ path: shot, fullPage: true })
  await browser.close()

  if (errors.length > 0) {
    throw new Error(`Console errors at ${name}: ${errors.join(' | ')}`)
  }
  console.log(JSON.stringify({ viewport: name, shot, status }, null, 2))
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