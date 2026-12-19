/**
 * Playwright smoke: zero console/page errors, exercise verify flow.
 */
import { chromium } from "playwright"

const base = process.env.LAB_URL ?? "http://127.0.0.1:5173"

async function run() {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []

  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text())
  })
  page.on("pageerror", (err) => pageErrors.push(err.message))

  await page.goto(base, { waitUntil: "networkidle", timeout: 120_000 })
  await page.getByRole("button", { name: "Run model check" }).click()
  await page.getByText(/Invariant violated|Model checking passed/).waitFor({ timeout: 120_000 })

  if (consoleErrors.length > 0) {
    throw new Error(`Console errors: ${consoleErrors.join("; ")}`)
  }
  if (pageErrors.length > 0) {
    throw new Error(`Page errors: ${pageErrors.join("; ")}`)
  }

  await page.screenshot({
    path: "/opt/cursor/artifacts/tla-ts-lab-desktop.png",
    fullPage: true,
  })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
  await page.screenshot({
    path: "/opt/cursor/artifacts/tla-ts-lab-mobile.png",
    fullPage: true,
  })

  await browser.close()
  console.log("smoke ok")
}

await run()