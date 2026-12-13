import { chromium } from 'playwright'

const base = process.env.LAB_URL ?? 'http://127.0.0.1:5173'

async function smokeViewport(width: number, height: number, name: string) {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120_000 })
  await page.getByTestId('validation-badge').waitFor({ timeout: 120_000 })
  await page.waitForTimeout(3_000)

  const badge = await page.getByTestId('validation-badge').textContent()
  const frame = page.getByTestId('diagram-frame')
  await frame.waitFor({ state: 'visible', timeout: 60_000 })

  await page.getByTestId('fixture-select').selectOption('web-app.architecture.json')
  await page.waitForTimeout(4_000)

  const editor = page.getByTestId('json-editor')
  const source = await editor.inputValue()
  const broken = source.replace('"diagram_type": "architecture"', '"diagram_type": "not-valid"')
  await editor.fill(broken)
  await page.waitForTimeout(2_000)
  await page.getByTestId('repair-receipt').waitFor({ timeout: 60_000 })

  await editor.fill(source)
  await page.waitForTimeout(4_000)
  await page.getByTestId('validation-ok').waitFor({ timeout: 60_000 })

  await page.getByTestId('delta-button').click()
  await page.getByTestId('delta-panel').waitFor({ timeout: 30_000 })

  const chip = page.getByTestId('component-trace').locator('button').first()
  await chip.click()
  await page.waitForTimeout(500)

  const shot = `/opt/cursor/artifacts/archify-map-lab-${name}.png`
  await page.screenshot({ path: shot, fullPage: true })
  console.log(JSON.stringify({ viewport: name, badge, shot }, null, 2))
  await browser.close()

  if (!badge?.includes('Pass')) throw new Error(`Expected pass badge at ${name}, got ${badge}`)
}

await smokeViewport(1440, 900, 'desktop')
await smokeViewport(390, 844, 'mobile')