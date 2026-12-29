#!/usr/bin/env node
// Reapply in-tree security overlays after `sync-vendor.mjs` recopies upstream.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const overlayRoot = path.join(root, 'scripts/vendor-patches')
const vendorRoot = path.join(root, 'vendor/living-materials')

const FILES = ['src/forms/build.js', 'src/forms/index.js']

for (const rel of FILES) {
  const from = path.join(overlayRoot, rel)
  const to = path.join(vendorRoot, rel)
  if (!fs.existsSync(from)) {
    console.error(`apply-vendor-patches: missing overlay ${rel}`)
    process.exit(1)
  }
  if (!fs.existsSync(to)) {
    console.error(`apply-vendor-patches: vendored file missing ${rel} — run sync:vendor first`)
    process.exit(1)
  }
  fs.copyFileSync(from, to)
}

console.log(`apply-vendor-patches: applied ${FILES.length} overlay(s)`)