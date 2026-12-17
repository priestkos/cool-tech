import { mkdir, copyFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'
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
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: '/opt/cursor/artifacts', size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('control-room').waitFor()
  await page.getByTestId('theme-switcher').getByRole('button', { name: 'ORIGINAL' }).click()
  await page.waitForTimeout(500)
  await page.getByTestId('alarm-cycle').click()
  await page.waitForTimeout(400)
  await page.getByTestId('alarm-cycle').click()
  await page.waitForTimeout(800)
  const shot = path.join(docsDir, 'control-room-desktop.png')
  await page.screenshot({ path: shot, fullPage: true })
  await page.waitForTimeout(2500)
  const video = page.video()
  await context.close()
  await browser.close()

  const videoOut = path.join(docsDir, 'control-room-demo.webm')
  if (video) {
    const videoPath = await video.path()
    await copyFile(videoPath, videoOut)
  }
  console.log(JSON.stringify({ screenshot: shot, video: videoOut }, null, 2))
} finally {
  vite.kill()
}