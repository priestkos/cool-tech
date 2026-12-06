import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire(process.env.PLAYWRIGHT_PACKAGE)
const { chromium } = require('playwright')
const base = '/cool-tech/openvector-trace-lab/'
const root = path.resolve('dist')
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.jpeg':'image/jpeg', '.wasm':'application/wasm' }
const server = createServer(async (req,res) => {
 const url = new URL(req.url,'http://127.0.0.1')
 if (!url.pathname.startsWith(base)) {res.writeHead(404).end();return}
 const rel = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html'
 const file = path.resolve(root, rel.endsWith('/') ? rel+'index.html' : rel)
 if (!file.startsWith(root+path.sep)) {res.writeHead(403).end();return}
 try { const data=await readFile(file); res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'});res.end(data)} catch {res.writeHead(404).end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const origin=`http://127.0.0.1:${server.address().port}`
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:[...(process.getuid?.()===0?['--no-sandbox']:[]),'--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 const page=await browser.newPage(); const bad=[]
 page.on('response',r=>{if(r.status()>=400)bad.push(`${r.status()} ${r.url()}`)})
 page.on('requestfailed',r=>bad.push(`failed ${r.url()}`))
 page.on('pageerror',e=>bad.push(`error ${e.message}`))
 await page.goto(origin+base,{waitUntil:'domcontentloaded',timeout:45000})
 const iframe=page.locator('iframe[title="OpenVector v0.1.6 editor"]')
 await iframe.waitFor({state:'visible',timeout:45000})
 const src=await iframe.getAttribute('src')
 assert.ok(src.startsWith(base+'app/'),`editor path is ${src}`)
 await page.waitForFunction(prefix => Array.from(document.querySelectorAll('iframe')).some(f => f.contentWindow?.location.href.startsWith(prefix)), origin + base + 'app/', {timeout:45000})
 const editorResponse=await page.request.get(origin+base+'app/')
 assert.equal(editorResponse.status(),200); assert.match(await editorResponse.text(),/<title>OpenVector editor<\/title>/)
 const seen = new Set()
 page.on('response', r=>seen.add(r.url()))
 for (const name of ['browser-session-logo.png','browser-session-logo.jpeg','recent30-artwork.png','openvector-logo.png','sample.png']) {
   const response=await page.request.get(origin+base+'fixtures/'+name)
   assert.equal(response.status(),200, name); assert.match(response.headers()['content-type'],/^image\//)
 }
 await page.getByRole('button',{name:'Browser session PNG'}).click({timeout:45000})
 await page.waitForResponse(r => r.url() === origin+base+'fixtures/browser-session-logo.png' && r.status() === 200, { timeout: 10000 }).catch(error => { if (!seen.has(origin+base+'fixtures/browser-session-logo.png')) throw error })
 assert.ok(seen.has(origin+base+'fixtures/browser-session-logo.png'), 'clicked fixture fetched from the app base')
 await page.waitForTimeout(3000)
 assert.deepEqual(bad,[])
 console.log('editor iframe and fixtures served under prefix; no failed browser requests')
} finally { await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r)) }
