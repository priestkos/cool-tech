#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = path.join(root, 'src')
const publicRoot = path.join(root, 'public/papercraft')

const entryRoots = [
  path.join(srcRoot, 'papercraft/entry-3d.ts'),
  path.join(srcRoot, 'papercraft/entry-2d.ts'),
  path.join(publicRoot, 'studio/scene-3d.js'),
  path.join(publicRoot, 'studio/scene-2d.js'),
]

const exts = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs'])
const importRe =
  /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)/g

function resolveImport(fromFile, spec) {
  if (spec.startsWith('papercraft/')) {
    const base = path.join(publicRoot, spec.slice('papercraft/'.length))
    for (const ext of exts) {
      const candidate = base.endsWith(ext) ? base : base + ext
      if (fs.existsSync(candidate)) return candidate
    }
    return null
  }
  if (spec.startsWith('../templates/') || spec.startsWith('./')) {
    let base = path.resolve(path.dirname(fromFile), spec)
    for (const ext of exts) {
      const candidate = base.endsWith(ext) ? base : base + ext
      if (fs.existsSync(candidate)) return candidate
    }
  }
  if (spec.startsWith('@/')) {
    let base = path.join(srcRoot, spec.slice(2))
    for (const ext of exts) {
      const candidate = base.endsWith(ext) ? base : base + ext
      if (fs.existsSync(candidate)) return candidate
    }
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
      if (!spec || spec === 'three') continue
      const resolved = resolveImport(file, spec)
      if (resolved && !seen.has(resolved)) queue.push(resolved)
    }
  }
}

const reachable = new Set()
walkReachable(entryRoots.filter((f) => fs.existsSync(f)), reachable)
if (fs.existsSync(path.join(publicRoot, 'palettes.json'))) {
  reachable.add(path.join(publicRoot, 'palettes.json'))
}
for (const rel of ['studio/palette-map.js']) {
  const p = path.join(publicRoot, rel)
  if (fs.existsSync(p)) reachable.add(p)
}

const vendoredDirs = ['lib', 'examples', 'templates']
const removed = []
for (const dir of vendoredDirs) {
  const base = path.join(publicRoot, dir)
  if (!fs.existsSync(base)) continue
  for (const file of walkFiles(base)) {
    if (!reachable.has(file)) {
      fs.unlinkSync(file)
      removed.push(path.relative(root, file))
    }
  }
}

function walkFiles(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) walkFiles(full, out)
    else out.push(full)
  }
  return out
}

function pruneEmpty(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return
  for (const name of fs.readdirSync(dir)) pruneEmpty(path.join(dir, name))
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
}
for (const dir of vendoredDirs) pruneEmpty(path.join(publicRoot, dir))

console.log(JSON.stringify({ reachableJs: reachable.size, removed: removed.length, removedFiles: removed }, null, 2))