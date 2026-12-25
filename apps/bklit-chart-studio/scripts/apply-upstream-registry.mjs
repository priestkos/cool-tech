#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const componentsPath = path.join(root, 'components.json')
const registryDir = process.env.BKLIT_REGISTRY_DIR ?? '/tmp/bklit-r'
const hostedBklit = 'https://ui.bklit.com/r/{name}.json'
const localBklit = `http://127.0.0.1:${process.env.REGISTRY_PORT ?? '3100'}/{name}.json`

const components = JSON.parse(fs.readFileSync(componentsPath, 'utf8'))
components.registries['@bklit'] = localBklit
fs.writeFileSync(componentsPath, `${JSON.stringify(components, null, 2)}\n`)

const charts = [
  '@bklit/area-chart',
  '@bklit/candlestick-chart',
  '@bklit/funnel-chart',
  '@bklit/radar-chart',
]

const add = spawnSync(
  'bunx',
  ['--bun', 'shadcn@4.22.1', 'add', ...charts, '--yes', '--overwrite'],
  { cwd: root, encoding: 'utf8', stdio: 'inherit' },
)

components.registries['@bklit'] = hostedBklit
fs.writeFileSync(componentsPath, `${JSON.stringify(components, null, 2)}\n`)

if (add.status !== 0) {
  console.error('shadcn add failed')
  process.exit(add.status ?? 1)
}

console.log(`Applied registry from ${registryDir}`)