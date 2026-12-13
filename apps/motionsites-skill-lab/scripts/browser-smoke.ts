import { chromium, type Page } from "playwright"

const WEB = process.env.MS_LAB_WEB_PORT ?? "5199"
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
  await page.goto(webBase, { waitUntil: "networkidle", timeout: 60_000 })
  await page.getByRole("heading", { name: "MotionSites Skill Lab" }).waitFor()

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 4,
  )
  if (overflow) throw new Error(`horizontal overflow on ${name}`)

  await page.screenshot({
    path: `/opt/cursor/artifacts/motionsites-skill-lab-smoke-${name}.png`,
    fullPage: false,
  })
}

async function main() {
  await waitForOk(webBase)

  const browser = await chromium.launch()
  const page = await browser.newPage()
  const externals = trackExternals(page)

  await smokeViewport(page, "desktop", 1440, 900)
  await smokeViewport(page, "mobile", 390, 844)

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(webBase, { waitUntil: "networkidle" })
  await page.getByRole("button", { name: "Editorial Meridian" }).click()
  await page.waitForTimeout(400)
  await page.getByRole("button", { name: "Parallax depth" }).click()
  await page.waitForTimeout(400)
  await page.getByRole("switch", { name: "Force reduced motion" }).click()
  await page.waitForTimeout(300)

  if (externals.length > 0) {
    throw new Error(`unexpected external requests: ${externals.join(", ")}`)
  }

  await browser.close()
  console.log("browser smoke ok")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})