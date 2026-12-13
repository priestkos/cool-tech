import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { loadArchitectureDelta } from './delta-bridge.ts'
import { validateAndRender } from './archify-service.ts'
import { fixturePath, fixturesDir } from './paths.ts'

const deltaModule = await loadArchitectureDelta()

const port = Number(process.env.ARCHIFY_MAP_LAB_API_PORT ?? '3955')
const MAX_BODY_BYTES = 600 * 1024

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function listFixtures() {
  if (!existsSync(fixturesDir)) return []
  return readdirSync(fixturesDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((filename) => {
      const raw = readFileSync(path.join(fixturesDir, filename), 'utf8')
      let title = filename
      try {
        const doc = JSON.parse(raw) as { meta?: { title?: string } }
        title = doc.meta?.title ?? title
      } catch {
        /* keep filename */
      }
      return { id: filename, title, deltaPair: filename.includes('checkout-platform') }
    })
}

Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(req) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    const url = new URL(req.url)

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return json({ ok: true, archify: 'v3.3.5' })
    }

    if (url.pathname === '/api/fixtures' && req.method === 'GET') {
      return json({ fixtures: listFixtures() })
    }

    if (url.pathname.startsWith('/api/fixtures/') && req.method === 'GET') {
      const id = decodeURIComponent(url.pathname.slice('/api/fixtures/'.length))
      const resolved = fixturePath(id)
      if (!resolved || !existsSync(resolved)) {
        return json({ error: 'Fixture not found' }, 404)
      }
      const source = readFileSync(resolved, 'utf8')
      return json({ id, source })
    }

    if (url.pathname === '/api/validate-render' && req.method === 'POST') {
      const contentLength = req.headers.get('content-length')
      if (contentLength && Number.parseInt(contentLength, 10) > MAX_BODY_BYTES) {
        return json({ error: 'Request body too large' }, 413)
      }
      let body: { source?: string }
      try {
        body = await req.json()
      } catch {
        return json({ error: 'Invalid JSON body' }, 400)
      }
      if (typeof body.source !== 'string') {
        return json({ error: 'source must be a string' }, 400)
      }
      const result = await validateAndRender(body.source)
      return json(result, result.ok ? 200 : 422)
    }

    if (url.pathname === '/api/architecture-delta' && req.method === 'POST') {
      const contentLength = req.headers.get('content-length')
      if (contentLength && Number.parseInt(contentLength, 10) > MAX_BODY_BYTES) {
        return json({ error: 'Request body too large' }, 413)
      }
      let body: { base?: string; head?: string }
      try {
        body = await req.json()
      } catch {
        return json({ error: 'Invalid JSON body' }, 400)
      }
      if (typeof body.base !== 'string' || typeof body.head !== 'string') {
        return json({ error: 'base and head must be JSON strings' }, 400)
      }
      try {
        const base = JSON.parse(body.base)
        const head = JSON.parse(body.head)
        const receipt = deltaModule.compareArchitecture(base, head)
        const rows = deltaModule.architectureDeltaChangeRows(receipt)
        return json({ ok: true, receipt, rows })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Delta comparison failed'
        return json({ ok: false, error: message }, 422)
      }
    }

    return json({ error: 'Not found' }, 404)
  },
})

console.log(`[archify-map-lab] API on http://127.0.0.1:${port}`)