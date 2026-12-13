import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const PORT = process.env.SVEDIT_LAB_PORT ?? '5194'
const base = process.env.LAB_URL ?? `http://127.0.0.1:${PORT}`
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.join(__dirname, '../docs')
fs.mkdirSync(docsDir, { recursive: true })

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

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

try {
  await waitForOk(base)

  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: docsDir, size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60_000 })
  await page.getByTestId('preset-showcase').click()
  await page.waitForTimeout(600)

  await page.locator('.lab-paragraph').first().click()
  await page.keyboard.type(' Demo edit')
  await page.waitForTimeout(400)

  const jsonArea = page.getByTestId('json-textarea')
  await jsonArea.focus()
  await page.waitForTimeout(300)

  const undo = page.getByTestId('undo-btn')
  await undo.waitFor({ state: 'visible' })
  await page.waitForFunction(() => {
    const btn = document.querySelector('[data-testid="undo-btn"]') as HTMLButtonElement | null
    return btn != null && !btn.disabled
  }, { timeout: 8000 })
  await undo.click()
  await page.waitForTimeout(400)
  await page.getByTestId('preset-intro').click()
  await page.waitForTimeout(500)

  const screenshotPath = path.join(docsDir, 'svedit-canvas-lab-screenshot.png')
  await page.screenshot({ path: screenshotPath, fullPage: true })

  await context.close()
  await browser.close()

  const videoFiles = fs.readdirSync(docsDir).filter((f) => f.endsWith('.webm'))
  const videoSrc = videoFiles.sort().at(-1)
  const videoPath = path.join(docsDir, 'svedit-canvas-lab-demo.webm')
  if (videoSrc) {
    fs.renameSync(path.join(docsDir, videoSrc), videoPath)
  }

  const report = { screenshotPath, videoPath, base }
  fs.writeFileSync(path.join(docsDir, 'capture-report.json'), `${JSON.stringify(report, null, 2)}\n`)
  console.log(JSON.stringify(report, null, 2))
} finally {
  vite.kill()
}