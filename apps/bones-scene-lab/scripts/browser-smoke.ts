import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import { chromiumExecutable, softwareGpuChromiumArgs } from './software-chromium-args.ts'

const PORT = process.env.BONES_LAB_PORT ?? '5321'
const base = `http://127.0.0.1:${PORT}/`
const origin = new URL(base).origin
const artifacts = '/opt/cursor/artifacts'
mkdirSync(artifacts, { recursive: true })

function meanLuminance(file: string): number {
  const script = path.join(import.meta.dir, 'png-mean-luminance.mjs')
  const r = spawnSync(process.execPath, [script, file], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(r.stderr || 'luminance failed')
  return Number.parseFloat(r.stdout.trim())
}

async function waitForOk(url: string) {
  for (let i = 0; i < 90; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* retry */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function waitForBonesFrame(page: import('playwright').Page) {
  const deadline = Date.now() + 360_000
  while (Date.now() < deadline) {
    const st = await page.evaluate(() => {
      const win = document.querySelector('iframe')?.contentWindow as
        | (Window & { bones?: { frames?: number } })
        | undefined
      const err = win?.document?.getElementById('m')?.textContent ?? ''
      return { frames: win?.bones?.frames ?? 0, err: err.slice(0, 120) }
    })
    if (st.frames > 10 && !st.err) return
    if (st.err && /could not be loaded|GPU was reset|no graphics/i.test(st.err)) {
      throw new Error(`Bones failed to start: ${st.err}`)
    }
    await Bun.sleep(4000)
  }
  throw new Error('Timed out waiting for Bones frames (>10)')
}

async function smoke(name: string, width: number, height: number) {
  const browser = await chromium.launch({
    executablePath: chromiumExecutable,
    headless: true,
    args: softwareGpuChromiumArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  page.setDefaultTimeout(300_000)
  const externals: string[] = []
  page.on('request', (req) => {
    const u = req.url()
    if (u.startsWith('data:') || u.startsWith('blob:')) return
    try {
      if (new URL(u).origin === origin) return
    } catch {
      /* ignore */
    }
    externals.push(u)
  })

  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await page.locator('iframe').waitFor({ timeout: 60_000 })
  await page.getByTestId('bones-lab-shell').waitFor({ timeout: 60_000 })
  await waitForBonesFrame(page)
  await page.waitForTimeout(3000)

  const shot = path.join(artifacts, `bones-scene-lab-smoke-${name}.png`)
  await page.screenshot({ path: shot, timeout: 90_000, animations: 'disabled' })
  const lum = meanLuminance(shot)
  if (lum < 6) throw new Error(`iframe too dark at ${name}: luminance ${lum}`)

  await browser.close()
  if (externals.length > 0) throw new Error(`external requests: ${externals.join(', ')}`)
  console.log(JSON.stringify({ name, shot, lum, externals: 0 }, null, 2))
}

const cwd = `${import.meta.dir}/..`
const built = spawnSync('bun', ['run', 'build'], { cwd, stdio: 'inherit' })
if (built.status !== 0) process.exit(built.status ?? 1)

const vite = Bun.spawn(
  ['bun', 'run', 'vite', 'preview', '--port', PORT, '--host', '127.0.0.1', '--strictPort'],
  { cwd, stdout: 'ignore', stderr: 'inherit' },
)

try {
  await waitForOk(base)
  await smoke('desktop', 1440, 900)
} finally {
  vite.kill()
}