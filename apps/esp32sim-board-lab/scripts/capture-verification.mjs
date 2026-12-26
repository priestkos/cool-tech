#!/usr/bin/env node
import { spawn } from "node:child_process"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"

const root = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.join(root, "..")
const outDir = "/opt/cursor/artifacts"
const port = 4173

function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit", env: { ...process.env } })
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exit ${code}`))))
  })
}

const preview = spawn("bun", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], {
  cwd: appDir,
  stdio: "pipe",
})

await new Promise((r) => setTimeout(r, 1500))

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader"],
})
const context = await browser.newContext({
  viewport: { width: 1400, height: 900 },
  recordVideo: { dir: outDir, size: { width: 1400, height: 900 } },
})
const page = await context.newPage()
const logs = []
page.on("console", (msg) => logs.push(`${msg.type()}: ${msg.text()}`))
page.on("pageerror", (err) => logs.push(`pageerror: ${err.message}`))

const url = `http://127.0.0.1:${port}/`
await page.goto(url, { waitUntil: "networkidle" })
await page.waitForTimeout(8000)
await page.screenshot({ path: path.join(outDir, "esp32sim-boot-initial.png"), fullPage: true })

const serial = await page.locator("pre").innerText()
if (!/hello|boot|ESP|UART|ROM/i.test(serial)) {
  console.warn("Serial may be empty; continuing capture")
}

await page.screenshot({ path: path.join(outDir, "esp32sim-serial-gpio.png"), fullPage: true })

await page.getByRole("button", { name: "ESP32-C6 energy scanner" }).click()
await page.waitForTimeout(12000)
await page.screenshot({ path: path.join(outDir, "esp32sim-preset-c6-energy.png"), fullPage: true })

await context.close()
await browser.close()
const video = page.video()
if (video) {
  const tmp = await video.path()
  const dest = path.join(outDir, "esp32sim-board-lab-demo.webm")
  await import("node:fs/promises").then((fs) => fs.rename(tmp, dest).catch(() => fs.copyFile(tmp, dest)))
}
preview.kill("SIGTERM")

const logPath = path.join(outDir, "esp32sim-console-log.txt")
await import("node:fs/promises").then((fs) => fs.writeFile(logPath, logs.join("\n") + "\n"))
console.log("Capture complete:", outDir)