import { chromium, type Page } from "playwright"

const PORT = process.env.FLINT_CHART_LAB_PORT ?? "4319"
const base = `http://127.0.0.1:${PORT}`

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

function track(page: Page) {
  const externals: string[] = []
  const pageErrors: string[] = []
  const consoleErrors: string[] = []
  page.on("request", (req) => {
    const u = req.url()
    if (!u.startsWith(base) && !u.startsWith("data:") && !u.startsWith("blob:")) {
      externals.push(u)
    }
  })
  page.on("pageerror", (err) => pageErrors.push(String(err)))
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text())
  })
  return { externals, pageErrors, consoleErrors }
}

async function waitCharts(page: Page) {
  for (const target of ["vegalite", "echarts", "chartjs"]) {
    await page.locator(`[data-testid="chart-mount-${target}"] canvas, [data-testid="chart-mount-${target}"] svg`).first().waitFor({
      state: "visible",
      timeout: 60_000,
    })
  }
}

async function main() {
  const preview = Bun.spawn(
    ["bun", "run", "vite", "preview", "--port", PORT, "--host", "127.0.0.1", "--strictPort"],
    {
      cwd: `${import.meta.dir}/..`,
      stdout: "ignore",
      stderr: "inherit",
    },
  )

  try {
    await waitForOk(base)
    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const { externals, pageErrors, consoleErrors } = track(page)
    await page.goto(base, { waitUntil: "networkidle", timeout: 120_000 })
    await page.getByRole("heading", { name: "Flint Chart Semantic Lab" }).waitFor()

    await waitCharts(page)
    await page.screenshot({
      path: "/opt/cursor/artifacts/flint-chart-lab-three-renderers.png",
      fullPage: true,
    })

    await page.getByRole("combobox", { name: "Sample dataset" }).click()
    await page.getByRole("option", { name: "Site visits over months" }).click()
    await waitCharts(page)

    await page.getByTestId("agent-prompt").fill("Apply the Economist theme")
    await page.getByTestId("agent-run").click()
    await page.getByTestId("agent-message").waitFor()
    await waitCharts(page)

    await page.getByRole("tab", { name: "Spec diff" }).click()
    await page.getByTestId("spec-diff").waitFor()

    await page.getByRole("tab", { name: "Compiled output" }).click()
    const inspector = await page.getByTestId("inspector-json").innerText()
    if (!inspector.includes('"mark"') && !inspector.includes('"series"') && !inspector.includes('"datasets"')) {
      throw new Error("inspector JSON missing expected compiled output keys")
    }

    if (externals.length) {
      throw new Error(`unexpected network: ${externals.slice(0, 3).join(", ")}`)
    }
    if (pageErrors.length) {
      throw new Error(`page errors: ${pageErrors.join(" | ")}`)
    }
    if (consoleErrors.length) {
      throw new Error(`console errors: ${consoleErrors.join(" | ")}`)
    }

    await browser.close()
    console.log("browser smoke ok")
  } finally {
    preview.kill()
  }
}

await main()