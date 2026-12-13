import { describe, expect, test } from 'bun:test'
import { DEFAULT_ZONE_GEOJSON, geoJsonSourceIdentity, validateGeoJsonText } from './geojson-zone.ts'

describe('geojson zone', () => {
  test('default sample validates', () => {
    const r = validateGeoJsonText(DEFAULT_ZONE_GEOJSON)
    expect(r.ok).toBe(true)
  })

  test('rejects invalid json', () => {
    expect(validateGeoJsonText('{ nope').ok).toBe(false)
  })

  test('rejects empty collection', () => {
    expect(validateGeoJsonText('{"type":"FeatureCollection","features":[]}').ok).toBe(false)
  })

  test('identity is stable for same text', () => {
    const a = geoJsonSourceIdentity('{"type":"Feature"}')
    const b = geoJsonSourceIdentity('{"type":"Feature"}')
    expect(a).toBe(b)
  })
})