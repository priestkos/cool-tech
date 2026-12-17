import { chromium } from "playwright"
import { chromiumExecutable, softwareGpuChromiumArgs } from "./software-chromium-args.ts"

const PORT = process.env.GLSL_LAB_PORT ?? "5294"
const base = `http://127.0.0.1:${PORT}/apps/glsl-studies-lab/`

async function waitForOk(url: string, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

function pngMeanLuminance(file: string): number {
  const py =
    "from PIL import Image; import sys; im=Image.open(sys.argv[1]).convert('RGB'); px=im.getdata(); print(sum(sum(p) for p in px)/(len(px)*3))"
  const proc = Bun.spawnSync(["python3", "-c", py, file], { stdout: "pipe", stderr: "pipe" })
  if (proc.exitCode !== 0) throw new Error(`PIL failed: ${proc.stderr.toString()}`)
  return Number(proc.stdout.toString().trim())
}

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const externals: string[] = []
  page.on("request", (req) => {
    const u = req.url()
    if (!u.startsWith(base) && !u.startsWith("data:") && !u.startsWith("blob:")) externals.push(u)
  })

  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 120_000 })
  await page.getByTestId("lab-shell").waitFor({ timeout: 60_000 })
  await page.getByTestId("study-canvas").waitFor({ timeout: 60_000 })
  await page.waitForTimeout(4000)

  await page.getByTestId("search-input").fill("glacial")
  await page.waitForTimeout(500)
  await page.getByTestId("collection-select").selectOption("terrain")
  await page.waitForTimeout(500)

  await page.getByTestId("play-pause").click()
  await page.waitForTimeout(1500)
  await page.getByTestId("time-scrub").evaluate((el) => {
    const input = el as HTMLInputElement
    input.value = "1.5"
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await page.waitForTimeout(800)
  await page.getByTestId("play-pause").click()
  await page.waitForTimeout(800)

  await page.getByTestId("source-button").click()
  await page.getByTestId("source-dialog").waitFor({ state: "visible" })
  await page.getByTestId("copy-source").click()
  await page.waitForTimeout(300)
  await page.keyboard.press("Escape")
  await page.waitForTimeout(300)

  const shot = `/opt/cursor/artifacts/glsl-studies-lab-smoke-${name}.png`
  await page.screenshot({ path: shot, fullPage: true })
  const canvasShot = `/opt/cursor/artifacts/glsl-studies-lab-canvas-${name}.png`
  await page.getByTestId("study-canvas").screenshot({ path: canvasShot })
  const mean = pngMeanLuminance(canvasShot)
  if (mean < 12) throw new Error(`Canvas appears blank at ${name} (mean=${mean})`)

  await browser.close()

  if (externals.length > 0) {
    throw new Error(`Unexpected external requests at ${name}: ${externals.join(", ")}`)
  }

  console.log(JSON.stringify({ viewport: name, shot, canvasShot, mean, externals: externals.length }, null, 2))
}

const preview = Bun.spawn(
  ["bun", "run", "vite", "preview", "--port", PORT, "--host", "127.0.0.1", "--strictPort"],
  {
    cwd: `${import.meta.dir}/..`,
    stdout: "ignore",
    stderr: "inherit",
    env: { ...process.env, GLSL_LAB_PREVIEW: "1" },
  },
)

try {
  await waitForOk(base)
  await smokeViewport(1440, 900, "desktop")
  await smokeViewport(390, 844, "mobile")
} finally {
  preview.kill()
}