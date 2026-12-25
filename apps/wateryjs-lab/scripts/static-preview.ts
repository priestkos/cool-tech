import path from 'node:path'

const PORT = Number(process.env.WATERY_PORT ?? 5312)
if (!Number.isFinite(PORT)) throw new Error('invalid WATERY_PORT')
const PREFIX = '/apps/wateryjs-lab'
const root = path.join(import.meta.dir, '../dist')

function resolvePath(urlPath: string): string {
  let p = urlPath
  if (p.startsWith(PREFIX)) p = p.slice(PREFIX.length) || '/'
  if (p === '/') p = '/index.html'
  const filePath = path.normalize(path.join(root, p.replace(/^\//, '')))
  if (!filePath.startsWith(root)) return 'index.html'
  return p.replace(/^\//, '') || 'index.html'
}

Bun.serve({
  port: PORT,
  hostname: '127.0.0.1',
  async fetch(req) {
    const rel = resolvePath(new URL(req.url).pathname)
    let file = Bun.file(path.join(root, rel))
    if (!(await file.exists())) file = Bun.file(path.join(root, 'index.html'))
    return new Response(file)
  },
})

console.log(`static preview ${PREFIX} on http://127.0.0.1:${PORT}${PREFIX}/`)