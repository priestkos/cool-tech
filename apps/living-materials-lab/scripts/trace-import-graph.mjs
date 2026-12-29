#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendorRoot = path.join(root, 'vendor/living-materials')
const vendorSrc = path.join(vendorRoot, 'src')
const exportsMap = JSON.parse(fs.readFileSync(path.join(vendorRoot, 'package.json'), 'utf8')).exports

const MATERIAL_MODULES = [
  'materials/scales.js',
  'materials/solid.js',
  'materials/crystal.js',
  'materials/liquid.js',
  'materials/strands.js',
  'materials/feathers.js',
  'materials/wings.js',
  'materials/gem.js',
  'export/surface.js',
]

const RUNTIME_ALWAYS = [
  path.join(vendorSrc, 'forms/worker.js'),
  path.join(vendorSrc, 'index.d.ts'),
]

const entries = [
  ...globDir(path.join(root, 'src'), /\.(tsx?|jsx?)$/),
  path.join(vendorSrc, 'index.js'),
  ...MATERIAL_MODULES.map((rel) => path.join(vendorSrc, rel)),
  ...RUNTIME_ALWAYS,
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

function resolveLiving(spec) {
  if (spec === 'living-materials' || spec === 'living-materials/') {
    return path.join(vendorSrc, 'index.js')
  }
  if (spec.startsWith('living-materials/')) {
    const sub = spec.slice('living-materials/'.length)
    const key = `./${sub}`
    if (exportsMap[key]) {
      const t = exportsMap[key]
      const d = typeof t === 'string' ? t : t.import ?? t.default
      return path.join(vendorRoot, d.replace(/^\.\//, ''))
    }
    const direct = path.join(vendorSrc, sub.endsWith('.js') ? sub : `${sub}.js`)
    if (fs.existsSync(direct)) return direct
  }
  return null
}

function resolveFile(from, spec) {
  if (spec.startsWith('node:')) return null
  if (spec.startsWith('living-materials')) return resolveLiving(spec)
  if (!spec.startsWith('.') && !spec.startsWith('/')) return null
  const base = path.resolve(path.dirname(from), spec)
  for (const c of [base, `${base}.js`, `${base}.ts`, path.join(base, 'index.js')]) {
    if (fs.existsSync(c)) return c
  }
  return null
}

const IMPORT_RE =
  /\bfrom\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g

const seen = new Set()
const queue = entries.filter((e) => fs.existsSync(e))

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

const reachableVendor = [...seen].filter((f) => f.startsWith(vendorRoot + path.sep) || f === vendorRoot)
const reachableSrc = reachableVendor.filter((f) => f.includes(`${path.sep}src${path.sep}`))

const keepAlways = ['package.json', 'LICENSE', 'README.md'].map((rel) => path.join(vendorRoot, rel))

const keep = new Set([...reachableVendor, ...keepAlways.filter((p) => fs.existsSync(p))])

function listUnder(dir) {
  if (!fs.existsSync(dir)) return []
  const out = []
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    if (fs.statSync(p).isDirectory()) out.push(...listUnder(p))
    else out.push(p)
  }
  return out
}

const allVendorFiles = listUnder(vendorRoot)
const toDelete = allVendorFiles.filter((p) => !keep.has(p))

for (const p of toDelete) fs.unlinkSync(p)

function pruneEmptyDirs(dir) {
  if (!fs.existsSync(dir) || dir === vendorRoot) return
  for (const name of fs.readdirSync(dir)) pruneEmptyDirs(path.join(dir, name))
  if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
}
pruneEmptyDirs(vendorRoot)

const report = {
  reachableSrc: reachableSrc.length,
  keptFiles: keep.size,
  deleted: toDelete.length,
  prunedExamples: true,
}
fs.writeFileSync(path.join(root, 'vendor-import-graph.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report))