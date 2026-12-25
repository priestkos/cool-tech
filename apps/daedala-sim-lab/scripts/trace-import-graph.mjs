#!/usr/bin/env node
// Collect reachable vendor JS modules from lab runtime and pack bake/web entrypoints.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendorSrc = path.join(root, 'vendor/daedala/src')
const daedalaPkg = path.join(root, 'vendor/daedala/package.json')
const exportsMap = JSON.parse(fs.readFileSync(daedalaPkg, 'utf8')).exports

const entries = [
  path.join(root, 'src/main.tsx'),
  path.join(root, 'src/daedala-shell/shell.js'),
  path.join(root, 'vite.config.ts'),
  ...['hello', 'growth', 'destruction', 'erosion'].flatMap((p) => [
    path.join(root, `packs/${p}/web/src/main.js`),
    path.join(root, `packs/${p}/bake.mjs`),
    ...globDir(path.join(root, `packs/${p}/web/src/scenes`), /\.js$/),
    ...globDir(path.join(root, `packs/${p}/web/src`), /^[^/]+\.js$/),
    ...globDir(path.join(root, `packs/${p}/scenes`), /\.ts$/),
  ]),
]

function globDir(dir, re) {
  if (!fs.existsSync(dir)) return []
  const out = []
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    if (fs.statSync(p).isDirectory()) out.push(...globDir(p, re))
    else if (re.test(name)) out.push(p)
  }
  return out
}

function resolveDaedala(spec) {
  if (spec === 'daedala' || spec === 'daedala/') return path.join(vendorSrc, 'index.js')
  if (spec.startsWith('daedala/')) {
    const sub = spec.slice('daedala/'.length)
    const key = `./${sub}`
    if (exportsMap[key]) {
      const t = exportsMap[key]
      const d = typeof t === 'string' ? t : t.default
      return path.join(root, 'vendor/daedala', d.replace(/^\.\//, ''))
    }
    const direct = path.join(vendorSrc, sub + (sub.endsWith('.js') ? '' : '.js'))
    if (fs.existsSync(direct)) return direct
  }
  return null
}

function resolveFile(from, spec) {
  if (spec.startsWith('node:') || spec === 'three' || spec.startsWith('three/')) return null
  if (spec.startsWith('daedala')) return resolveDaedala(spec)
  if (spec.startsWith('daedala:')) return null
  if (!spec.startsWith('.') && !spec.startsWith('/')) return null
  const base = path.resolve(path.dirname(from), spec)
  const candidates = [
    base,
    base + '.js',
    base + '.ts',
    base + '.tsx',
    path.join(base, 'index.js'),
  ]
  for (const c of candidates) if (fs.existsSync(c)) return c
  return null
}

const IMPORT_RE =
  /\bfrom\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g

const seen = new Set()
const queue = [...entries.filter((e) => fs.existsSync(e))]

while (queue.length) {
  const file = queue.pop()
  if (seen.has(file)) continue
  seen.add(file)
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    continue
  }
  for (const m of text.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2] || m[3]
    if (!spec || spec.includes('?')) continue
    const resolved = resolveFile(file, spec)
    if (resolved && !seen.has(resolved)) queue.push(resolved)
  }
}

const vendorJs = []
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    if (fs.statSync(p).isDirectory()) walk(p)
    else if (name.endsWith('.js')) vendorJs.push(p)
  }
}
walk(vendorSrc)

// Runtime loads (register(), Worker URLs) that static import tracing misses.
const WORKER_URL_RE = /new Worker\(new URL\(['"]([^'"]+)['"]/g
for (const file of [...seen]) {
  if (!file.startsWith(vendorSrc)) continue
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    continue
  }
  for (const m of text.matchAll(WORKER_URL_RE)) {
    const resolved = path.resolve(path.dirname(file), m[1])
    if (fs.existsSync(resolved) && !seen.has(resolved)) {
      seen.add(resolved)
      queue.push(resolved)
    }
  }
}
const loaderHooks = path.join(vendorSrc, 'host/loader-hooks.js')
if (fs.existsSync(loaderHooks) && !seen.has(loaderHooks)) queue.push(loaderHooks)

while (queue.length) {
  const file = queue.pop()
  if (seen.has(file)) continue
  seen.add(file)
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    continue
  }
  for (const m of text.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2] || m[3]
    if (!spec || spec.includes('?')) continue
    const resolved = resolveFile(file, spec)
    if (resolved && !seen.has(resolved)) queue.push(resolved)
  }
}

const reachable = [...seen].filter((f) => f.startsWith(vendorSrc))
const unreachable = vendorJs.filter((f) => !reachable.includes(f))

console.log('entries', entries.filter((e) => fs.existsSync(e)).length)
console.log('reachable vendor', reachable.length)
console.log('unreachable vendor', unreachable.length)
if (process.argv.includes('--list-unreachable')) {
  unreachable.sort().forEach((f) => console.log(path.relative(root, f)))
}