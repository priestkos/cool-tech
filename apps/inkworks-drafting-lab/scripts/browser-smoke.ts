import { chromium, type Page } from "playwright"

const WEB = process.env.IW_LAB_WEB_PORT ?? "5377"
const webBase = `http://127.0.0.1:${WEB}`

async function waitForOk(url: string, attempts = 100) {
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

async function waitForKit(page: Page) {
  const frame = page.frameLocator('iframe[title="Inkworks interactive drafting sheet"]')
  await frame.locator("#stage canvas").waitFor({ state: "visible", timeout: 120_000 })
}

async function smokeViewport(page: Page, name: string, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(webBase, { waitUntil: "networkidle", timeout: 120_000 })
  await page.getByRole("heading", { name: "Inkworks Drafting Lab" }).waitFor({ state: "visible" })
  await waitForKit(page)

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 4,
  )
  if (overflow) throw new Error(`horizontal overflow on ${name}`)

  await page.screenshot({
    path: `/opt/cursor/artifacts/inkworks-drafting-lab-smoke-${name}.png`,
    fullPage: true,
  })
}

async function demoInteractions(page: Page) {
  const frame = page.frameLocator('iframe[title="Inkworks interactive drafting sheet"]')

  await page.getByRole("button", { name: "Pause" }).click()
  await page.waitForTimeout(600)
  await page.getByRole("button", { name: "Next phase" }).click()
  await page.waitForTimeout(700)
  await page.getByRole("button", { name: "Next phase" }).click()
  await page.waitForTimeout(700)

  await page.getByRole("button", { name: /^1\// }).first().click()
  await page.waitForTimeout(500)

  const slider = page.locator("#throttle-mirror")
  await slider.focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("ArrowRight")
  await page.waitForTimeout(400)

  const chart = frame.locator("canvas#chart")
  await chart.waitFor({ state: "visible", timeout: 30_000 })
  const box = await chart.boundingBox()
  if (box) {
    await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.5)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5)
    await page.mouse.up()
  }
  await page.waitForTimeout(500)

  await page.getByLabel("Auto orbit camera").click()
  await page.waitForTimeout(800)

  await page.getByRole("button", { name: "Cyl 3" }).click()
  await page.waitForTimeout(500)

  await page.getByRole("tab", { name: "Pump" }).click()
  await page.waitForTimeout(2500)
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
    const context = await browser.newContext({
      recordVideo: { dir: "/opt/cursor/artifacts", size: { width: 1440, height: 900 } },
    })
    const page = await context.newPage()
    const externals = trackExternals(page)
    const consoleErrors: string[] = []
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text())
    })

    await smokeViewport(page, "desktop-1440", 1440, 900)
    await demoInteractions(page)
    await smokeViewport(page, "mobile-390", 390, 844)

    if (externals.length) throw new Error(`external requests: ${externals.join(", ")}`)
    const fatalConsole = consoleErrors.filter((e) => !e.includes("favicon"))
    if (fatalConsole.length) throw new Error(`console errors: ${fatalConsole.join(" | ")}`)

    await context.close()
    const video = page.video()
    if (video) {
      await video.saveAs("/opt/cursor/artifacts/inkworks-drafting-lab-demo.mp4")
    }
    await browser.close()
    console.log("browser smoke ok")
  } finally {
    vite.kill()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})