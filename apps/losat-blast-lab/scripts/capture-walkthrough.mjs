#!/usr/bin/env node
/**
 * Serve dist under /apps/losat-blast-lab/, run real WASM BLAST walkthrough, capture screenshots/video.
 */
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
const prefix = "/apps/losat-blast-lab"
const port = Number(process.env.PORT) || 9877

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const map = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".wasm": "application/wasm",
    ".gzip": "application/octet-stream",
    ".webmanifest": "application/manifest+json",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".fasta": "text/plain",
    ".faa": "text/plain",
    ".txt": "text/plain; charset=utf-8",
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
      res.end(`missing ${rel}`)
      return
    }
    res.writeHead(200, { "Content-Type": contentType(filePath) })
    fs.createReadStream(filePath).pipe(res)
  })
}

async function waitDescribed(page) {
  await page.getByTestId("search-panel").waitFor({ state: "visible", timeout: 120000 })
  await expectAttr(page, '[data-testid="search-panel"]', "data-describe", "ready", 120000)
}

async function expectAttr(page, selector, attr, value, timeout) {
  await page.waitForFunction(
    ({ selector, attr, value }) => {
      const el = document.querySelector(selector)
      return el?.getAttribute(attr) === value
    },
    { selector, attr, value },
    { timeout },
  )
}

/** Playwright treats a lone object after the predicate as `arg`, not options — pass options third. */
function waitFn(page, predicate, arg, timeoutMs) {
  return page.waitForFunction(predicate, arg, { timeout: timeoutMs })
}

async function loadSample(page, key) {
  await page.locator(`#losat-blast-lab-bar button[data-sample="${key}"]`).click()
  await waitFn(
    page,
    () => document.getElementById("losat-blast-lab-status")?.textContent?.includes("Loaded"),
    undefined,
    120000,
  )
  await expectAttr(page, '[data-testid="query-source-0"]', "data-status", "ready", 120000)
  await expectAttr(page, '[data-testid="subject-source-0"]', "data-status", "ready", 120000)
}

async function runSearch(page) {
  await waitFn(
    page,
    () => {
      const v = document.querySelector('[data-testid="argv-validation"]')
      return v && v.getAttribute("data-state") !== "checking"
    },
    undefined,
    60000,
  )
  const priorRunCount = await page.evaluate(() => {
    return [...document.querySelectorAll('[data-testid^="run-"][data-testid$="-option"]')].length
  })
  await page.evaluate(() => {
    const btn = document.querySelector('[data-testid="run-losat"]')
    if (!(btn instanceof HTMLButtonElement)) throw new Error("run-losat missing")
    btn.click()
  })
  const expectedRunNumber = priorRunCount + 1
  const runTestId = `run-${expectedRunNumber}-option`
  await waitFn(
    page,
    (id) => {
      const opt = document.querySelector(`[data-testid="${id}"]`)
      const st = opt?.getAttribute("data-status")
      return st === "completed" || st === "failed" || st === "cancelled"
    },
    runTestId,
    300000,
  )
  const status = await page.getByTestId(runTestId).getAttribute("data-status")
  if (status !== "completed") throw new Error(`run ended with status ${status}`)
}

const chromeArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
]

fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(docsDir, { recursive: true })

if (!fs.existsSync(path.join(distDir, "index.html"))) {
  console.error("Run bun run build first")
  process.exit(1)
}

const server = createServer()
await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve))
const base = `http://127.0.0.1:${port}${prefix}/`

const browser = await chromium.launch({ headless: true, args: chromeArgs })
const verification = {
  baseUrl: base,
  crossOriginIsolated: null,
  fakeEngineBanner: null,
  engineBuild: null,
  reactorMode: null,
  failedRequests: [],
  networkUrls: [],
}

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: artifacts, size: { width: 1280, height: 720 } },
})
const page = await desktop.newPage()
page.on("request", (req) => {
  const u = req.url()
  if (u.startsWith(`http://127.0.0.1:${port}`)) verification.networkUrls.push(u)
})
page.on("requestfailed", (req) => {
  const u = req.url()
  if (u.startsWith(`http://127.0.0.1:${port}`)) verification.failedRequests.push({ url: u, failure: req.failure()?.errorText })
})

await page.goto(base, { waitUntil: "networkidle", timeout: 120000 })
verification.crossOriginIsolated = await page.evaluate(() => globalThis.crossOriginIsolated === true)

await waitDescribed(page)
const fakeBanner = page.getByTestId("fake-engine-banner")
verification.fakeEngineBanner = await fakeBanner.isVisible().catch(() => false)
if (verification.fakeEngineBanner) throw new Error("FakeEngine banner visible — build missing reactors")

await loadSample(page, "blastn")
await runSearch(page)

await page.getByTestId("results-view-hits").click()
await page.getByTestId("subject-table").waitFor({ state: "visible", timeout: 60000 })
await page.getByTestId("section-alignments").scrollIntoViewIfNeeded().catch(() => {})
await page.getByTestId("results-view-outputs").click()
await page.getByTestId("results-view-outputs").waitFor({ state: "visible" })

await page.getByTestId("results-view-details").click()
verification.engineBuild = await page
  .locator('[data-detail="build"]')
  .first()
  .textContent()
  .catch(() => null)
if (verification.engineBuild) {
  verification.reactorMode = /thread/i.test(verification.engineBuild) ? "threaded" : "serial"
}

await page.screenshot({ path: path.join(artifacts, "losat-desktop-1440x900.png") })
fs.copyFileSync(path.join(artifacts, "losat-desktop-1440x900.png"), path.join(docsDir, "desktop-1440x900.png"))

await loadSample(page, "blastp")
await runSearch(page)

const mobile = await browser.newContext({ ...devices["iPhone 12"], viewport: { width: 390, height: 844 } })
const mpage = await mobile.newPage()
await mpage.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 })
await waitDescribed(mpage)
await mpage.screenshot({ path: path.join(artifacts, "losat-mobile-390x844.png"), fullPage: true })
fs.copyFileSync(path.join(artifacts, "losat-mobile-390x844.png"), path.join(docsDir, "mobile-390x844.png"))

await mpage.close()
await mobile.close()

const webmPath = path.join(artifacts, "losat-walkthrough.webm")
const video = page.video()
await desktop.close()
if (video) {
  await video.saveAs(webmPath)
  fs.copyFileSync(webmPath, path.join(docsDir, "walkthrough.webm"))
}
await browser.close()
server.close()

const netOut = path.join(appDir, "verification-network.json")
const uniqueUrls = [...new Set(verification.networkUrls)].sort()
fs.writeFileSync(
  netOut,
  JSON.stringify({ ...verification, uniqueRequestCount: uniqueUrls.length, uniqueUrls }, null, 2) + "\n",
)
fs.writeFileSync(path.join(artifacts, "losat-verification.json"), JSON.stringify(verification, null, 2) + "\n")

console.log(JSON.stringify(verification, null, 2))
if (verification.failedRequests.length > 0) {
  console.error("Failed requests:", verification.failedRequests)
  process.exit(1)
}