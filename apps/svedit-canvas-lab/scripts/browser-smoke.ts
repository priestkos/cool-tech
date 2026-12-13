import { chromium } from 'playwright'

const PORT = process.env.SVEDIT_LAB_PORT ?? '5193'
const base = process.env.LAB_URL ?? `http://127.0.0.1:${PORT}`

async function waitForOk(url: string, attempts = 40) {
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

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width, height } })
  const externals: string[] = []
  page.on('request', (req) => {
    const u = req.url()
    if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:')) {
      externals.push(u)
    }
  })

  await page.goto(base, { waitUntil: 'networkidle', timeout: 60_000 })
  await page.getByTestId('canvas-panel').waitFor({ timeout: 30_000 })
  await page.getByTestId('json-pane').waitFor()

  await page.getByTestId('preset-showcase').click()
  await page.waitForTimeout(400)
  await page.locator('.lab-paragraph').first().click()
  await page.keyboard.type(' smoke')
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="json-textarea"]') as HTMLTextAreaElement | null
    return Boolean(el?.value.includes('smoke'))
  }, { timeout: 8000 })

  const jsonBefore = await page.getByTestId('json-textarea').inputValue()
  if (!jsonBefore.includes('smoke')) {
    throw new Error(`JSON pane did not reflect canvas edit at ${name}`)
  }

  await page.getByTestId('undo-btn').click()
  await page.waitForTimeout(200)

  await page.getByTestId('preset-intro').click()
  await page.waitForTimeout(300)

  const shot = `/opt/cursor/artifacts/svedit-canvas-lab-${name}.png`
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