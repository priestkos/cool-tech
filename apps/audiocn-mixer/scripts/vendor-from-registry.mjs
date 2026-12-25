#!/usr/bin/env node
/**
 * Materialize audiocn registry JSON (built from pinned upstream) into src/.
 * Resolves the dependency closure from demo seeds and writes file payloads.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const registryDir = process.env.AUDIOCN_REGISTRY_DIR ?? '/tmp/audiocn-r'

const SEEDS = [
  'mixer',
  'channel-strip',
  'fader',
  'level-meter',
  'lcd-display',
  'lcd-meter',
  'channel-toggle',
  'pan-control',
  'db-readout',
  'clip-indicator',
  'use-mixer',
  'use-web-audio-mixer',
  'use-audio-analyser',
  'use-microphone',
  'use-audio-context',
]

function loadItem(name) {
  const file = path.join(registryDir, `${name}.json`)
  if (!fs.existsSync(file)) throw new Error(`Missing registry item: ${name}`)
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function depNames(item) {
  const out = []
  for (const dep of item.registryDependencies ?? []) {
    const m = /^@audiocn\/(.+)$/.exec(dep)
    if (m) out.push(m[1])
  }
  return out
}

function resolveClosure() {
  const queue = [...SEEDS]
  const seen = new Set()
  const items = new Map()
  while (queue.length) {
    const name = queue.shift()
    if (seen.has(name)) continue
    seen.add(name)
    const item = loadItem(name)
    items.set(name, item)
    for (const d of depNames(item)) queue.push(d)
  }
  return items
}

/** Registry paths map to `src/<path>`. */
function targetPath(registryPath) {
  return path.join(root, 'src', registryPath)
}

const items = resolveClosure()
const written = new Set()

for (const [, item] of items) {
  for (const file of item.files ?? []) {
    if (!file.content || !file.path) continue
    const out = targetPath(file.path)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, file.content, 'utf8')
    written.add(file.path)
  }
}

const manifest = {
  vendoredAt: new Date().toISOString(),
  registryDir,
  upstreamCommit: '92aabca7b23bb3f44edb276080dbbf9e9874e948',
  items: [...items.keys()].sort(),
  files: [...written].sort(),
}
fs.writeFileSync(
  path.join(root, 'vendor-registry-manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
)
console.log(`Vendored ${written.size} files from ${items.size} registry items.`)