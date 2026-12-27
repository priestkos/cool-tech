#!/usr/bin/env node
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.LAB_PORT ?? 4391)
const base = `http://127.0.0.1:${port}/`
const artifacts = '/opt/cursor/artifacts'
const shotPath = path.join(artifacts, 'talktofit-exercise-lab-software-gpu.png')
const shotUiPath = path.join(artifacts, 'talktofit-exercise-lab-ui-software-gpu.png')
const videoDir = path.join(artifacts, 'talktofit-exercise-lab-gpu-video')

let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  ;({ chromium } = require('../../recreate-aaa-replay-lab/node_modules/playwright'))
}

const chromeArgs = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
]

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base)).ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

function meanLuminanceFromPng(pngFile) {
  const lumScript = path.join(appDir, '../open-scenes-lab/scripts/png-mean-luminance.mjs')
  const lumRun = spawnSync(process.execPath, [lumScript, pngFile], {
    cwd: path.join(appDir, '../open-scenes-lab'),
    encoding: 'utf8',
  })
  if (lumRun.status !== 0) throw new Error(lumRun.stderr || 'luminance script failed')
  return Number.parseFloat(lumRun.stdout.trim())
}

const preview = spawn('bun', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port)], {
  cwd: appDir,
  stdio: 'ignore',
})
const pageErrors = []
const consoleErrors = []

try {
  await waitForServer()
  mkdirSync(artifacts, { recursive: true })
  mkdirSync(videoDir, { recursive: true })
  const browser = await chromium.launch({ headless: true, args: chromeArgs })
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.waitForSelector('#stage', { timeout: 60_000 })
  await page.waitForTimeout(5000)
  const canvas = page.locator('#stage')
  await canvas.screenshot({ path: shotPath, animations: 'disabled', timeout: 60_000 })
  await page.screenshot({ path: shotUiPath, fullPage: false })
  await page.locator('#play').click()
  await page.waitForTimeout(4000)
  await page.locator('[data-form="wrong"]').click()
  await page.waitForTimeout(2000)
  const meanLuminance = meanLuminanceFromPng(shotPath)
  await context.close()
  await browser.close()
  const report = {
    app: 'talktofit-exercise-lab',
    meanCanvasLuminance: meanLuminance,
    pageErrors,
    consoleErrors,
    screenshot: shotPath,
    screenshotUi: shotUiPath,
    videoDir,
  }
  console.log(JSON.stringify(report, null, 2))
  if (pageErrors.length || consoleErrors.length || meanLuminance <= 6) process.exit(1)
} finally {
  preview.kill('SIGTERM')
}