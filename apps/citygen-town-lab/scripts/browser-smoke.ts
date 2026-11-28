import { chromium, type Page } from "playwright"

const PORT = process.env.CITYGEN_LAB_PORT ?? "5173"
const webBase = `http://127.0.0.1:${PORT}`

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
  await page.getByRole("heading", { name: "Citygen Town Lab" }).waitFor({ state: "visible" })

  await page.getByLabel("Three.js preview of the generated town").waitFor({ state: "visible" })

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 6,
  )
  if (overflow) throw new Error(`horizontal overflow on ${name}`)

  await page.screenshot({
    path: `/opt/cursor/artifacts/citygen-town-lab-smoke-${name}.png`,
    fullPage: true,
  })
}

async function demoFlow(page: Page) {
  await page.getByRole("button", { name: "Random seed" }).click()
  await page.waitForTimeout(400)

  await page.getByRole("combobox", { name: "Town character" }).click()
  await page.getByRole("option", { name: "Village" }).click()
  await page.waitForTimeout(500)

  for (const label of ["Hill town", "River town", "Crossroads"]) {
    await page.getByRole("combobox", { name: "Town character" }).click()
    await page.getByRole("option", { name: label }).click()
    await page.waitForTimeout(350)
  }

  const density = page.locator("#density")
  await density.focus()
  await page.keyboard.press("ArrowRight")
  await page.waitForTimeout(300)

  await page.getByRole("switch", { name: "Lane markings" }).click()
  await page.waitForTimeout(250)
  await page.getByRole("switch", { name: "Lane markings" }).click()

  await page.getByRole("switch", { name: "Zoning overlay" }).click()
  await page.waitForTimeout(400)

  await page.getByRole("button", { name: "Top-down" }).click()
  await page.waitForTimeout(400)
  await page.getByRole("button", { name: "Street level" }).click()
  await page.waitForTimeout(400)
  await page.getByRole("button", { name: "Fly main road" }).click()
  await page.waitForTimeout(1800)
  await page.getByRole("button", { name: "Stop fly-through" }).click()

  await page.getByRole("button", { name: "PNG screenshot" }).click()
  await page.getByRole("button", { name: "Copy share URL" }).click()
  await page.waitForTimeout(200)
}

async function main() {
  await waitForOk(webBase)

  const browser = await chromium.launch({ headless: true })
  const desktop = await browser.newPage()
  const mobile = await browser.newPage()
  const demo = await browser.newPage()

  const extDesktop = trackExternals(desktop)
  const extMobile = trackExternals(mobile)
  const extDemo = trackExternals(demo)

  await smokeViewport(desktop, "desktop-1440", 1440, 900)
  await smokeViewport(mobile, "mobile-390", 390, 844)
  await demo.goto(webBase, { waitUntil: "networkidle" })
  await demoFlow(demo)

  const externals = [...extDesktop, ...extMobile, ...extDemo]
  if (externals.length) {
    throw new Error(`external requests: ${externals.join(", ")}`)
  }

  await browser.close()
  console.log("citygen-town-lab smoke OK")
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})