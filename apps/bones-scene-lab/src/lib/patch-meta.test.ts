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
    expect(script).toContain('bones-scene-lab:pending-recipe')
  })

  test('each scene index.html injects meta[name=bones-set]', () => {
    for (const bundle of bundles) {
      const html = readFileSync(join(root, 'public/scenes', bundle, 'index.html'), 'utf8')
      expect(html).toContain('<!-- bones-scene-lab:bones-set-injector -->')
      expect(html).toMatch(/m\.name = 'bones-set'/)
      expect(html).not.toContain("m.name = 'bones-scene-lab bones-set'")
    }
  })
})