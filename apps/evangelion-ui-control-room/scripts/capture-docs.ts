import { mkdir, copyFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium, type Page } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.EVA_LAB_PORT ?? '5292'
const base = `http://127.0.0.1:${PORT}/`
const docsDir = path.join(import.meta.dir, '../docs')

async function waitForOk(url: string) {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout ${url}`)
}

async function waitForTopo(page: Page) {
  await page.getByTestId('topo-map').waitFor({ timeout: 60_000 })
  await page.locator('[data-testid="topo-map"] .eu-tm-canvas').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(2500)
}

async function assertTopoNotBlank(page: Page) {
  const blank = await page.locator('[data-testid="topo-map"] .eu-tm-canvas').evaluate((canvas) => {
    const c = canvas as HTMLCanvasElement
    if (c.width < 16 || c.height < 16) return true
    try {
      const url = c.toDataURL('image/png')
      // A flat empty WebGL buffer compresses to a very short data URL.
      return url.length < 4800
    } catch {
      return true
    }
  })
  if (blank) throw new Error('topo map canvas appears blank (software GPU check failed)')
}

const vite = Bun.spawn(['bun', 'run', 'vite', '--port', PORT, '--host', '127.0.0.1', '--strictPort'], {
  cwd: `${import.meta.dir}/..`,
  stdout: 'ignore',
  stderr: 'inherit',
})

try {
  await waitForOk(base)
  await mkdir(docsDir, { recursive: true })

  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })

  // Desktop dashboard screenshot (viewport, not full-page scroll)
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
    await page.getByTestId('control-room').waitFor()
    await waitForTopo(page)
    await assertTopoNotBlank(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    const shot = path.join(docsDir, 'control-room-desktop.png')
    await page.screenshot({ path: shot, fullPage: false })
    await page.close()
  }

  // Mobile layout screenshot
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
    await page.getByTestId('control-room').waitFor()
    await waitForTopo(page)
    await page.getByTestId('topo-map').scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
    const shot = path.join(docsDir, 'control-room-mobile.png')
    await page.screenshot({ path: shot, fullPage: false })
    await page.close()
  }

  // Walkthrough video: no full EvaEmergency takeover (avoids partial gray overlay band)
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: '/opt/cursor/artifacts', size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('control-room').waitFor()
  await waitForTopo(page)
  await page.getByTestId('theme-switcher').getByRole('button', { name: 'MODERN' }).click()
  await page.waitForTimeout(900)
  await page.getByTestId('theme-switcher').getByRole('button', { name: 'MONO' }).click()
  await page.waitForTimeout(900)
  await page.getByTestId('theme-switcher').getByRole('button', { name: 'ORIGINAL' }).click()
  await page.waitForTimeout(700)
  await page.getByTestId('alarm-cycle').click()
  await page.waitForTimeout(1200)
  await page.getByTestId('flash-toggle').click()
  await page.waitForTimeout(1200)
  await page.getByTestId('flash-toggle').click()
  await page.waitForTimeout(800)

  const video = page.video()
  await context.close()
  await browser.close()

  const videoOut = path.join(docsDir, 'control-room-demo.webm')
  if (video) {
    await copyFile(await video.path(), videoOut)
  }

  console.log(
    JSON.stringify(
      {
        desktop: path.join(docsDir, 'control-room-desktop.png'),
        mobile: path.join(docsDir, 'control-room-mobile.png'),
        video: videoOut,
      },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}