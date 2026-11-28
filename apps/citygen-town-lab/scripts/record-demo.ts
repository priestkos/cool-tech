import { chromium } from "playwright"

const PORT = process.env.CITYGEN_LAB_PORT ?? "5173"
const webBase = `http://127.0.0.1:${PORT}`

async function main() {
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: "/opt/cursor/artifacts", size: { width: 1440, height: 900 } },
  })
  const page = await context.newPage()
  await page.goto(webBase, { waitUntil: "networkidle" })
  await page.getByRole("heading", { name: "Citygen Town Lab" }).waitFor()

  await page.getByRole("button", { name: "Random seed" }).click()
  await page.waitForTimeout(500)

  for (const label of ["Village", "Hill town", "River town", "Crossroads", "City"]) {
    await page.getByRole("combobox", { name: "Town character" }).click()
    await page.getByRole("option", { name: label }).click()
    await page.waitForTimeout(450)
  }

  const density = page.locator("#density")
  await density.focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("ArrowRight")

  await page.getByRole("switch", { name: "Lane markings" }).click()
  await page.waitForTimeout(200)
  await page.getByRole("switch", { name: "Lane markings" }).click()
  await page.getByRole("switch", { name: "Sidewalks" }).click()
  await page.waitForTimeout(200)
  await page.getByRole("switch", { name: "Sidewalks" }).click()
  await page.getByRole("switch", { name: "Buildings" }).click()
  await page.waitForTimeout(400)
  await page.getByRole("switch", { name: "Buildings" }).click()

  await page.getByRole("switch", { name: "Zoning overlay" }).click()
  await page.waitForTimeout(600)

  await page.getByRole("button", { name: "Top-down" }).click()
  await page.waitForTimeout(400)
  await page.getByRole("button", { name: "Street level" }).click()
  await page.waitForTimeout(400)
  await page.getByRole("button", { name: "Orbit" }).click()
  await page.waitForTimeout(300)
  await page.getByRole("button", { name: "Fly main road" }).click()
  await page.waitForTimeout(2200)
  await page.getByRole("button", { name: "Stop fly-through" }).click()

  await page.getByRole("button", { name: "PNG screenshot" }).click()
  await page.getByRole("button", { name: "Export JSON" }).click()

  const video = page.video()
  await page.close()
  if (video) {
    await video.saveAs("/opt/cursor/artifacts/citygen-town-lab-demo.webm")
    console.log("saved /opt/cursor/artifacts/citygen-town-lab-demo.webm")
  }
  await context.close()
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})