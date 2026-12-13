import { describe, expect, test } from 'bun:test'
import path from 'node:path'
import { isPathUnderAllowedRoots } from './director-path.ts'

describe('director static path guard', () => {
  const web = '/tmp/lab/vendor/open-scenes/web'
  const scenes = '/tmp/lab/vendor/open-scenes/scenes'

  test('allows web and scene files', () => {
    expect(isPathUnderAllowedRoots(path.join(web, 'stream.js'), web, scenes)).toBe(true)
    expect(
      isPathUnderAllowedRoots(
        path.join(scenes, '02a-night-laundry/bundle/bundle.json'),
        web,
        scenes,
      ),
    ).toBe(true)
  })

  test('blocks traversal outside roots', () => {
    expect(isPathUnderAllowedRoots('/etc/passwd', web, scenes)).toBe(false)
    expect(isPathUnderAllowedRoots(path.join(web, '../server/director.mjs'), web, scenes)).toBe(
      false,
    )
  })
})