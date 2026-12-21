import coreUrl from '../../vendor/sakuga-vfx/core.js?url'
import registryUrl from '../../vendor/sakuga-vfx/registry.json?url'
import registryJson from '../../vendor/sakuga-vfx/registry.json'
import { CONTROL_LOAD_ORDER } from '../data/gallery-items'

const controlModules = import.meta.glob('../../vendor/sakuga-vfx/*/*.js', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>

export const scriptUrlByRelativePath = new Map<string, string>([
  ['core.js', coreUrl],
  ['registry.json', registryUrl],
])

for (const [key, url] of Object.entries(controlModules)) {
  const match = key.match(/vendor\/sakuga-vfx\/([^/]+)\/\1\.js$/)
  if (match) scriptUrlByRelativePath.set(`${match[1]}/${match[1]}.js`, url)
}

function loadClassicScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = src
    s.async = false
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`Failed to load ${src}`))
    document.head.append(s)
  })
}

export async function loadSakugaScripts(): Promise<void> {
  await loadClassicScript(coreUrl)
  for (const id of CONTROL_LOAD_ORDER) {
    const rel = `${id}/${id}.js`
    const url = scriptUrlByRelativePath.get(rel)
    if (!url) throw new Error(`Missing script URL for ${rel}`)
    await loadClassicScript(url)
  }
}

export { registryJson }

export function verifyCustomElements(): string[] {
  const missing: string[] = []
  for (const id of CONTROL_LOAD_ORDER) {
    const tag = `sakuga-${id}`
    if (!customElements.get(tag)) missing.push(tag)
  }
  return missing
}