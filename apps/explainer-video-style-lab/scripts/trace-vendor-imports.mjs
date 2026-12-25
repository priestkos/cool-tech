#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendor = path.join(root, 'public/vendor/explainer-video')

const demoRoots = []
for (const name of fs.readdirSync(path.join(vendor, 'demos'))) {
  const index = path.join(vendor, 'demos', name, 'index.html')
  if (fs.existsSync(index)) demoRoots.push(index)
}

const IMPORT_RE =
  /\bfrom\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g
const SRC_RE = /<script[^>]+type=["']module["'][^>]*>([\s\S]*?)<\/script>/gi

function resolveFromHtml(htmlPath, spec) {
  if (spec.startsWith('node:') || spec === 'three') return null
  if (!spec.startsWith('.')) return null
  const base = path.resolve(path.dirname(htmlPath), spec)
  for (const c of [base, `${base}.js`, `${base}.mjs`]) {
    if (fs.existsSync(c)) return c
  }
  return null
}

function resolveJs(from, spec) {
  if (spec.startsWith('node:') || spec === 'three') return null
  if (!spec.startsWith('.')) return null
  const base = path.resolve(path.dirname(from), spec)
  for (const c of [base, `${base}.js`, `${base}.mjs`]) {
    if (fs.existsSync(c)) return c
  }
  return null
}

const seen = new Set()
const queue = [...demoRoots]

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

  if (file.endsWith('.html')) {
    for (const m of text.matchAll(SRC_RE)) {
      const block = m[1]
      for (const im of block.matchAll(IMPORT_RE)) {
        const spec = im[1] || im[2] || im[3]
        const resolved = resolveFromHtml(file, spec)
        if (resolved && !seen.has(resolved)) queue.push(resolved)
      }
    }
    continue
  }

  for (const m of text.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2] || m[3]
    const resolved = resolveJs(file, spec)
    if (resolved && !seen.has(resolved)) queue.push(resolved)
  }
}

const keep = new Set(
  [...seen].filter((f) => f.startsWith(vendor + path.sep)),
)
keep.add(path.join(vendor, 'LICENSE'))
keep.add(path.join(vendor, 'styles-data.js'))
const stylesDir = path.join(vendor, 'styles')
if (fs.existsSync(stylesDir)) {
  for (const f of walk(stylesDir)) keep.add(f)
}

for (const id of fs.readdirSync(path.join(vendor, 'demos'))) {
  keep.add(path.join(vendor, 'demos', id, 'index.html'))
}
for (const sub of ['runtime', 'vendor']) {
  const dir = path.join(vendor, sub)
  if (!fs.existsSync(dir)) continue
  for (const f of walk(dir)) {
    if (!keep.has(f)) fs.unlinkSync(f)
  }
}

function walk(dir) {
  const out = []
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    if (fs.statSync(p).isDirectory()) out.push(...walk(p))
    else out.push(p)
  }
  return out
}

function pruneEmpty(dir) {
  if (!fs.existsSync(dir) || dir === vendor) return
  if (!fs.statSync(dir).isDirectory()) return
  for (const name of fs.readdirSync(dir)) pruneEmpty(path.join(dir, name))
  if (fs.existsSync(dir) && fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length === 0) {
    fs.rmdirSync(dir)
  }
}
pruneEmpty(path.join(vendor, 'runtime'))
pruneEmpty(path.join(vendor, 'vendor'))

console.log(JSON.stringify({ demoCount: demoRoots.length, reachableModules: keep.size }))