#!/usr/bin/env node
/**
 * Capture desktop/mobile screenshots and a short walkthrough WebM.
 * Serves dist at /apps/darkline-pdf-lab/ via a small path-prefix server.
 */
import { spawn } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, devices } from "playwright"

const root = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.join(root, "..")
const distDir = path.join(appDir, "dist")
const artifacts = process.env.ARTIFACTS_DIR || "/opt/cursor/artifacts"
const docsDir = path.join(appDir, "docs")
const prefix = "/apps/darkline-pdf-lab"
const port = Number(process.env.PORT) || 9876

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const map = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".wasm": "application/wasm",
    ".data": "application/octet-stream",
    ".webmanifest": "application/manifest+json",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
    ".bin": "application/octet-stream",
    ".brotli": "application/octet-stream",
    ".z": "application/octet-stream",
    ".webm": "video/webm",
  }
  return map[ext] || "application/octet-stream"
}

function createServer() {
  return http.createServer((req, res) => {
    const urlPath = new URL(req.url, `http://127.0.0.1:${port}`).pathname
    if (!urlPath.startsWith(prefix)) {
      res.writeHead(404)
      res.end("not found")
      return
    }
    let rel = urlPath.slice(prefix.length)
    if (rel === "" || rel === "/") rel = "/index.html"
    const filePath = path.join(distDir, rel.replace(/^\//, ""))
    if (!filePath.startsWith(distDir)) {
      res.writeHead(403)
      res.end("forbidden")
      return
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404)
      res.end("missing")
      return
    }
    res.writeHead(200, { "Content-Type": contentType(filePath) })
    fs.createReadStream(filePath).pipe(res)
  })
}

async function waitForAppReady(page) {
  await page.waitForFunction(
    () => {
      const boot = document.getElementById("boot")
      return !boot || boot.classList.contains("gone") || getComputedStyle(boot).opacity === "0"
    },
    { timeout: 180000 },
  )
  await page.waitForTimeout(500)
}

async function dismissNotice(page) {
  await waitForAppReady(page)
  const gotIt = page.locator("#notice button, #notice-card button").first()
  if (await gotIt.isVisible({ timeout: 5000 }).catch(() => false)) {
    await gotIt.click({ force: true })
    await page.waitForTimeout(400)
  }
}

async function openSample(page) {
  await dismissNotice(page)
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll("button")].some((b) =>
        /try the sample/i.test(b.textContent || ""),
      ),
    { timeout: 120000 },
  )
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll("button")]
    const btn = buttons.find((b) => /try the sample/i.test(b.textContent || ""))
    btn?.click()
  })
  await page.waitForTimeout(4000)
  // PDF page text is drawn on the Rune canvas, not in the DOM.
  await page.waitForFunction(
    () => {
      const sample = [...document.querySelectorAll("button")].find((b) =>
        /try the sample/i.test(b.textContent || ""),
      )
      return !sample || !sample.offsetParent
    },
    { timeout: 120000 },
  ).catch(() => page.waitForTimeout(8000))
}

const chromeArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
]

fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(docsDir, { recursive: true })

const server = createServer()
await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve))
const base = `http://127.0.0.1:${port}${prefix}/`

const browser = await chromium.launch({
  headless: true,
  args: chromeArgs,
})

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
})
const desktopPage = await desktop.newPage()
const requests = []
desktopPage.on("request", (req) => {
  const u = req.url()
  if (u.startsWith("http://127.0.0.1")) requests.push(u)
})

await desktopPage.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 })
await openSample(desktopPage)
await desktopPage.waitForTimeout(2000)
await desktopPage.screenshot({ path: path.join(artifacts, "darkline-desktop-1440x900.png"), fullPage: false })
fs.copyFileSync(path.join(artifacts, "darkline-desktop-1440x900.png"), path.join(docsDir, "desktop-1440x900.png"))

async function clickToolbarButton(page, label) {
  await page.evaluate((text) => {
    const lower = text.toLowerCase()
    const btn = [...document.querySelectorAll("button")].find((b) =>
      (b.textContent || "").trim().toLowerCase() === lower,
    )
    btn?.click()
  }, label)
}

await clickToolbarButton(desktopPage, "Highlight")
await desktopPage.waitForTimeout(1000)

// Page 2 form
await desktopPage.keyboard.press("Control+End").catch(() => {})
await desktopPage.waitForTimeout(500)

const renderer = await desktopPage.evaluate(() => {
  const w = /** @type {{ gpu?: string }} */ ({})
  return { userAgent: navigator.userAgent }
})

const warnings = []
desktopPage.on("console", (msg) => {
  if (msg.type() === "warning") warnings.push(msg.text())
})

// Walkthrough video (desktop)
const videoContext = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: artifacts, size: { width: 1280, height: 720 } },
  acceptDownloads: true,
})
const videoPage = await videoContext.newPage()
await videoPage.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 })
await openSample(videoPage)
await videoPage.waitForTimeout(1500)
await clickToolbarButton(videoPage, "Highlight")
await videoPage.waitForTimeout(2000)
await videoContext.close()
const videoFiles = fs.readdirSync(artifacts).filter((f) => f.endsWith(".webm"))
const rawVideo = videoFiles.sort().pop()
if (rawVideo) {
  fs.renameSync(path.join(artifacts, rawVideo), path.join(artifacts, "darkline-walkthrough.webm"))
  fs.copyFileSync(path.join(artifacts, "darkline-walkthrough.webm"), path.join(docsDir, "walkthrough.webm"))
}

// Mobile
const mobile = await browser.newContext({
  ...devices["iPhone 13"],
  viewport: { width: 390, height: 844 },
})
const mobilePage = await mobile.newPage()
await mobilePage.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 })
await openSample(mobilePage)
await mobilePage.waitForTimeout(2000)
await mobilePage.screenshot({ path: path.join(artifacts, "darkline-mobile-390x844.png"), fullPage: false })
fs.copyFileSync(path.join(artifacts, "darkline-mobile-390x844.png"), path.join(docsDir, "mobile-390x844.png"))

const thirdParty = requests.filter((u) => !u.includes("127.0.0.1"))

const report = {
  base,
  rendererNote: "SwiftShader/ANGLE software GL; expect Rune CPU canvas fallback if WebGPU adapters unavailable.",
  sameOriginRequestCount: requests.length,
  thirdPartyRequests: thirdParty,
  consoleWarningsSample: warnings.slice(0, 10),
  artifacts: [
    "/opt/cursor/artifacts/darkline-desktop-1440x900.png",
    "/opt/cursor/artifacts/darkline-mobile-390x844.png",
    "/opt/cursor/artifacts/darkline-walkthrough.webm",
  ],
}
fs.writeFileSync(path.join(artifacts, "darkline-capture-report.json"), JSON.stringify(report, null, 2) + "\n")
console.log(JSON.stringify(report, null, 2))

await browser.close()
server.close()