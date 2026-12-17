#!/usr/bin/env node
/**
 * Download pinned Evangelion UI registry JSON items, verify SHA-256, and write
 * file payloads under vendor/evangelion/.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const vendorRoot = path.join(root, 'vendor/evangelion')
const hashes = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'registry-hashes.json'), 'utf8'),
)

const BASE = 'https://www.ff.bio/r'

/** Registry items we vendor (eva-all closure + eva-ui; excludes eva-post). */
const SEED_ITEMS = new Set(Object.keys(hashes))
SEED_ITEMS.delete('eva-all')

async function fetchRegistry(name) {
  const url = `${BASE}/${name}.json`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
  const body = Buffer.from(await res.arrayBuffer())
  const hash = crypto.createHash('sha256').update(body).digest('hex')
  const expected = hashes[name]
  if (!expected) throw new Error(`${name}: no expected hash in registry-hashes.json`)
  if (hash !== expected) {
    throw new Error(`${name}: SHA-256 mismatch expected ${expected} got ${hash}`)
  }
  return JSON.parse(body.toString('utf8'))
}

function collectDeps(item) {
  const out = new Set()
  for (const dep of item.registryDependencies ?? []) {
    const m = /\/([^/]+)\.json$/.exec(dep)
    if (m) out.add(m[1])
  }
  return out
}

async function resolveClosure() {
  const queue = ['eva-all']
  const seen = new Set()
  const items = new Map()

  while (queue.length) {
    const name = queue.shift()
    if (seen.has(name)) continue
    seen.add(name)
    const item = await fetchRegistry(name)
    items.set(name, item)
    for (const dep of collectDeps(item)) {
      if (dep === 'eva-post') continue
      queue.push(dep)
    }
  }
  return items
}

function writeFiles(items) {
  const written = new Set()
  const manifest = []

  for (const [registryName, item] of items) {
    if (registryName === 'eva-all') continue
    for (const file of item.files ?? []) {
      const rel = file.path ?? file.target?.replace(/^@/, '')
      if (!rel || !file.content) continue
      const outPath = path.join(vendorRoot, rel)
      fs.mkdirSync(path.dirname(outPath), { recursive: true })
      fs.writeFileSync(outPath, file.content, 'utf8')
      written.add(rel)
      manifest.push({
        registry: registryName,
        path: rel,
        sha256: crypto.createHash('sha256').update(file.content).digest('hex'),
      })
    }
  }

  fs.mkdirSync(path.join(root, 'vendor'), { recursive: true })
  fs.writeFileSync(
    path.join(vendorRoot, 'vendor-manifest.json'),
    JSON.stringify({ vendoredAt: new Date().toISOString(), files: manifest }, null, 2),
  )
  return { written: [...written], manifest }
}

const items = await resolveClosure()
const { written } = writeFiles(items)
console.log(`Vendored ${written.length} files from ${items.size - 1} registry items.`)