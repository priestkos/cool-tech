import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'public', 'scenes')
const bundles = ['meadow', 'town_demo', 'terrain_demo', 'start_flight']
const inject = `<script>
(() => {
  const allow = new Set([
    'SEED', 'LAND', 'RECIPE', 'VIEW', 'PLANTS', 'WOODS', 'EYE', 'AIM', 'BONES_PROFILE', 'BONES_SIZE',
  ])
  for (const [k, v] of new URLSearchParams(location.search)) {
    if (!allow.has(k) || v === '') continue
    const m = document.createElement('meta')
    m.name = 'bones-set'
    m.content = k + '=' + v
    document.head.appendChild(m)
  }
})()
</script>`

const MARKER = '<!-- bones-scene-lab:bones-set-injector -->'

for (const bundle of bundles) {
  const file = join(root, bundle, 'index.html')
  let html = readFileSync(file, 'utf8')
  html = html.replace(/m\.name = 'bones-scene-lab bones-set'/g, "m.name = 'bones-set'")
  if (html.includes(MARKER) && html.includes("m.name = 'bones-set'")) continue
  if (!html.includes(MARKER)) {
    html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">${MARKER}${inject}`)
  }
  writeFileSync(file, html)
  console.log('patched', bundle)
}