#!/usr/bin/env node
/**
 * Sync vendored liquid-glass from a local upstream checkout, then prune to lab import graph.
 * Usage: LIQUID_GLASS_UPSTREAM=/tmp/liquid-glass node scripts/refresh-vendor.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const upstream = process.env.LIQUID_GLASS_UPSTREAM
const upstreamKit = upstream ? path.join(upstream, 'src/components/liquid-glass') : ''
const dest = path.join(root, 'src/components/liquid-glass')

if (!upstream || !fs.existsSync(upstreamKit)) {
  console.error('Set LIQUID_GLASS_UPSTREAM to a liquid-glass checkout')
  process.exit(1)
}

const preserve = new Set(['controls/glass/three-webgpu.d.ts'])
const backup = path.join(root, '.vendor-preserve')
fs.mkdirSync(backup, { recursive: true })
for (const rel of preserve) {
  const p = path.join(dest, rel)
  if (fs.existsSync(p)) fs.cpSync(p, path.join(backup, rel), { recursive: true })
}

fs.rmSync(dest, { recursive: true, force: true })
fs.cpSync(upstreamKit, dest, { recursive: true })
for (const rel of preserve) {
  const saved = path.join(backup, rel)
  if (fs.existsSync(saved)) fs.cpSync(saved, path.join(dest, rel), { recursive: true })
}
fs.rmSync(backup, { recursive: true, force: true })

const prune = spawnSync(process.execPath, ['scripts/prune-vendored-import-graph.mjs'], {
  cwd: root,
  encoding: 'utf8',
})
console.log(prune.stdout)
if (prune.status !== 0) {
  console.error(prune.stderr)
  process.exit(prune.status ?? 1)
}