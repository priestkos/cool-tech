import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..', '..')
const bundles = ['meadow', 'town_demo', 'terrain_demo', 'start_flight']

describe('bones-set HTML patch', () => {
  test('patch script does not rewrite meta name token', () => {
    const script = readFileSync(join(root, 'scripts/patch-scene-html.mjs'), 'utf8')
    expect(script).toContain("m.name = 'bones-set'")
    const inject = script.slice(script.indexOf('const inject ='), script.indexOf('const MARKER'))
    expect(inject).not.toContain('bones-scene-lab bones-set')
    expect(script).toContain("replace(/m\\.name = 'bones-scene-lab bones-set'/g")
    expect(script).toContain('bones-scene-lab:bones-set-injector')
    expect(script).toContain('bones-scene-lab:pending-recipe-env')
    expect(script).not.toContain('JSON.parse')
    expect(script).not.toMatch(/removeItem\('bones-scene-lab:pending-recipe/)
  })

  test('each scene index.html injects meta[name=bones-set]', () => {
    for (const bundle of bundles) {
      const html = readFileSync(join(root, 'public/scenes', bundle, 'index.html'), 'utf8')
      expect(html).toContain('<!-- bones-scene-lab:bones-set-injector -->')
      expect(html).toMatch(/m\.name = 'bones-set'|setAttribute\('content'/)
      expect(html).not.toContain("m.name = 'bones-scene-lab bones-set'")
      expect(html).toContain('bones-scene-lab:pending-recipe-env')
      expect(html).toContain('bones-scene-lab:pending-recipe-bundle')
      expect(html).toContain('bones-scene-lab:lab-active')
      expect(html).toContain("sessionStorage.getItem('bones-scene-lab:lab-active')")
      expect(html).toContain('hostHref=new URL')
      expect(html).not.toContain('JSON.parse')
    }
  })

  test('vendor patches are present in webgl.js and host.js', () => {
    for (const bundle of bundles) {
      const webgl = readFileSync(join(root, 'public/scenes', bundle, 'webgl.js'), 'utf8')
      expect(webgl).toContain('const insNl =')
      expect(webgl).not.toMatch(/\.replace\('\\n', '\\n#define LAYERS/)
      const host = readFileSync(join(root, 'public/scenes', bundle, 'host.js'), 'utf8')
      expect(host).not.toContain('$-;=?-Z')
      expect(host).toContain("[\\/?][A-Za-z0-9!$&'()*+,;=:@/?._~\\\\-]*")
    }
  })
})