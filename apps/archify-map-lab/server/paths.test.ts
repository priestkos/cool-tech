import { describe, expect, test } from 'bun:test'
import { fixturePath } from './paths.ts'

describe('fixturePath', () => {
  test('rejects path traversal', () => {
    expect(fixturePath('../secrets.json')).toBeNull()
    expect(fixturePath('')).toBeNull()
  })

  test('accepts fixture basenames', () => {
    const resolved = fixturePath('web-app.architecture.json')
    expect(resolved).toContain('fixtures/web-app.architecture.json')
  })
})