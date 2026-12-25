#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const srcRoot = path.join(root, 'src')
const vendoredRoot = path.join(srcRoot, 'looseleaf')

const entryRoots = [
  path.join(srcRoot, 'shell/main.tsx'),
  path.join(srcRoot, 'plain-main.tsx'),
  path.join(srcRoot, 'sketch-main.tsx'),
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
    for (const idx of ['/index.tsx', '/index.ts', '/index.mjs']) {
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

function pruneEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) pruneEmptyDirs(full)
  }
  if (fs.readdirSync(dir).length === 0 && dir !== vendoredRoot) {
    fs.rmdirSync(dir)
  }
}

pruneEmptyDirs(vendoredRoot)

console.log(`Reachable from app entries (whole src): ${reachable.size} modules`)
const vendoredReachable = [...reachable].filter((f) => f.startsWith(vendoredRoot))
console.log(`Reachable under src/looseleaf: ${vendoredReachable.length}`)
console.log(`Pruned ${removed.length} unreachable vendored files`)
for (const r of removed) console.log(`  - ${r}`)