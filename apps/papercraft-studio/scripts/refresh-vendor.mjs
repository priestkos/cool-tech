#!/usr/bin/env node
/**
 * Sync papercraft skill assets from upstream, keep lab studio/ + palettes.json.
 * Usage: PAPERCRAFT_UPSTREAM=/tmp/papercraft node scripts/refresh-vendor.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const upstream = process.env.PAPERCRAFT_UPSTREAM
const assets = upstream ? path.join(upstream, 'skills/papercraft/assets') : ''
const dest = path.join(root, 'public/papercraft')

if (!upstream || !fs.existsSync(assets)) {
  console.error('Set PAPERCRAFT_UPSTREAM to a papercraft checkout')
  process.exit(1)
}

for (const dir of ['lib', 'examples', 'templates']) {
  const from = path.join(assets, dir)
  const to = path.join(dest, dir)
  if (!fs.existsSync(from)) continue
  fs.rmSync(to, { recursive: true, force: true })
  fs.cpSync(from, to, { recursive: true })
}

const prune = spawnSync(process.execPath, ['scripts/prune-vendored-import-graph.mjs'], {
  cwd: root,
  encoding: 'utf8',
})
console.log(prune.stdout)
if (prune.status !== 0) {
  console.error(prune.stderr)
  process.exit(prune.status ?? 1)
}