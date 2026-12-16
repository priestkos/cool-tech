import { describe, expect, test } from 'bun:test'
import { buildDemoPagePath } from './demo-url'

describe('buildDemoPagePath', () => {
  test('builds base-relative path with capture hud aspect', () => {
    const path = buildDemoPagePath({
      baseUrl: '/apps/explainer-video-style-lab/',
      styleId: 'vox-halftone',
      aspect: '9:16',
    })
    expect(path).toBe(
      '/apps/explainer-video-style-lab/vendor/explainer-video/demos/vox-halftone/index.html?capture=1&hud=0&aspect=9%3A16',
    )
  })

  test('rejects bad ids', () => {
    expect(
      buildDemoPagePath({
        baseUrl: '/',
        styleId: 'not-real',
        aspect: '16:9',
      }),
    ).toBeNull()
    expect(
      buildDemoPagePath({
        baseUrl: '/',
        styleId: '../evil',
        aspect: '16:9',
      }),
    ).toBeNull()
    expect(
      buildDemoPagePath({
        baseUrl: '/',
        styleId: 'vox/halftone',
        aspect: '9:16',
      }),
    ).toBeNull()
  })

  test('adds a trailing slash and omits the query when nothing is overridden', () => {
    expect(
      buildDemoPagePath({
        baseUrl: '/apps/explainer-video-style-lab',
        styleId: 'vox-halftone',
        aspect: '16:9',
        hud: true,
        capture: false,
      }),
    ).toBe(
      '/apps/explainer-video-style-lab/vendor/explainer-video/demos/vox-halftone/index.html',
    )
  })
})