#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const vendor = spawnSync('node', [path.join(__dirname, 'vendor-from-registry.mjs')], {
  stdio: 'inherit',
})
if (vendor.status !== 0) process.exit(vendor.status ?? 1)

const prune = spawnSync('node', [path.join(__dirname, 'prune-vendored-import-graph.mjs')], {
  stdio: 'inherit',
})
if (prune.status !== 0) process.exit(prune.status ?? 1)

console.log('Applied audiocn registry at pinned commit.')