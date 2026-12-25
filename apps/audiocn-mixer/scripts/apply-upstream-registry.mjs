#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const componentsPath = path.join(root, 'components.json')
const hosted = 'https://audiocn.dev/r/{name}.json'
const local = `http://127.0.0.1:${process.env.REGISTRY_PORT ?? '3101'}/{name}.json`

const items = [
  '@audiocn/mixer',
  '@audiocn/channel-strip',
  '@audiocn/fader',
  '@audiocn/level-meter',
  '@audiocn/lcd-display',
  '@audiocn/lcd-meter',
  '@audiocn/channel-toggle',
  '@audiocn/pan-control',
  '@audiocn/db-readout',
  '@audiocn/clip-indicator',
  '@audiocn/use-mixer',
  '@audiocn/use-web-audio-mixer',
  '@audiocn/use-audio-analyser',
  '@audiocn/use-microphone',
  '@audiocn/use-audio-context',
]

const components = JSON.parse(fs.readFileSync(componentsPath, 'utf8'))
components.registries['@audiocn'] = local
fs.writeFileSync(componentsPath, `${JSON.stringify(components, null, 2)}\n`)

const add = spawnSync(
  'bunx',
  ['--bun', 'shadcn@4.22.1', 'add', ...items, '--yes', '--overwrite'],
  { cwd: root, encoding: 'utf8', stdio: 'inherit' },
)

components.registries['@audiocn'] = hosted
fs.writeFileSync(componentsPath, `${JSON.stringify(components, null, 2)}\n`)

if (add.status !== 0) {
  console.error('shadcn add failed')
  process.exit(add.status ?? 1)
}

console.log('Applied audiocn registry')