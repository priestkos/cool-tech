import { chromium } from "playwright"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const WEB = process.env.MS_LAB_WEB_PORT ?? "5199"
const webBase = `http://127.0.0.1:${WEB}`
const docsDir = path.join(import.meta.dirname, "../docs")

async function waitForOk(url: string) {
  for (let i = 0; i < 80; i++) {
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

async function main() {
  await mkdir(docsDir, { recursive: true })
  await waitForOk(webBase)

  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(webBase, { waitUntil: "networkidle" })
  await page.getByRole("heading", { name: "MotionSites Skill Lab" }).waitFor()
  await page.screenshot({
    path: path.join(docsDir, "gallery-desktop.png"),
    fullPage: true,
  })

  const videoPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await videoPage.goto(webBase, { waitUntil: "networkidle" })
  const framesDir = path.join(docsDir, "_frames")
  await mkdir(framesDir, { recursive: true })

  const shots: string[] = []
  async function snap(name: string) {
    const p = path.join(framesDir, `${name}.png`)
    await videoPage.screenshot({ path: p })
    shots.push(p)
  }

  await snap("01-home")
  await videoPage.getByRole("button", { name: "Editorial Meridian" }).click()
  await videoPage.waitForTimeout(500)
  await snap("02-editorial")
  await videoPage.getByRole("button", { name: "Masked line rise" }).click()
  await videoPage.waitForTimeout(700)
  await snap("03-type-mask")
  await videoPage.getByRole("button", { name: "Runway Scroll Stage" }).click()
  await videoPage.waitForTimeout(500)
  await videoPage.mouse.wheel(0, 600)
  await videoPage.waitForTimeout(600)
  await snap("04-scroll")
  await videoPage.getByRole("switch", { name: "Force reduced motion" }).click()
  await videoPage.waitForTimeout(400)
  await snap("05-reduced")

  await browser.close()

  const listFile = path.join(framesDir, "list.txt")
  await Bun.write(
    listFile,
    shots.map((s) => `file '${s}'\nduration 1.2`).join("\n") + "\n",
  )

  const videoOut = path.join(docsDir, "walkthrough.mp4")
  const proc = Bun.spawn([
    "ffmpeg",
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listFile,
    "-vf",
    "fps=24,scale=1440:900",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    videoOut,
  ])
  const code = await proc.exited
  if (code !== 0) {
    throw new Error(`ffmpeg exited ${code}`)
  }

  console.log("wrote", path.join(docsDir, "gallery-desktop.png"), videoOut)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})