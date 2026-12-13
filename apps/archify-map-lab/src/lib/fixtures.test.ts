import { describe, expect, test } from 'bun:test'
import { parseFixtureCatalog } from './fixtures.ts'

describe('parseFixtureCatalog', () => {
  test('hides head snapshot from gallery list', () => {
    const fixtures = [
      { id: 'web-app.architecture.json', title: 'Web App' },
      { id: 'checkout-platform.base.architecture.json', title: 'Base' },
      { id: 'checkout-platform.head.architecture.json', title: 'Head' },
    ]
    const { gallery, deltaBase, deltaHead } = parseFixtureCatalog(fixtures)
    expect(gallery.map((f) => f.id)).toEqual(['web-app.architecture.json', 'checkout-platform.base.architecture.json'])
    expect(deltaBase?.id).toBe('checkout-platform.base.architecture.json')
    expect(deltaHead?.id).toBe('checkout-platform.head.architecture.json')
  })
})