import { mkdirSync, readdirSync, renameSync } from "node:fs"
import { chromium } from "playwright"
import { chromiumExecutable, softwareGpuChromiumArgs } from "./software-chromium-args.ts"

const PORT = process.env.TAHOE_BOARD_PORT ?? "5314"
const base = `http://127.0.0.1:${PORT}/`
const artifactDir = "/opt/cursor/artifacts"

mkdirSync(artifactDir, { recursive: true })

async function waitForOk(url: string, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

const vite = Bun.spawn(["bun", "run", "vite", "preview", "--port", PORT, "--host", "127.0.0.1", "--strictPort"], {
  cwd: `${import.meta.dir}/..`,
  stdout: "ignore",
  stderr: "inherit",
})

const consoleErrors: string[] = []
const pageErrors: string[] = []

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: artifactDir, size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  page.on("console", (msg) => {
    if (msg.type() !== "error") return
    const text = msg.text()
    if (/Failed to load resource:.*404/.test(text)) return
    consoleErrors.push(text)
  })
  page.on("pageerror", (err) => pageErrors.push(String(err)))

  await page.goto(base, { waitUntil: "networkidle", timeout: 120_000 })
  await page.getByTestId("tahoe-agent-board").waitFor({ timeout: 60_000 })

  await page.getByTestId("accent-cycle").click()
  await page.waitForTimeout(500)
  await page.getByTestId("component-gallery").waitFor({ timeout: 30_000 })
  await page.screenshot({ path: `${artifactDir}/tahoe-ui-agent-board-gallery-accent.png`, fullPage: true })

  await page.getByRole("tab", { name: "Growth board" }).click()
  await page.waitForTimeout(400)
  await page.getByTestId("suggest-cut").click()
  await page.waitForTimeout(1100)
  await page.getByTestId("handoff-hint").waitFor({ timeout: 15_000 })
  await page.getByTestId("period-tabs").getByRole("tab", { name: "12 weeks" }).click()
  await page.waitForTimeout(600)
  await page.getByTestId("chart-cost-per-customer").waitFor({ timeout: 10_000 })
  await page.screenshot({ path: `${artifactDir}/tahoe-ui-agent-board-handoff.png`, fullPage: true })

  await context.close()
  await browser.close()

  const webm = readdirSync(artifactDir).find((name) => name.endsWith(".webm"))
  if (webm) {
    renameSync(`${artifactDir}/${webm}`, `${artifactDir}/tahoe-ui-agent-board-demo.webm`)
  }

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    throw new Error(`Console/runtime errors: ${JSON.stringify({ consoleErrors, pageErrors }, null, 2)}`)
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        screenshotGallery: `${artifactDir}/tahoe-ui-agent-board-gallery-accent.png`,
        screenshotHandoff: `${artifactDir}/tahoe-ui-agent-board-handoff.png`,
        video: `${artifactDir}/tahoe-ui-agent-board-demo.webm`,
      },
      null,
      2,
    ),
  )
} finally {
  vite.kill()
}