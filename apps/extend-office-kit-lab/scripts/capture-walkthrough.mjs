#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { spawn } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, devices } from "playwright"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const distDir = path.join(root, "dist")
const docsDir = path.join(root, "docs")
const artifacts = process.env.ARTIFACTS_DIR || "/opt/cursor/artifacts"
const prefix = "/apps/extend-office-kit-lab"
const port = Number(process.env.PORT) || 9877

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const map = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".wasm": "application/wasm",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".woff2": "font/woff2",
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

const build = spawnSync("bun", ["run", "build", "--", `--base=${prefix}/`], {
  cwd: root,
  encoding: "utf8",
})
if (build.status !== 0) {
  console.error(build.stdout, build.stderr)
  process.exit(build.status ?? 1)
}

fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(docsDir, { recursive: true })

const server = createServer()
await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve))
const base = `http://127.0.0.1:${port}${prefix}/`

const chromeArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
]

const browser = await chromium.launch({ headless: true, args: chromeArgs })

async function waitForLab(page) {
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 180_000 })
  await page.getByRole("heading", { name: "Extend Office Kit Lab" }).waitFor({ timeout: 60_000 })
  await page.waitForTimeout(5000)
}

async function tabClick(page, name) {
  await page.getByRole("button", { name, exact: true }).click()
  await page.waitForTimeout(5000)
}

const requests = []

const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const desktopPage = await desktop.newPage()
desktopPage.on("request", (req) => {
  const u = req.url()
  if (u.startsWith("http://127.0.0.1")) requests.push(u)
})

await waitForLab(desktopPage)
await tabClick(desktopPage, "Word")
await tabClick(desktopPage, "PowerPoint")
await tabClick(desktopPage, "Excel")
await desktopPage.waitForTimeout(6000)

await desktopPage.screenshot({ path: path.join(docsDir, "desktop-1440x900.png") })
fs.copyFileSync(path.join(docsDir, "desktop-1440x900.png"), path.join(artifacts, "extend-office-kit-desktop-1440x900.png"))

const videoDir = path.join(artifacts, "video-tmp")
fs.mkdirSync(videoDir, { recursive: true })
const videoContext = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
})
const videoPage = await videoContext.newPage()
await waitForLab(videoPage)
await tabClick(videoPage, "Word")
const editor = videoPage.locator(".docx-surface").nth(1)
await editor.click({ timeout: 30_000 }).catch(() => undefined)
await videoPage.keyboard.type(" Lab edit.", { delay: 40 })
await videoPage.waitForTimeout(1500)
await tabClick(videoPage, "Excel")
await tabClick(videoPage, "PowerPoint")
await tabClick(videoPage, "Word")

const sampleDocx = path.join(root, "public/samples/lab-report.docx")
await videoPage.locator('input[type="file"]').setInputFiles(sampleDocx)
await videoPage.waitForTimeout(4000)
await videoContext.close()

const rawWebm = fs.readdirSync(videoDir).find((f) => f.endsWith(".webm"))
if (rawWebm) {
  fs.copyFileSync(path.join(videoDir, rawWebm), path.join(docsDir, "walkthrough.webm"))
  fs.copyFileSync(path.join(docsDir, "walkthrough.webm"), path.join(artifacts, "extend-office-kit-walkthrough.webm"))
}

const mobile = await browser.newContext({
  ...devices["iPhone 13"],
  viewport: { width: 390, height: 844 },
})
const mobilePage = await mobile.newPage()
await waitForLab(mobilePage)
await mobilePage.screenshot({ path: path.join(docsDir, "mobile-390x844.png") })
fs.copyFileSync(path.join(docsDir, "mobile-390x844.png"), path.join(artifacts, "extend-office-kit-mobile-390x844.png"))

const external = [...new Set(requests)].filter((u) => !u.includes(`127.0.0.1:${port}`))
const report = {
  base,
  sameOriginRequestCount: requests.length,
  externalRequests: external,
  docsArtifacts: [
    "apps/extend-office-kit-lab/docs/desktop-1440x900.png",
    "apps/extend-office-kit-lab/docs/mobile-390x844.png",
    "apps/extend-office-kit-lab/docs/walkthrough.webm",
  ],
  artifactCopies: [
    "/opt/cursor/artifacts/extend-office-kit-desktop-1440x900.png",
    "/opt/cursor/artifacts/extend-office-kit-mobile-390x844.png",
    "/opt/cursor/artifacts/extend-office-kit-walkthrough.webm",
  ],
}
fs.writeFileSync(path.join(docsDir, "capture-report.json"), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))

await browser.close()
server.close()