#!/usr/bin/env node
/**
 * Headless verification of the built static demo (Playwright + SwiftShader for WebGL canvas).
 */
import { spawn } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(__dirname, "..")
const distDir = path.join(appRoot, "dist")
const artifacts = "/opt/cursor/artifacts"
const screenshotPath = path.join(artifacts, "uispace-motion-lab-demo.png")
const videoPath = path.join(artifacts, "uispace-motion-lab-demo.webm")

if (!fs.existsSync(distDir)) {
  console.error("Run bun run build first")
  process.exit(1)
}
fs.mkdirSync(artifacts, { recursive: true })

const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
}

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent((req.url ?? "/").split("?")[0])
  const file = path.join(distDir, rel === "/" ? "index.html" : rel)
  if (!file.startsWith(distDir)) {
    res.writeHead(403)
    res.end()
    return
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404)
    res.end()
    return
  }
  const ext = path.extname(file)
  res.writeHead(200, { "Content-Type": mime[ext] ?? "application/octet-stream" })
  fs.createReadStream(file).pipe(res)
})

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
const { port } = server.address()
const url = `http://127.0.0.1:${port}/`

const env = {
  ...process.env,
  LIBGL_ALWAYS_SOFTWARE: "1",
  MESA_GL_VERSION_OVERRIDE: "3.3",
}

const browser = await chromium.launch({
  headless: true,
  env,
})

const errors = []
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  recordVideo: { dir: artifacts, size: { width: 1280, height: 900 } },
})
const page = await context.newPage()
page.on("pageerror", (e) => errors.push(String(e)))
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text())
})

await page.goto(url, { waitUntil: "domcontentloaded" })
await page.waitForSelector('input[type="range"]', { timeout: 20_000 })
await page.waitForSelector('[data-slot="dock"]', { timeout: 20_000 })
await page.waitForTimeout(2000)

const stiffness = page.locator('input[type="range"]').first()
await stiffness.evaluate((el) => {
  el.value = "280"
  el.dispatchEvent(new Event("input", { bubbles: true }))
  el.dispatchEvent(new Event("change", { bubbles: true }))
})
await page.waitForTimeout(800)

const reduced = page.getByRole("checkbox", { name: /Force reduced motion/i })
await reduced.evaluate((el) => {
  el.checked = true
  el.dispatchEvent(new Event("change", { bubbles: true }))
})
await page.waitForTimeout(600)
await reduced.evaluate((el) => {
  el.checked = false
  el.dispatchEvent(new Event("change", { bubbles: true }))
})
await page.waitForTimeout(800)

await page.locator('[data-slot="choropleth-map-area"]').first().click({ timeout: 10_000 }).catch(() => {})
await page.waitForTimeout(500)

const canvas = page.locator('[data-slot="globe-map-canvas"]').first()
await canvas.waitFor({ timeout: 10_000 })
const canvasOk = await canvas.evaluate((el) => {
  const c = el
  if (!(c instanceof HTMLCanvasElement)) return false
  const ctx = c.getContext("2d") ?? c.getContext("webgl2") ?? c.getContext("webgl")
  if (!ctx) return c.width > 0 && c.height > 0
  if (ctx instanceof CanvasRenderingContext2D) {
    const d = ctx.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data
    return (d[0] ?? 0) + (d[1] ?? 0) + (d[2] ?? 0) > 12
  }
  return true
})
if (!canvasOk) errors.push("Globe canvas appears blank")

await page.screenshot({ path: screenshotPath, fullPage: true })

await page.waitForTimeout(2500)
await context.close()
const vids = fs.readdirSync(artifacts).filter((f) => f.endsWith(".webm"))
const latest = vids.sort().at(-1)
if (latest) fs.renameSync(path.join(artifacts, latest), videoPath)

await browser.close()
server.close()

if (errors.length) {
  console.error("Verification errors:", errors)
  process.exit(1)
}
console.log(JSON.stringify({ screenshotPath, videoPath, url }, null, 2))