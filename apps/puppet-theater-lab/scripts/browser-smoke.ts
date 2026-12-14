import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.PUPPET_LAB_PORT ?? '5294'
const base = `http://127.0.0.1:${PORT}`

async function waitForOk(url: string, attempts = 50) {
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

async function waitForOpenStage(page: import('playwright').Page) {
  await page.waitForFunction(
    () => {
      const mount = document.querySelector('[data-testid="stage-mount"]') as HTMLElement | null
      return mount?.dataset.stageFrame === 'open' && mount.dataset.stageReady === 'true'
    },
    undefined,
    { timeout: 30_000 },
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
  await waitForOpenStage(page)

  await page.getByTestId('theatre-select').selectOption('woodland')
  await page.waitForTimeout(800)
  await page.getByTestId('place-select').selectOption('forest')
  await page.getByTestId('night-toggle').click()
  await page.waitForTimeout(800)
  await page.getByTestId('puppet-select').selectOption('pim')
  await page.waitForTimeout(800)
  await page.getByTestId('gesture-grid').getByRole('button', { name: 'wave' }).click()
  await page.waitForTimeout(600)

  await page.getByTestId('mode-scene').click()
  await page.waitForTimeout(1000)
  await page.getByTestId('scene-play').click()
  await page.waitForTimeout(2000)

  const shot = `/opt/cursor/artifacts/puppet-theater-lab-smoke-${name}.png`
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