#!/usr/bin/env node
/** Vendors talktofit web player + curated exercise data from pin f28f0b3… */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const PIN = 'f28f0b3bc43bdb826dd366a48aceba1b00261d20'
const REPO = 'https://github.com/cihataykas/talktofit-3d-exercises.git'
const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const cacheDir = path.join(appRoot, '.upstream-cache')
const upstreamRoot = path.join(cacheDir, 'talktofit-3d-exercises')

const CURATED = [
  'bodyweight-squat',
  'barbell-squat',
  'push-up',
  'pull-ups',
  'barbell-deadlift',
  'forward-lunge',
  'front-plank-on-elbows',
  'burpee',
  'barbell-bench-press',
  'lat-pulldown',
  'barbell-overhead-press',
  'barbell-bent-over-row',
  'parallel-bar-dips',
  'kettlebell-goblet-squat',
  'dumbbell-squat',
  'machine-leg-press',
  'seated-leg-curl',
  'barbell-romanian-deadlift',
  'machine-seated-cable-row',
  'barbell-hip-thrust',
  'barbell-curl',
  'reverse-grip-tricep-pushdown',
  'cable-bar-face-pull',
  'dumbbell-farmer-carry',
]

function ensureUpstream() {
  mkdirSync(cacheDir, { recursive: true })
  if (!existsSync(upstreamRoot)) {
    const r = spawnSync('git', ['clone', '--depth', '1', REPO, upstreamRoot], { stdio: 'inherit' })
    if (r.status !== 0) throw new Error('clone failed')
  }
  const fetch = spawnSync('git', ['fetch', '--depth', '1', 'origin', PIN], { cwd: upstreamRoot, stdio: 'inherit' })
  if (fetch.status !== 0) throw new Error('fetch failed')
  const co = spawnSync('git', ['checkout', '--detach', PIN], { cwd: upstreamRoot, stdio: 'inherit' })
  if (co.status !== 0) throw new Error('checkout failed')
}

function readClipHeader(filePath) {
  const buf = readFileSync(filePath)
  const bytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  const view = new DataView(bytes)
  if (view.getUint32(0) !== 0x54544631) throw new Error(`Not TTF1: ${filePath}`)
  const start = view.getUint32(4, true)
  return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, start - 8)))
}

function addEquipmentFromHeader(header, equipment) {
  if (header.prop) equipment.add(header.prop)
  if (header.stationary) equipment.add(header.stationary)
  for (const p of header.pieces ?? []) equipment.add(p[0])
  for (const r of header.rigid ?? []) equipment.add(r)
}

function equipLabel(h) {
  const gym = [...(h.pieces ?? []).map((p) => p[0]), ...(h.rigid ?? [])].filter((n) => n.startsWith('gym-'))
  if (gym.length) {
    const base = gym.find((n) => !/-\d+$/.test(n)) || gym[0]
    return base.replace(/^gym-/, '').replace(/-/g, ' ')
  }
  if (h.prop?.startsWith('bar-')) return 'barbell'
  if (h.prop?.includes('dumbbell')) return 'dumbbell'
  if (h.prop?.includes('kettlebell')) return 'kettlebell'
  if (h.stationary?.includes('bench')) return 'bench'
  if (h.prop) return h.prop.replace(/-/g, ' ')
  return 'bodyweight'
}

function copyFile(src, dest) {
  mkdirSync(path.dirname(dest), { recursive: true })
  cpSync(src, dest)
}

ensureUpstream()

const dataSrc = path.join(upstreamRoot, 'data')
const catalogAll = JSON.parse(readFileSync(path.join(dataSrc, 'catalog.json'), 'utf8'))
const byId = Object.fromEntries(catalogAll.map((e) => [e.id, e]))

const playerDest = path.join(appRoot, 'vendor/player')
rmSync(playerDest, { recursive: true, force: true })
mkdirSync(playerDest, { recursive: true })
for (const name of ['asset.ts', 'index.ts', 'paint.ts', 'skin.ts']) {
  copyFile(path.join(upstreamRoot, 'web/src/player', name), path.join(playerDest, name))
}

const publicData = path.join(appRoot, 'public/data')
rmSync(publicData, { recursive: true, force: true })
mkdirSync(publicData, { recursive: true })

const rigs = new Set()
const equipment = new Set()
const outCatalog = []

for (const id of CURATED) {
  const meta = byId[id]
  if (!meta) throw new Error(`Missing catalog entry: ${id}`)
  for (const sex of ['male', 'female']) {
    const clipName = `${id}-${sex}.bin`
    copyFile(path.join(dataSrc, 'clips', clipName), path.join(publicData, 'clips', clipName))
  }
  let labelHeader
  for (const sex of ['male', 'female']) {
    const header = readClipHeader(path.join(dataSrc, 'clips', `${id}-${sex}.bin`))
    rigs.add(header.rig)
    addEquipmentFromHeader(header, equipment)
    if (sex === 'male') labelHeader = header
  }
  outCatalog.push({ ...meta, equipment: equipLabel(labelHeader) })
}

for (const rig of rigs) {
  for (const ext of ['json', 'bin']) {
    copyFile(path.join(dataSrc, 'rigs', `${rig}.${ext}`), path.join(publicData, 'rigs', `${rig}.${ext}`))
  }
}
for (const name of equipment) {
  for (const ext of ['json', 'bin']) {
    const src = path.join(dataSrc, 'equipment', `${name}.${ext}`)
    if (!existsSync(src)) throw new Error(`Missing equipment file: ${name}.${ext}`)
    copyFile(src, path.join(publicData, 'equipment', `${name}.${ext}`))
  }
  const dest = path.join(publicData, 'equipment', `${name}.bin`)
  if (name.startsWith('gym-')) {
    copyFile(
      path.join(appRoot, 'vendor/licenses/gym3d-MIT.txt'),
      path.join(publicData, 'equipment', `${name}.LICENSE.txt`),
    )
  }
}

copyFile(path.join(dataSrc, 'skins/male.jpg'), path.join(publicData, 'skins/male.jpg'))
copyFile(path.join(dataSrc, 'skins/female.jpg'), path.join(publicData, 'skins/female.jpg'))

writeFileSync(path.join(publicData, 'catalog.json'), `${JSON.stringify(outCatalog, null, 1)}\n`)

const pinMeta = {
  commit: PIN,
  tag: 'v2.0.0',
  publishedUtc: '2026-12-24T09:59:52Z',
  exercises: CURATED.length,
  rigs: [...rigs],
  equipment: [...equipment].sort(),
}
writeFileSync(path.join(appRoot, 'vendor/UPSTREAM-PIN.json'), `${JSON.stringify(pinMeta, null, 2)}\n`)

let maxBytes = 0
function walkAssets(dir) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) walkAssets(p)
    else {
      const s = statSync(p).size
      if (s > maxBytes) maxBytes = s
    }
  }
}
walkAssets(publicData)
console.log(JSON.stringify({ ...pinMeta, maxAssetBytes: maxBytes, maxAssetMiB: (maxBytes / (1024 * 1024)).toFixed(3) }, null, 2))