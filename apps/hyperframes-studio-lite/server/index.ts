import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getCapabilities } from './capabilities'
import { getRenderJob, startRender } from './render-manager'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.HYPERFRAMES_API_PORT ?? 3847)
const gsapPath = path.join(root, 'node_modules/gsap/dist/gsap.min.js')
const token = crypto.randomUUID() + crypto.randomUUID()
const MAX_BODY_BYTES = 2 * 1024 * 1024
let activeWrites = 0

function validHost(host: string) {
  try {
    const parsed = new URL(`http://${host}`)
    return parsed.host === host && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
  } catch { return false }
}

async function readBody(req: Request): Promise<Uint8Array | null> {
  const reader = req.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let length = 0
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; void reader.cancel().catch(() => {}) }, 30_000)
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > MAX_BODY_BYTES) { await reader.cancel().catch(() => {}); return null }
      chunks.push(value)
    }
  } finally { clearTimeout(timer); reader.releaseLock() }
  if (timedOut) return null
  const data = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength }
  return data
}

export async function handleRequest(req: Request) {
    const host = req.headers.get('host') ?? ''
    const origin = req.headers.get('origin')
    if (!validHost(host) || (origin !== null && origin !== `http://${host}`)) return Response.json({ error: 'Forbidden' }, { status: 403 })
    const url = new URL(req.url)
    if (url.pathname === '/api/token' && req.method === 'GET') return Response.json({ token }, { headers: { 'cache-control': 'no-store' } })
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      if (req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return Response.json({ error: 'Expected application/json' }, { status: 415 })
      if (req.headers.get('x-lab-token') !== token) return Response.json({ error: 'Forbidden' }, { status: 403 })
      if (activeWrites >= 4) return Response.json({ error: 'Busy' }, { status: 429 })
      activeWrites++
      try {
        const body = await readBody(req)
        if (!body) return Response.json({ error: 'Request too large or timed out' }, { status: 413 })
        return await dispatchRequest(new Request(req.url, { method: req.method, headers: req.headers, body: Uint8Array.from(body) }))
      } finally { activeWrites-- }
    }
    return dispatchRequest(req)
}

async function dispatchRequest(req: Request) {
    const url = new URL(req.url)

    if (url.pathname === '/vendor/gsap.min.js') {
      const file = Bun.file(gsapPath)
      if (!(await file.exists())) {
        return new Response('GSAP not installed', { status: 404 })
      }
      return new Response(file, {
        headers: {
          'Content-Type': 'application/javascript',
          'Cache-Control': 'public, max-age=3600',
        },
      })
    }

    if (url.pathname === '/api/capabilities' && req.method === 'GET') {
      const caps = await getCapabilities()
      return Response.json(caps)
    }

    if (url.pathname === '/api/render' && req.method === 'POST') {
      let body: { html?: string }
      try {
        body = (await req.json()) as { html?: string }
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
      }
      if (!body || !body.html || typeof body.html !== 'string') {
        return Response.json({ error: 'Missing html field' }, { status: 400 })
      }
      const result = await startRender(body.html)
      if (!result.ok) {
        return Response.json({ error: result.message }, { status: 409 })
      }
      return Response.json({ id: result.id })
    }

    const renderMatch = /^\/api\/render\/([^/]+)$/.exec(url.pathname)
    if (renderMatch && req.method === 'GET') {
      const job = getRenderJob(renderMatch[1])
      if (!job) {
        return Response.json({ error: 'Unknown render id' }, { status: 404 })
      }
      return Response.json({
        id: job.id,
        status: job.status,
        logTail: job.logTail,
        error: job.error,
      })
    }

    const videoMatch = /^\/api\/render\/([^/]+)\/video$/.exec(url.pathname)
    if (videoMatch && req.method === 'GET') {
      const job = getRenderJob(videoMatch[1])
      if (!job) {
        return new Response('Not found', { status: 404 })
      }
      if (job.status !== 'done') {
        return new Response('Render not ready', { status: 409 })
      }
      const file = Bun.file(job.outputPath)
      if (!(await file.exists())) {
        return new Response('Missing output file', { status: 404 })
      }
      return new Response(file, {
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Disposition': `inline; filename="composition-${job.id}.mp4"`,
        },
      })
    }

    return new Response('Not found', { status: 404 })
}

if (import.meta.main) {
  const server = Bun.serve({ hostname: '127.0.0.1', port, fetch: handleRequest })
  console.log(`[hyperframes-studio-lite] API on http://localhost:${server.port}`)
}
