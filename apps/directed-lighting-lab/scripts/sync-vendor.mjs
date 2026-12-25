#!/usr/bin/env node
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const COMMIT = '5016ea0698ddf2e60eac4879115348f8a0d270cf'
const REPO = 'https://github.com/directed-games/directed-lighting.git'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendor = path.join(root, 'vendor/directed-lighting')
const tmp = fs.mkdtempSync(path.join('/tmp', 'dl-sync-'))

try {
  execSync(`git clone --depth 1 ${REPO} ${tmp}/repo`, { stdio: 'inherit' })
  execSync(`git -C ${tmp}/repo fetch --depth 1 origin ${COMMIT}`, { stdio: 'inherit' })
  execSync(`git -C ${tmp}/repo checkout ${COMMIT}`, { stdio: 'inherit' })

  fs.rmSync(vendor, { recursive: true, force: true })
  fs.mkdirSync(vendor, { recursive: true })

  const srcRepo = path.join(tmp, 'repo')
  for (const item of ['src', 'types', 'schemas', 'package.json', 'LICENSE', 'README.md']) {
  const from = path.join(srcRepo, item)
  const to = path.join(vendor, item)
  if (!fs.existsSync(from)) continue
  fs.cpSync(from, to, { recursive: true })
  }

  execSync(`node ${path.join(root, 'scripts/trace-import-graph.mjs')}`, {
    cwd: root,
    stdio: 'inherit',
  })
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}