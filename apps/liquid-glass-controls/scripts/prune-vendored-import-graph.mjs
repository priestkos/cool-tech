#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = path.join(root, 'src')
const vendoredRoot = path.join(srcRoot, 'components/liquid-glass')

const entryRoots = [
  path.join(srcRoot, 'main.tsx'),
  path.join(srcRoot, 'App.tsx'),
  path.join(srcRoot, 'features/lab/ControlBoard.tsx'),
  path.join(srcRoot, 'features/lab/tuning.ts'),
  path.join(srcRoot, 'features/lab/lab.test.ts'),
]

const exts = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs'])
const importRe =
  /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)/g

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('@/') && !spec.startsWith('.')) return null
  let base = spec.startsWith('@/')
    ? path.join(srcRoot, spec.slice(2))
    : path.resolve(path.dirname(fromFile), spec)
  if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
    for (const idx of ['/index.tsx', '/index.ts']) {
      const candidate = base + idx
      if (fs.existsSync(candidate)) return candidate
    }
  }
  for (const ext of exts) {
    const candidate = base.endsWith(ext) ? base : base + ext
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

function walkReachable(queue, seen) {
  while (queue.length) {
    const file = queue.pop()
    if (!file || seen.has(file)) continue
    seen.add(file)
    let text
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch {
      continue
    }
    for (const match of text.matchAll(importRe)) {
      const spec = match[1] ?? match[2]
      if (!spec) continue
      const resolved = resolveImport(file, spec)
      if (resolved && !seen.has(resolved)) queue.push(resolved)
    }
  }
}

const reachable = new Set()
walkReachable(entryRoots.filter((f) => fs.existsSync(f)), reachable)

function allFilesUnder(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) allFilesUnder(full, out)
    else if (/\.(tsx?|jsx?|mjs|css)$/.test(name)) out.push(full)
  }
  return out
}

const removed = []
for (const file of allFilesUnder(vendoredRoot)) {
  if (!reachable.has(file)) {
    fs.unlinkSync(file)
    removed.push(path.relative(root, file))
  }
}

function pruneEmpty(dir) {
  if (!fs.existsSync(dir)) return
  if (!fs.statSync(dir).isDirectory()) return
  for (const name of fs.readdirSync(dir)) pruneEmpty(path.join(dir, name))
  if (fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
}
pruneEmpty(vendoredRoot)

console.log(JSON.stringify({ kept: [...reachable].filter((f) => f.startsWith(vendoredRoot)).length, removed }, null, 2))