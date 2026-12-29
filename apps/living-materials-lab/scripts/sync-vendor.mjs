#!/usr/bin/env node
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const COMMIT = 'a3504fe2ca811e7c88d5221026b445477117e440'
const REPO = 'https://github.com/pradeepxkapoor/living-materials.git'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendor = path.join(root, 'vendor/living-materials')
const tmp = fs.mkdtempSync(path.join('/tmp', 'lm-sync-'))

try {
  execSync(`git clone ${REPO} ${tmp}/repo`, { stdio: 'inherit' })
  execSync(`git -C ${tmp}/repo checkout ${COMMIT}`, { stdio: 'inherit' })

  fs.rmSync(vendor, { recursive: true, force: true })
  fs.mkdirSync(vendor, { recursive: true })

  const srcRepo = path.join(tmp, 'repo')
  for (const item of ['src', 'package.json', 'LICENSE', 'README.md']) {
    const from = path.join(srcRepo, item)
    const to = path.join(vendor, item)
    if (!fs.existsSync(from)) continue
    fs.cpSync(from, to, { recursive: true })
  }

  execSync(`node ${path.join(root, 'scripts/trace-import-graph.mjs')}`, {
    cwd: root,
    stdio: 'inherit',
  })
  execSync(`node ${path.join(root, 'scripts/apply-vendor-patches.mjs')}`, {
    cwd: root,
    stdio: 'inherit',
  })
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}