import { chromium, type Page } from "playwright"

const WEB = process.env.FABRIC_LAB_WEB_PORT ?? "5324"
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
  await page.getByRole("heading", { name: "Fabric Kit Material Lab" }).waitFor({ state: "visible" })
  await page.getByRole("switch", { name: "Fabric motion" }).click()
  await page.getByRole("switch", { name: "Light theme" }).click()
  await page.waitForTimeout(400)

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 4,
  )
  if (overflow) throw new Error(`horizontal overflow on ${name}`)

  await page.screenshot({
    path: `/opt/cursor/artifacts/fabric-kit-material-lab-smoke-${name}.png`,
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