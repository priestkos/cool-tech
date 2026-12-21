import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ALL_GALLERY_ITEMS, CONTROL_LOAD_ORDER } from './gallery-items'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const vendor = join(root, 'vendor/sakuga-vfx')

describe('Sakuga control load order', () => {
  test('covers every registry control and vendored script once', () => {
    const registry = JSON.parse(readFileSync(join(vendor, 'registry.json'), 'utf8')) as {
      items: { name: string }[]
    }
    const registryNames = registry.items.map((item) => item.name)
    expect([...CONTROL_LOAD_ORDER].sort()).toEqual([...registryNames].sort())
    expect(new Set(CONTROL_LOAD_ORDER).size).toBe(CONTROL_LOAD_ORDER.length)
    expect(CONTROL_LOAD_ORDER).toHaveLength(30)

    for (const id of CONTROL_LOAD_ORDER) {
      expect(existsSync(join(vendor, id, `${id}.js`))).toBe(true)
    }
    expect(existsSync(join(vendor, 'core.js'))).toBe(true)
  })

  test('gallery source paths point at vendored files', () => {
    for (const item of ALL_GALLERY_ITEMS) {
      expect(existsSync(join(vendor, item.sourcePath))).toBe(true)
    }
  })
})
