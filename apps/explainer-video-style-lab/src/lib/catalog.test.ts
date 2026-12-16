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

  test('style ids cannot be paths or mixed case', () => {
    expect(isAllowedStyleId('')).toBe(false)
    expect(isAllowedStyleId('Vox-Halftone')).toBe(false)
    expect(isAllowedStyleId('vox.halftone')).toBe(false)
    expect(isAllowedStyleId('vox/halftone')).toBe(false)
    expect(isAllowedStyleId('vox-')).toBe(false)
    expect(isAllowedStyleId('-vox')).toBe(false)
    expect(styleById('../evil')).toBeUndefined()
  })

  test('blank search keeps a station and an unknown station matches nothing', () => {
    const station = catalog.styles[0]?.station
    expect(station).toBeTruthy()
    const blank = filterStyles(catalog.styles, '   ', station ?? 'all')
    expect(blank.length).toBeGreaterThan(0)
    expect(blank.every((s) => s.station === station)).toBe(true)
    expect(filterStyles(catalog.styles, '', 'not-a-station')).toEqual([])
    const folded = filterStyles(catalog.styles, 'VOX', 'all')
    expect(folded.some((s) => s.id === 'vox-halftone')).toBe(true)
  })

  test('groups an unknown station without dropping the catalog stations', () => {
    const sample = catalog.styles[0]
    expect(sample).toBeTruthy()
    if (!sample) return
    const map = groupStylesByStation([
      { ...sample, id: 'orphan-late', station: 'missing-station', order: 2 },
      { ...sample, id: 'orphan-early', station: 'missing-station', order: 1 },
    ])
    expect(map.get('missing-station')?.map((s) => s.id)).toEqual(['orphan-early', 'orphan-late'])
    expect(map.has(catalog.stations[0]?.id ?? '')).toBe(true)
  })
})