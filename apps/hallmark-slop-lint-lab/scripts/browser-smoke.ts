import { chromium, type Page } from "playwright"

const WEB = process.env.HALLMARK_LAB_WEB_PORT ?? "5317"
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
  await page.getByRole("heading", { name: "Hallmark Slop-Lint Lab" }).waitFor({ state: "visible" })
  await page.getByRole("tab", { name: "Gallery" }).click()
  await page.getByRole("tab", { name: "Lint findings" }).click()
  await page.getByLabel("Viewport width").evaluate((el) => {
    const input = el as HTMLInputElement
    input.value = "3"
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await page.getByRole("tab", { name: "Themes" }).click()
  await page.getByRole("tab", { name: "Audit report" }).click()
  await page.waitForTimeout(300)

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 4,
  )
  if (overflow) throw new Error(`horizontal overflow on ${name}`)

  await page.screenshot({
    path: `/opt/cursor/artifacts/hallmark-slop-lint-smoke-${name}.png`,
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

  try {
    await waitForOk(webBase)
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
  }
}

await main()