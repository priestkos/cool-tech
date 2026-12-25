#!/usr/bin/env node
/**
 * One-shot vendor refresh: copy metavert-io/daedala @ v0.1.5, re-apply lab trims/patches, prune import graph.
 * Usage: DAEDALA_UPSTREAM=/path/to/daedala node scripts/refresh-vendor-v0.1.5.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const upstream = process.env.DAEDALA_UPSTREAM
if (!upstream || !fs.existsSync(path.join(upstream, 'src', 'index.js'))) {
  console.error('Set DAEDALA_UPSTREAM to a daedala checkout (v0.1.5)')
  process.exit(1)
}

const vendor = path.join(root, 'vendor/daedala')
const backup = path.join(root, '.vendor-refresh-backup')

function cp(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.cpSync(src, dest, { recursive: true })
}

// Backup lab-specific vendor files
fs.mkdirSync(backup, { recursive: true })
for (const rel of ['src/ops/index.js', 'package.json']) {
  cp(path.join(vendor, rel), path.join(backup, rel))
}

// Fresh upstream tree (runtime only — no bin/cli/console)
fs.rmSync(vendor, { recursive: true, force: true })
fs.mkdirSync(vendor, { recursive: true })
cp(path.join(upstream, 'src'), path.join(vendor, 'src'))
cp(path.join(upstream, 'types'), path.join(vendor, 'types'))
for (const f of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  const p = path.join(upstream, f)
  if (fs.existsSync(p)) fs.copyFileSync(p, path.join(vendor, f))
}

// Trimmed op registry + exports map from pre-refresh vendor
fs.copyFileSync(path.join(backup, 'src/ops/index.js'), path.join(vendor, 'src/ops/index.js'))
const trimmedPkg = JSON.parse(fs.readFileSync(path.join(backup, 'package.json'), 'utf8'))
const upstreamPkg = JSON.parse(fs.readFileSync(path.join(upstream, 'package.json'), 'utf8'))
const pkg = {
  name: 'daedala',
  version: '0.1.5',
  type: 'module',
  license: 'MIT',
  exports: trimmedPkg.exports,
  dependencies: upstreamPkg.dependencies ?? trimmedPkg.dependencies,
}
fs.writeFileSync(path.join(vendor, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`)

function stripTrailingSeparators(p) {
  let end = p.length
  while (end > 0 && (p[end - 1] === '/' || p[end - 1] === '\\')) end -= 1
  return end === p.length ? p : p.slice(0, end)
}

// CodeQL redos patch: cacheindex indexFileFor
{
  const file = path.join(vendor, 'src/project/cacheindex.js')
  let text = fs.readFileSync(file, 'utf8')
  const needle = "cacheDir.replace(/[\\\\/]+$/, '')"
  if (text.includes(needle) && !text.includes('function stripTrailingSeparators')) {
    const helper = `function stripTrailingSeparators(path) {
  let end = path.length;
  while (end > 0 && (path[end - 1] === '/' || path[end - 1] === '\\\\')) end -= 1;
  return end === path.length ? path : path.slice(0, end);
}

`
    const line = 'export const indexFileFor = (state, cacheDir) => (cacheDir.replace(/[\\\\/]+$/, \'\') === join(state, \'cache\') ? join(state, \'index.json\') : join(cacheDir, \'index.json\'));'
    const repl =
      helper +
      "export const indexFileFor = (state, cacheDir) => (stripTrailingSeparators(cacheDir) === join(state, 'cache') ? join(state, 'index.json') : join(cacheDir, 'index.json'));"
    text = text.replace(line, repl)
    fs.writeFileSync(file, text)
  }
}

// CodeQL redos patch: context.js cache dir helpers
{
  const file = path.join(vendor, 'src/project/context.js')
  let text = fs.readFileSync(file, 'utf8')
  if (text.includes("dir.replace(/[\\\\/]+$/, '')")) {
    if (!text.includes('function stripTrailingSeparators')) {
      const insertAt = text.indexOf('const isCacheUnderDot')
      const helper = `function stripTrailingSeparators(path) {
  let end = path.length;
  while (end > 0 && (path[end - 1] === '/' || path[end - 1] === '\\\\')) end -= 1;
  return end === path.length ? path : path.slice(0, end);
}

`
      text = text.slice(0, insertAt) + helper + text.slice(insertAt)
    }
    text = text.replace(
      "const isCacheUnderDot = dir => dir && dir.replace(/[\\\\/]+$/, '').endsWith(join('.daedala', 'cache'));",
      "const isCacheUnderDot = dir => dir && stripTrailingSeparators(dir).endsWith(join('.daedala', 'cache'));",
    )
    text = text.replace("const clean = cacheDir.replace(/[\\\\/]+$/, '');", 'const clean = stripTrailingSeparators(cacheDir);')
    fs.writeFileSync(file, text)
  }
}

// Prune unreachable vendor JS (import graph from lab + packs)
const trace = execSync('node scripts/trace-import-graph.mjs --list-unreachable', {
  cwd: root,
  encoding: 'utf8',
})
const unreachable = trace
  .split('\n')
  .filter((l) => l.startsWith('vendor/'))
  .map((l) => path.join(root, l.trim()))
for (const f of unreachable) {
  try {
    fs.unlinkSync(f)
  } catch {
    /* gone */
  }
}

// Remove empty dirs under vendor/src
function pruneEmpty(dir) {
  if (!fs.existsSync(dir)) return
  const st = fs.statSync(dir)
  if (!st.isDirectory()) return
  for (const name of fs.readdirSync(dir)) pruneEmpty(path.join(dir, name))
  if (fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
}
pruneEmpty(path.join(vendor, 'src'))

fs.rmSync(backup, { recursive: true, force: true })
const summary = execSync('node scripts/trace-import-graph.mjs', { cwd: root, encoding: 'utf8' })
console.log(summary)
console.log(`Pruned ${unreachable.length} unreachable vendor files`)
console.log('Vendor refresh complete:', vendor)