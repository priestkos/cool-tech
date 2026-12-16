import { describe, expect, test } from 'bun:test'
import { catalog, filterStyles, groupStylesByStation, isAllowedStyleId, styleById } from './catalog'

describe('catalog', () => {
  test('has 132 styles and 8 stations', () => {
    expect(catalog.styles.length).toBe(132)
    expect(catalog.stations.length).toBe(8)
  })

  test('allowlist rejects unknown ids', () => {
    expect(isAllowedStyleId('vox-halftone')).toBe(true)
    expect(isAllowedStyleId('../evil')).toBe(false)
    expect(isAllowedStyleId('not-a-real-style')).toBe(false)
  })

  test('filter and group', () => {
    const filtered = filterStyles(catalog.styles, 'vox', 'all')
    expect(filtered.some((s) => s.id === 'vox-halftone')).toBe(true)
    const stationOnly = filterStyles(catalog.styles, '', '01-product-launch')
    expect(stationOnly.every((s) => s.station === '01-product-launch')).toBe(true)
    const groups = groupStylesByStation(filtered)
    expect(groups.get('04-documentary')?.some((s) => s.id === 'vox-halftone')).toBe(true)
  })

  test('styleById', () => {
    expect(styleById('vox-halftone')?.titleEn.length).toBeGreaterThan(0)
    expect(styleById('bad')).toBeUndefined()
  })
})