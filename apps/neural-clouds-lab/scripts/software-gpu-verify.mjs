#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const { chromium } = require("../../recreate-aaa-replay-lab/node_modules/playwright")

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const port = Number(process.env.LAB_PORT ?? 4326)
const base = `http://127.0.0.1:${port}`
const artifacts = "/opt/cursor/artifacts"
const shotCanvas = path.join(artifacts, "neural-clouds-lab-software-gpu-canvas.png")
const shotUi = path.join(artifacts, "neural-clouds-lab-software-gpu-ui.png")
const videoPath = path.join(artifacts, "neural-clouds-lab-software-gpu-demo.webm")

const chromeArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
  ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []),
]

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(base)).ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error("preview timeout")
}

function meanLuminanceFromPng(pngFile) {
  const lumScript = path.join(appDir, "../open-scenes-lab/scripts/png-mean-luminance.mjs")
  const lumRun = spawnSync(process.execPath, [lumScript, pngFile], {
    cwd: path.join(appDir, "../open-scenes-lab"),
    encoding: "utf8",
  })
  if (lumRun.status !== 0) throw new Error(lumRun.stderr || "luminance script failed")
  return Number.parseFloat(lumRun.stdout.trim())
}

const preview = spawn("bun", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], {
  cwd: appDir,
  stdio: "ignore",
})
const pageErrors = []
const consoleErrors = []

try {
  await waitForServer()
  mkdirSync(artifacts, { recursive: true })
  const browser = await chromium.launch({ headless: true, args: chromeArgs })
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: artifacts, size: { width: 1280, height: 720 } },
  })
  const page = await context.newPage()
  page.on("pageerror", (e) => pageErrors.push(String(e)))
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()))

  await page.goto(base, { waitUntil: "networkidle", timeout: 180_000 })
  await page.waitForFunction(() => window.__neuralCloudsLab?.ready === true, null, {
    timeout: 180_000,
  })
  await page.waitForTimeout(8000)

  const canvas = page.getByTestId("cloud-canvas")
  await canvas.screenshot({ path: shotCanvas, animations: "disabled", timeout: 60_000 })

  for (const pct of [25, 75, 50]) {
    await page.getByTestId("split-slider").evaluate((root, v) => {
      const input = root.querySelector('input[type="range"]')
      if (!input) return
      input.value = String(v)
      input.dispatchEvent(new Event("input", { bubbles: true }))
      input.dispatchEvent(new Event("change", { bubbles: true }))
    }, pct)
    await page.waitForTimeout(800)
  }

  await page.getByTestId("sun-preset-dawn").click()
  await page.waitForTimeout(2500)
  await page.getByTestId("sun-preset-scatter").click()
  await page.waitForTimeout(2500)
  await page.getByTestId("sun-preset-sunset").click()
  await page.waitForTimeout(2500)
  await page.getByTestId("play-toggle").click()
  await page.waitForTimeout(4000)

  await page.screenshot({ path: shotUi, fullPage: true })

  const pageVideo = page.video()
  await context.close()
  await browser.close()
  if (pageVideo) {
    const recorded = await pageVideo.path()
    const { renameSync, copyFileSync, existsSync } = await import("node:fs")
    if (recorded && existsSync(recorded)) {
      try {
        renameSync(recorded, videoPath)
      } catch {
        copyFileSync(recorded, videoPath)
      }
    }
  }

  const meanLuminance = meanLuminanceFromPng(shotCanvas)
  const stats = {
    app: "neural-clouds-lab",
    meanCanvasLuminance: meanLuminance,
    pageErrors,
    consoleErrors,
    screenshot: shotCanvas,
    screenshotUi: shotUi,
    video: videoPath,
  }
  console.log(JSON.stringify(stats, null, 2))
  if (pageErrors.length || consoleErrors.length || meanLuminance <= 6) process.exit(1)
} finally {
  preview.kill("SIGTERM")
}