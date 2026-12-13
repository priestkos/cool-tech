#!/usr/bin/env node
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptsDir = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(scriptsDir, '..')
const tarball = path.join(appRoot, 'vendor', 'archify-v3.3.5.tar.gz')
const dest = path.join(appRoot, 'node_modules', 'archify-upstream')
const marker = path.join(dest, 'bin', 'archify.mjs')

if (existsSync(marker)) {
  process.exit(0)
}

if (!existsSync(tarball)) {
  console.error(`[archify-map-lab] Missing vendor tarball: ${tarball}`)
  process.exit(1)
}

mkdirSync(path.join(appRoot, 'node_modules'), { recursive: true })
rmSync(dest, { recursive: true, force: true })
rmSync(path.join(appRoot, 'node_modules', 'archify'), { recursive: true, force: true })

execFileSync('tar', ['-xzf', tarball, '-C', path.join(appRoot, 'node_modules')], {
  cwd: appRoot,
  stdio: 'inherit',
})

const extracted = path.join(appRoot, 'node_modules', 'archify')
if (existsSync(extracted)) {
  execFileSync('mv', [extracted, dest], { cwd: appRoot })
}

if (!existsSync(marker)) {
  console.error('[archify-map-lab] Extracted vendor is missing archify.mjs')
  process.exit(1)
}

console.log('[archify-map-lab] Extracted Archify v3.3.5 to node_modules/archify-upstream')