import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'public', 'scenes')
const bundles = ['meadow', 'town_demo', 'terrain_demo', 'start_flight']
const inject = `<script>
(() => {
  const allow = new Set([
    'SEED', 'LAND', 'RECIPE', 'VIEW', 'PLANTS', 'WOODS', 'EYE', 'AIM', 'BONES_PROFILE', 'BONES_SIZE',
  ])
  const addMeta = (k, v) => {
    if (!allow.has(k) || v === '') return
    const m = document.createElement('meta')
    m.name = 'bones-set'
    m.content = k + '=' + v
    document.head.appendChild(m)
  }
  for (const [k, v] of new URLSearchParams(location.search)) addMeta(k, v)
  try {
    const raw = sessionStorage.getItem('bones-scene-lab:pending-recipe')
    if (raw) {
      const o = JSON.parse(raw)
      if ((o.env === 'LAND' || o.env === 'RECIPE') && typeof o.text === 'string') addMeta(o.env, o.text)
    }
  } catch { /* ignore bad stash */ }
})()
</script>`

const MARKER = '<!-- bones-scene-lab:bones-set-injector -->'

for (const bundle of bundles) {
  const file = join(root, bundle, 'index.html')
  let html = readFileSync(file, 'utf8')
  html = html.replace(/m\.name = 'bones-scene-lab bones-set'/g, "m.name = 'bones-set'")
  const injectBlock = `${MARKER}${inject}`
  if (html.includes(MARKER)) {
    html = html.replace(
      /<!-- bones-scene-lab:bones-set-injector --><script>[\s\S]*?<\/script>/,
      injectBlock,
    )
  } else {
    html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">${injectBlock}`)
  }
  if (html.includes("m.name = 'bones-scene-lab bones-set'")) {
    html = html.replace(/m\.name = 'bones-scene-lab bones-set'/g, "m.name = 'bones-set'")
  }
  writeFileSync(file, html)
  console.log('patched', bundle)
}