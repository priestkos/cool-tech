#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const packs = ['hello', 'growth', 'destruction', 'erosion']

if (!process.env.VK_ICD_FILENAMES) {
  const lvp = '/usr/share/vulkan/icd.d/lvp_icd.json'
  if (fs.existsSync(lvp)) process.env.VK_ICD_FILENAMES = lvp
}

function runBake(pack) {
  const dir = path.join(root, 'packs', pack)
  const bake = path.join(dir, 'bake.mjs')
  if (!fs.existsSync(bake)) {
    console.warn(`skip ${pack}: no bake.mjs`)
    return
  }
  console.log(`\n=== bake ${pack} ===`)
  const r = spawnSync(process.execPath, [bake], { cwd: dir, stdio: 'inherit', env: process.env })
  if (r.status !== 0) throw new Error(`bake failed for ${pack}`)

  const srcData = path.join(dir, 'web/public/data')
  const dest = path.join(root, 'public/packs', pack, 'data')
  fs.rmSync(dest, { recursive: true, force: true })
  fs.mkdirSync(dest, { recursive: true })
  fs.cpSync(srcData, dest, { recursive: true })
  console.log(`copied data -> public/packs/${pack}/data`)
}

for (const pack of packs) runBake(pack)
console.log('\nAll packs baked.')