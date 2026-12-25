#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('../../citygen-town-lab/node_modules/playwright')

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.LAB_PORT ?? 4183)
const base = `http://127.0.0.1:${port}`
const shotPath = '/opt/cursor/artifacts/asog-player-lab-software-gpu-canvas.png'

const chromeArgs = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--disable-gpu-sandbox',
  ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
]

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base)).ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`timeout waiting for ${base}`)
}

const preview = spawn('bun', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port)], {
  cwd: appDir,
  stdio: 'ignore',
})

const pageErrors = []
const consoleErrors = []

try {
  await waitForServer()
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  const browser = await chromium.launch({ headless: true, args: chromeArgs })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text())
  })

  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByLabel('Animated SOG splat viewport').waitFor({ state: 'visible', timeout: 60_000 })
  await page.waitForFunction(() => !document.body.textContent?.includes('Loading…'), { timeout: 120_000 })
  await page.waitForTimeout(3000)

  await page
    .getByLabel('Animated SOG splat viewport')
    .screenshot({ path: shotPath, animations: 'disabled', timeout: 60_000 })
  const lumScript = path.join(appDir, '../open-scenes-lab/scripts/png-mean-luminance.mjs')
  const lumDir = path.join(appDir, '../open-scenes-lab')
  const lumRun = spawnSync(process.execPath, [lumScript, shotPath], { cwd: lumDir, encoding: 'utf8' })
  if (lumRun.status !== 0) throw new Error(lumRun.stderr || 'luminance script failed')
  const meanLuminance = Number.parseFloat(lumRun.stdout.trim())

  await browser.close()

  const report = {
    app: 'asog-player-lab',
    screenshot: shotPath,
    meanCanvasLuminance: meanLuminance,
    nonBlack: meanLuminance > 6,
    pageErrors,
    consoleErrors,
    chromeArgs,
  }
  console.log(JSON.stringify(report, null, 2))
  if (pageErrors.length || consoleErrors.length) process.exit(1)
  if (meanLuminance <= 6) process.exit(1)
} finally {
  preview.kill('SIGTERM')
}