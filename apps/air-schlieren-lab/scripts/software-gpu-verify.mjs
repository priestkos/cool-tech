#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync, renameSync, existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const { chromium } = require("../../recreate-aaa-replay-lab/node_modules/playwright")

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const port = Number(process.env.LAB_PORT ?? 4332)
const base = `http://127.0.0.1:${port}`
const artifacts = "/opt/cursor/artifacts"
const shotCanvas = path.join(artifacts, "air-schlieren-lab-software-gpu-canvas.png")
const shotUi = path.join(artifacts, "air-schlieren-lab-software-gpu-ui.png")
const videoPath = path.join(artifacts, "air-schlieren-lab-software-gpu-demo.webm")

const chromeArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--enable-unsafe-webgpu",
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
  await page.waitForFunction(() => window.__airSchlierenLab?.ready === true, null, {
    timeout: 180_000,
  })
  await page.waitForTimeout(6000)

  const canvas = page.getByTestId("air-field")
  await canvas.waitFor({ state: "visible", timeout: 60_000 })
  await canvas.screenshot({ path: shotCanvas, animations: "disabled", timeout: 60_000 })

  await page.getByTestId("gain-slider").evaluate((root) => {
    const input = root.querySelector('input[type="range"]')
    if (!input) return
    input.value = "180"
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await page.waitForTimeout(2000)

  await page.getByTestId("colormap-select").click()
  await page.getByRole("option", { name: "Thermal" }).click()
  await page.waitForTimeout(2500)

  await page.screenshot({ path: shotUi, fullPage: true })

  const webgpuBadge = await page.getByText("WebGPU active").isVisible().catch(() => false)
  const mean = meanLuminanceFromPng(shotCanvas)

  const pageVideo = page.video()
  await context.close()
  await browser.close()
  if (pageVideo) {
    const raw = await pageVideo.path()
    if (raw && existsSync(raw)) renameSync(raw, videoPath)
  }

  if (pageErrors.length) console.error("page errors:", pageErrors)
  if (consoleErrors.length) console.error("console errors:", consoleErrors)
  if (mean < 12) {
    console.error(`capture too dark: mean luminance ${mean}`)
    process.exit(1)
  }
  console.log(
    JSON.stringify({
      renderer: webgpuBadge ? "WebGPU (SwiftShader software)" : "unknown",
      meanLuminance: mean,
      shotCanvas,
      shotUi,
      videoPath,
    }),
  )
} finally {
  preview.kill("SIGTERM")
}