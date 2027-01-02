import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import './patch-scene-vendor.mjs'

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
    m.setAttribute('content', k + '=' + v)
    document.head.appendChild(m)
  }
  for (const [k, v] of new URLSearchParams(location.search)) addMeta(k, v)
  try {
    if (sessionStorage.getItem('bones-scene-lab:lab-active') !== '1') return
    const env = sessionStorage.getItem('bones-scene-lab:pending-recipe-env')
    const text = sessionStorage.getItem('bones-scene-lab:pending-recipe-text')
    const stashReload = sessionStorage.getItem('bones-scene-lab:pending-recipe-reload')
    const stashBundle = sessionStorage.getItem('bones-scene-lab:pending-recipe-bundle')
    const pageReload = new URLSearchParams(location.search).get('_r')
    const pathParts = location.pathname.split('/')
    const pageBundle = pathParts.length >= 2 ? pathParts[pathParts.length - 2] : ''
    if (
      (env === 'LAND' || env === 'RECIPE') &&
      text &&
      stashBundle &&
      stashBundle === pageBundle &&
      stashReload != null &&
      pageReload === stashReload
    ) {
      addMeta(env, text)
    }
    sessionStorage.removeItem('bones-scene-lab:pending-recipe-env')
    sessionStorage.removeItem('bones-scene-lab:pending-recipe-text')
    sessionStorage.removeItem('bones-scene-lab:pending-recipe-reload')
    sessionStorage.removeItem('bones-scene-lab:pending-recipe-bundle')
    sessionStorage.removeItem('bones-scene-lab:lab-active')
  } catch { /* ignore storage errors */ }
})()
</script>`

const MARKER = '<!-- bones-scene-lab:bones-set-injector -->'

function removeLegacyDuplicateInjector(html) {
  const anchor = html.indexOf('bones-scene-lab:pending-recipe-text')
  if (anchor < 0) return html
  const after = html.indexOf('</script>', anchor)
  if (after < 0) return html
  const dupStart = html.indexOf('<script>', after + 9)
  const viewport = html.indexOf('<meta name="viewport"', after)
  if (dupStart < 0 || dupStart >= viewport) return html
  const dupEnd = html.indexOf('</script>', dupStart)
  if (dupEnd < 0) return html
  const dup = html.slice(dupStart, dupEnd + 9)
  if (dup.includes('pending-recipe-env') || dup.includes('setAttribute')) return html
  return html.slice(0, dupStart) + html.slice(dupEnd + 9)
}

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
  html = removeLegacyDuplicateInjector(html)
  writeFileSync(file, html)
  console.log('patched', bundle)
}