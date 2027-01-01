import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, type Page } from "playwright"

const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const WEB = process.env.KVT_LAB_WEB_PORT ?? "5291"
const webBase = `http://127.0.0.1:${WEB}`

function resolveArtifactDir(): string {
  if (process.env.KVT_LAB_ARTIFACT_DIR) return process.env.KVT_LAB_ARTIFACT_DIR
  if (fs.existsSync("/opt/cursor/artifacts")) return "/opt/cursor/artifacts"
  const local = path.join(appRoot, "artifacts", "smoke")
  fs.mkdirSync(local, { recursive: true })
  return local
}

async function waitForOk(url: string, attempts = 80) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(250)
  }
  throw new Error(`timeout waiting for ${url}`)
}

function trackExternals(page: Page) {
  const externals: string[] = []
  page.on("request", (req) => {
    const u = req.url()
    if (!u.startsWith(webBase) && !u.startsWith("data:") && !u.startsWith("blob:")) {
      externals.push(u)
    }
  })
  return externals
}

async function smokeFlow(page: Page, artifacts: string) {
  await page.goto(webBase, { waitUntil: "networkidle", timeout: 120_000 })
  await page.getByRole("heading", { name: "kvt Terminal Lab" }).waitFor()

  await page.getByRole("tab", { name: "Playback" }).click()
  await page.getByRole("button", { name: "Play" }).click()
  await page.waitForTimeout(1200)

  await page.getByRole("tab", { name: "Benchmark" }).click()
  await page.getByRole("button", { name: "Run benchmark" }).click()
  await page.waitForTimeout(1500)

  await page.getByRole("tab", { name: "Inspector" }).click()
  await page.getByRole("button", { name: "Feed kvt" }).click()
  await page.waitForTimeout(400)

  await page.screenshot({
    path: path.join(artifacts, "kvt-terminal-lab-smoke.png"),
    fullPage: true,
  })
}

async function main() {
  const vite = Bun.spawn(
    ["bun", "run", "vite", "preview", "--port", WEB, "--host", "127.0.0.1", "--strictPort"],
    {
      cwd: `${import.meta.dir}/..`,
      stdout: "ignore",
      stderr: "inherit",
    },
  )

  const artifacts = resolveArtifactDir()
  fs.mkdirSync(artifacts, { recursive: true })

  try {
    await waitForOk(webBase)
    const browser = await chromium.launch()
    const context = await browser.newContext({
      recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } },
    })
    const page = await context.newPage()
    const externals = trackExternals(page)
    const consoleErrors: string[] = []
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text())
    })
    page.on("pageerror", (err) => consoleErrors.push(String(err)))

    await smokeFlow(page, artifacts)

    if (externals.length) throw new Error(`external requests: ${externals.join(", ")}`)
    if (consoleErrors.length) throw new Error(`console errors: ${consoleErrors.join(" | ")}`)

    await context.close()
    const video = page.video()
    if (video) {
      await video.saveAs(path.join(artifacts, "kvt-terminal-lab-demo.mp4"))
    }
    await browser.close()
    console.log(`browser smoke ok (artifacts: ${artifacts})`)
  } finally {
    vite.kill()
  }
}

await main()