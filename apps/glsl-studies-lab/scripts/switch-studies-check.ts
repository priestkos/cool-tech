import { chromium } from "playwright"
import { chromiumExecutable, softwareGpuChromiumArgs } from "./software-chromium-args.ts"

const PORT = process.env.GLSL_LAB_PORT ?? "5304"
const base = `http://127.0.0.1:${PORT}/apps/glsl-studies-lab/`

const STUDIES: { testId: string; id: string }[] = [
  { testId: "study-animal-04", id: "animal/04" },
  { testId: "study-terrain-32", id: "terrain/32" },
  { testId: "study-interfaces-01", id: "interfaces/01" },
  { testId: "study-minerals-13", id: "minerals/13" },
  { testId: "study-plants-15", id: "plants/15" },
  { testId: "study-vfx_realistic-01", id: "vfx_realistic/01" },
  { testId: "study-animal-06", id: "animal/06" },
  { testId: "study-fibres-11", id: "fibres/11" },
  { testId: "study-terrain-32", id: "terrain/32" },
  { testId: "study-animal-04", id: "animal/04" },
]

async function waitForOk(url: string) {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

const errors: string[] = []

const preview = Bun.spawn(
  ["bun", "run", "vite", "preview", "--port", PORT, "--host", "127.0.0.1", "--strictPort", "--bypass-lock"],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: "ignore",
    stderr: "inherit",
  },
)

try {
  await waitForOk(base)
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`))
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`)
  })

  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await page.getByTestId("play-pause").click()

  for (const study of STUDIES) {
    await page.getByTestId(study.testId).click()
    await page.waitForFunction(
      (id) => {
        const canvas = document.querySelector("[data-testid=study-canvas]")
        const gl = canvas?.getContext("webgl2")
        return (
          canvas?.getAttribute("data-shader-ready") === "1" &&
          canvas?.getAttribute("data-study-id") === id &&
          gl != null &&
          !gl.isContextLost()
        )
      },
      study.id,
      { timeout: 120_000 },
    )
    const mean = await page.evaluate(() => {
      const canvas = document.querySelector("[data-testid=study-canvas]") as HTMLCanvasElement | null
      const gl = canvas?.getContext("webgl2")
      if (!canvas || !gl || gl.isContextLost()) return 0
      const w = Math.min(64, canvas.width)
      const h = Math.min(64, canvas.height)
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let sum = 0
      for (let i = 0; i < pixels.length; i++) sum += pixels[i]
      return sum / pixels.length
    })
    if (mean < 2) throw new Error(`Blank frame for ${study.id} (mean=${mean})`)
  }

  await page.getByTestId("time-scrub").evaluate((el) => {
    const input = el as HTMLInputElement
    input.value = "2.4"
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await page.waitForTimeout(400)

  await browser.close()
  if (errors.length) throw new Error(errors.join("\n"))
  console.log(JSON.stringify({ studies: STUDIES.length, errors: errors.length }, null, 2))
} finally {
  preview.kill()
}