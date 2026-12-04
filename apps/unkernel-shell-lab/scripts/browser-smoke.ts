import { chromium, type Page } from "playwright"

const WEB = process.env.UNKERNEL_LAB_PORT ?? "5194"
const webBase = `http://127.0.0.1:${WEB}`

async function waitForOk(url: string, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(500)
  }
  throw new Error(`timeout waiting for ${url}`)
}

function trackExternals(page: Page) {
  const externals: string[] = []
  page.on("request", (req) => {
    const u = req.url()
    if (
      !u.startsWith(webBase) &&
      !u.startsWith("data:") &&
      !u.startsWith("blob:") &&
      !u.startsWith("chrome-extension:")
    ) {
      externals.push(u)
    }
  })
  return externals
}

async function smokeViewport(page: Page, name: string, width: number, height: number) {
  const externals = trackExternals(page)
  await page.setViewportSize({ width, height })
  await page.goto(webBase, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await page.getByRole("button", { name: "Boot" }).waitFor({ state: "visible" })

  const supportOk = await page.getByText("Engine OK").isVisible().catch(() => false)
  if (supportOk) {
    await page.getByRole("button", { name: "Boot" }).click()
    await page.getByLabel("Guest shell (pty)").waitFor({ state: "visible", timeout: 300_000 })
    await page.waitForTimeout(2000)
    await page.getByRole("button", { name: "uname -a" }).click()
    await page.waitForTimeout(5000)
  }

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 4,
  )
  if (overflow) throw new Error(`horizontal overflow on ${name}`)

  if (externals.length > 0) {
    throw new Error(`unexpected external requests on ${name}: ${externals.join(", ")}`)
  }

  await page.screenshot({
    path: `/opt/cursor/artifacts/unkernel-shell-smoke-${name}.png`,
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
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage()
    await smokeViewport(page, "desktop", 1440, 900)
    await smokeViewport(page, "mobile", 390, 844)
    await browser.close()
    console.log("smoke ok")
  } finally {
    vite.kill()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})