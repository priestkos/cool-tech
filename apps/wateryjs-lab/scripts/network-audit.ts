import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { chromiumExecutable, webgl2SwiftShaderArgs } from './software-chromium-args.ts'

const PORT = String(5400 + Math.floor(Math.random() * 200))
process.env.WATERY_PORT = PORT
const origin = `http://127.0.0.1:${PORT}/apps/wateryjs-lab/`
const GL = 'gl=1&q=1'
const docsDir = path.join(import.meta.dir, '../docs')

const scenes = [
  `index.html?${GL}`,
  `index.html?scene=rapids&${GL}`,
  `index.html?scene=falls&${GL}`,
  `index.html?scene=lake&${GL}`,
  `index.html?scene=lake&view=snell&env=original&${GL}`,
  `index.html?scene=rain&${GL}`,
  `index.html?scene=shore&${GL}`,
  `index.html?scene=shore&study=barrel&view=ride&${GL}`,
  `index.html?study=swash&view=reef&q=2&env=original&${GL}`,
  `index.html?study=lagoon&view=coral&q=2&env=original&${GL}`,
  `index.html?study=lagoon&view=garden&q=2&${GL}`,
  `index.html?study=lagoon&view=meadow&${GL}`,
  `index.html?study=mangrove&${GL}`,
  `index.html?study=swell&${GL}`,
  `index.html?study=skiff&${GL}`,
  `index.html?study=offshore&${GL}`,
  `index.html?study=connected&${GL}`,
  `index.html?study=freeze&${GL}`,
  `index.html?study=icicles&${GL}`,
  `index.html?study=glacier&${GL}`,
  `index.html?study=pack&${GL}`,
  `index.html?scene=falls&study=frost&${GL}`,
  `examples/lab.html?${GL}`,
]

async function waitReady(page: import('playwright').Page, ms = 300_000) {
  await page.waitForFunction(
    () => {
      const status = document.getElementById('status')
      const canvas = document.querySelector('canvas')
      const load = document.getElementById('load')
      const sOk = !status || status.hidden || getComputedStyle(status).display === 'none'
      const lOk = !load || load.hidden || getComputedStyle(load).display === 'none'
      return sOk && lOk && canvas && (canvas as HTMLCanvasElement).width > 100
    },
    undefined,
    { timeout: ms },
  )
}

const preview = Bun.spawn(['bun', 'run', 'scripts/static-preview.ts'], {
  cwd: `${import.meta.dir}/..`,
  env: { ...process.env, WATERY_PORT: PORT },
  stderr: 'inherit',
})
await Bun.sleep(1500)

const browser = await chromium.launch({ executablePath: chromiumExecutable, args: webgl2SwiftShaderArgs() })
const results: unknown[] = []

for (const rel of scenes) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const bad: string[] = []
  const assets = new Set<string>()
  page.on('response', (r) => {
    if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`)
    if (r.url().includes('.bin') || r.url().includes('sound-dsp')) assets.add(r.url())
  })
  page.on('pageerror', (e) => bad.push(`pageerror:${e.message}`))
  try {
    await page.goto(`${origin}${rel}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await waitReady(page, rel.includes('q=2') ? 360_000 : 300_000)
    if (rel.startsWith('index.html?scene=') && !rel.includes('study=')) {
      await page.locator('#sound').click({ timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(1500)
    }
  } catch (e) {
    bad.push(String(e))
  }
  results.push({ scene: rel, bad, meshOrSound: [...assets] })
  await page.close()
}

await browser.close()
preview.kill()

fs.mkdirSync(docsDir, { recursive: true })
fs.writeFileSync(path.join(docsDir, 'network-audit.json'), `${JSON.stringify(results, null, 2)}\n`)
const failed = results.filter((r) => (r as { bad: string[] }).bad.length)
console.log(JSON.stringify({ scenes: scenes.length, failed: failed.length }))
if (failed.length) process.exit(1)