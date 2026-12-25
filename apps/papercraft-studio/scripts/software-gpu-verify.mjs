#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('../../recreate-aaa-replay-lab/node_modules/playwright')

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.LAB_PORT ?? 4283)
const base = `http://127.0.0.1:${port}`
const shotPath = '/opt/cursor/artifacts/papercraft-studio-software-gpu-canvas.png'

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
  mkdirSync('/opt/cursor/artifacts', { recursive: true })
  const browser = await chromium.launch({ headless: true, args: chromeArgs })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  const frame = page.frameLocator('iframe[title="Papercraft countryside template"]')
  const canvas = frame.locator('canvas')
  await canvas.waitFor({ state: 'visible', timeout: 120_000 })
  await page.waitForTimeout(6000)
  await canvas.screenshot({ path: shotPath, animations: 'disabled', timeout: 60_000 })
  const meanLuminance = meanLuminanceFromPng(shotPath)
  await browser.close()
  console.log(
    JSON.stringify(
      { app: 'papercraft-studio', meanCanvasLuminance: meanLuminance, pageErrors, consoleErrors, screenshot: shotPath },
      null,
      2,
    ),
  )
  if (pageErrors.length || consoleErrors.length || meanLuminance <= 6) process.exit(1)
} finally {
  preview.kill('SIGTERM')
}