import { expect, test } from 'bun:test'
import { handleRequest } from './index'
import { startRender } from './render-manager'

const url = 'http://127.0.0.1:3847/api/render'
const host = '127.0.0.1:3847'
test('refuses a cross-site POST before validation or render', async () => {
  const res = await handleRequest(new Request(url, { method: 'POST', headers: { host, origin: 'https://evil.example', 'content-type': 'text/plain' }, body: '{}' }))
  expect(res.status).toBe(403)
})
test('refuses oversized streaming JSON before parsing', async () => {
  let count = 0
  const stream = new ReadableStream({ pull(c) { if (++count > 5) c.close(); else c.enqueue(new Uint8Array(1024 * 1024)) } })
  const auth = await handleRequest(new Request('http://127.0.0.1:3847/api/token', { headers: { host } }))
  const { token } = await auth.json() as { token: string }
  const res = await handleRequest(new Request(url, { method: 'POST', headers: { host, 'content-type': 'application/json', 'x-lab-token': token }, body: stream }))
  expect(res.status).toBe(413)
})

test('rejects forged Host, unmatched Origin, text/plain and missing token', async () => {
  const post = (headers: Record<string, string>) => handleRequest(new Request(url, { method: 'POST', headers, body: '{}' }))
  expect((await post({ host: 'evil.example', 'content-type': 'application/json' })).status).toBe(403)
  expect((await post({ host, origin: 'http://localhost:9000', 'content-type': 'application/json' })).status).toBe(403)
  expect((await post({ host, 'content-type': 'text/plain' })).status).toBe(415)
  expect((await post({ host, 'content-type': 'application/json' })).status).toBe(403)
  const auth = await handleRequest(new Request('http://127.0.0.1:3847/api/token', { headers: { host } }))
  const { token } = await auth.json() as { token: string }
  expect((await post({ host, origin: 'http://127.0.0.1:3847', 'content-type': 'application/json', 'x-lab-token': token })).status).toBe(400)
})

test('simultaneous starts cannot race the single render limit', async () => {
  const results = await Promise.all(Array.from({ length: 5 }, () => startRender('<html></html>')))
  expect(results.filter((result) => result.ok)).toHaveLength(1)
}, 120000)
