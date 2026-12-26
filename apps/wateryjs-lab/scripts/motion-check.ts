import { chromium } from "playwright"
import { chromiumExecutable, webgl2SwiftShaderArgs } from "./software-chromium-args.ts"

const PORT = process.env.WATERY_PORT ?? "5412"
const origin = `http://127.0.0.1:${PORT}/apps/wateryjs-lab/`

const preview = Bun.spawn([process.execPath, "run", "scripts/static-preview.ts"], {
  cwd: `${import.meta.dir}/..`,
  env: { ...process.env, WATERY_PORT: PORT },
  stdout: "inherit",
  stderr: "inherit",
})

await Bun.sleep(1500)

const browser = await chromium.launch({
  executablePath: chromiumExecutable,
  args: webgl2SwiftShaderArgs(),
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors: string[] = []
page.on("pageerror", (e) => errors.push(e.message))

const url = process.env.WATERY_URL ?? `${origin}index.html?gl=1&q=0`
await page.goto(url, { timeout: 120_000 })
await page.waitForFunction(
  () => document.getElementById("status")?.hidden === true,
  undefined,
  { timeout: 300_000 },
)

const playing = await page.evaluate(
  () => document.getElementById("play")?.getAttribute("aria-pressed") ?? "",
)
const timeA = await page.evaluate(() => (window as { __waterySeconds?: number }).__waterySeconds ?? 0)
const shotA = `/opt/cursor/artifacts/watery-motion-a.png`
const canvas = page.locator("canvas")
await canvas.screenshot({ path: shotA, timeout: 120_000 })
await page.waitForTimeout(1200)
const timeB = await page.evaluate(() => (window as { __waterySeconds?: number }).__waterySeconds ?? 0)
const shotB = `/opt/cursor/artifacts/watery-motion-b.png`
await canvas.screenshot({ path: shotB, timeout: 120_000 })

const py = `
from PIL import Image, ImageChops
import sys
a = Image.open(sys.argv[1]).convert("RGB")
b = Image.open(sys.argv[2]).convert("RGB")
d = ImageChops.difference(a, b)
print(sum(d.getdata(), (0, 0, 0))[0] / (a.size[0] * a.size[1] * 3))
`
const diffProc = Bun.spawnSync(["python3", "-c", py, shotA, shotB], { stdout: "pipe" })
const meanDiff = Number(diffProc.stdout.toString().trim())
const timeDelta = timeB - timeA

await browser.close()
preview.kill()

console.log(JSON.stringify({ playing, meanDiff, timeDelta, errors }, null, 2))
if (timeDelta < 0.04 && meanDiff < 0.5) {
  throw new Error(`Water barely moved (timeDelta=${timeDelta}, meanDiff=${meanDiff})`)
}
if (errors.length) throw new Error(errors.join("; "))