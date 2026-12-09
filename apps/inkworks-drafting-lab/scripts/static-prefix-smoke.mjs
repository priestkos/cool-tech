import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const base = '/cool-tech/inkworks-drafting-lab/'
const root = path.resolve('dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  if (!url.pathname.startsWith(base)) { res.writeHead(404).end(); return }
  const rel = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html'
  const file = path.resolve(root, rel)
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return }
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data) }
  catch { res.writeHead(404).end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: [...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const page = await browser.newPage()
  const bad = []
  page.on('response', r => { console.log('response', r.status(), r.url()); if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`) })
  page.on('console', m => console.log('console', m.type(), m.text()))
  page.on('requestfailed', r => bad.push(`failed ${r.url()}`))
  page.on('pageerror', e => bad.push(`pageerror ${e.message}`))
  await page.goto(origin + base, { waitUntil: 'networkidle', timeout: 30000 })
  const frame = page.frameLocator('iframe[title="Inkworks interactive drafting sheet"]')
  try {
    await frame.locator('#stage canvas').waitFor({ state: 'visible', timeout: 60000 })
  } catch (error) {
    console.error('requests/errors:', bad, 'frames:', page.frames().map(f => f.url()))
    throw error
  }
  assert.ok(page.frames().some(f => f.url().startsWith(origin + base + 'inkworks-kit/index.html?')))
  assert.deepEqual(bad, [])
  console.log('static prefix iframe and canvas loaded; no failed requests')
} finally { console.log('closing browser'); await browser?.close(); console.log('closing server'); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); console.log('closed') }
