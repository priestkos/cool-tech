import { chromium, type Page } from "playwright"

const WEB = process.env.UNSLOP_LAB_WEB_PORT ?? "5299"
const API = process.env.UNSLOP_LAB_API_PORT ?? "5298"
const webBase = `http://127.0.0.1:${WEB}`

async function waitForOk(url: string, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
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

async function smokeViewport(page: Page, name: string, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(webBase, { waitUntil: "networkidle", timeout: 120_000 })
  await page.getByRole("heading", { name: "unslop-anything Detector Lab" }).waitFor({ state: "visible" })
  await page.getByRole("tab", { name: "Findings" }).click()
  await page.getByLabel("Fixture").selectOption({ label: "Sloppy dashboard (web)" })
  await page.getByRole("button", { name: "Scan now" }).click()
  await page.getByRole("tab", { name: "Score" }).click()
  await page.getByRole("button", { name: "Compare" }).click()
  await page.getByRole("tab", { name: "Rules" }).click()
  await page.getByLabel("Search rules").fill("gradient")
  await page.getByRole("tab", { name: "Export" }).click()
  await page.getByRole("button", { name: "Copy JSON" }).click()
  const platformButtons = ["web", "mobile", "universal"]
  for (const p of platformButtons) {
    await page.getByRole("button", { name: p, exact: true }).click()
  }
  await page.waitForTimeout(400)

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 4,
  )
  if (overflow) throw new Error(`horizontal overflow on ${name}`)

  const outShot = `/opt/cursor/artifacts/unslop-detector-smoke-${name}.png`
  const docShot = `${import.meta.dir}/../docs/demo-screenshot.png`
  await page.screenshot({ path: outShot, fullPage: true })
  await page.screenshot({ path: docShot, fullPage: true })
}

async function main() {
  const api = Bun.spawn(["bun", "server/index.ts"], {
    cwd: `${import.meta.dir}/..`,
    env: { ...process.env, UNSLOP_LAB_API_PORT: API },
    stdout: "ignore",
    stderr: "inherit",
  })

  const vite = Bun.spawn(
    ["bun", "run", "vite", "--port", WEB, "--host", "127.0.0.1", "--strictPort"],
    {
      cwd: `${import.meta.dir}/..`,
      env: { ...process.env, UNSLOP_LAB_API_PORT: API },
      stdout: "ignore",
      stderr: "inherit",
    },
  )

  try {
    await waitForOk(`${webBase}/api/health`)
    const browser = await chromium.launch()
    const page = await browser.newPage()
    const externals = trackExternals(page)
    await smokeViewport(page, "desktop-1440", 1440, 900)
    await smokeViewport(page, "mobile-390", 390, 844)
    if (externals.length) {
      throw new Error(`unexpected network requests: ${externals.slice(0, 5).join(", ")}`)
    }
    await browser.close()
    console.log("smoke ok")
  } finally {
    vite.kill()
    api.kill()
  }
}

await main()