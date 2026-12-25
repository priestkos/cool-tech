#!/usr/bin/env node
/**
 * Remove chart files under src/components/charts not reachable from app entries.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const srcRoot = path.join(root, 'src')
const chartsDir = path.join(srcRoot, 'components/charts')

const entryRoots = [
  path.join(srcRoot, 'main.tsx'),
  path.join(srcRoot, 'App.tsx'),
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
const queue = entryRoots.filter((f) => fs.existsSync(f))
walkReachable(queue, reachable)

function allChartFiles(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) allChartFiles(full, out)
    else if (/\.(tsx?|jsx?|mjs)$/.test(name)) out.push(full)
  }
  return out
}

const chartFiles = allChartFiles(chartsDir)
const removed = []
for (const file of chartFiles) {
  if (!reachable.has(file)) {
    fs.unlinkSync(file)
    removed.push(path.relative(root, file))
  }
}

// Remove empty dirs
function pruneEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) pruneEmptyDirs(full)
  }
  if (fs.readdirSync(dir).length === 0 && dir !== chartsDir) {
    fs.rmdirSync(dir)
  }
}
pruneEmptyDirs(chartsDir)

const manifest = {
  prunedAt: new Date().toISOString(),
  entryRoots: entryRoots.map((p) => path.relative(root, p)),
  keptChartFiles: chartFiles.filter((f) => reachable.has(f)).map((p) => path.relative(root, p)),
  removed,
}
fs.writeFileSync(
  path.join(root, 'vendor-import-graph.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
)
console.log(`Pruned ${removed.length} unreachable chart files; kept ${manifest.keptChartFiles.length}`)