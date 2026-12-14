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

  test('rejects blank text, non-objects, and the wrong geometry', () => {
    expect(validateGeoJsonText('   ')).toEqual({ ok: false, message: 'GeoJSON is empty' })
    expect(validateGeoJsonText('null')).toEqual({ ok: false, message: 'GeoJSON must be an object' })
    expect(validateGeoJsonText('[]')).toEqual({
      ok: false,
      message: 'Expected Feature or FeatureCollection',
    })
    expect(validateGeoJsonText('{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[0,0]}}]}')).toEqual({
      ok: false,
      message: 'Add a Polygon or MultiPolygon feature',
    })
    expect(validateGeoJsonText('{"type":"Feature","geometry":{"type":"Polygon","coordinates":[]}}')).toEqual({
      ok: false,
      message: 'Feature geometry must be Polygon or MultiPolygon',
    })
    expect(validateGeoJsonText('{"type":"Feature","geometry":{"type":"polygon","coordinates":[[[0,0],[1,0],[1,1],[0,0]]]}}')).toEqual({
      ok: false,
      message: 'Feature geometry must be Polygon or MultiPolygon',
    })
  })

  test('accepts a MultiPolygon and a collection that contains one polygon', () => {
    const multi = validateGeoJsonText(
      '{"type":"Feature","geometry":{"type":"MultiPolygon","coordinates":[[[[0,0],[1,0],[1,1],[0,0]]]]}}',
    )
    expect(multi).toEqual({ ok: true, message: 'Valid Feature polygon' })

    const mixed = validateGeoJsonText(
      '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[1,2]}},{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[0,0],[1,0],[0,1],[0,0]]]}}]}',
    )
    expect(mixed.ok).toBe(true)
    if (mixed.ok) expect(mixed.message).toBe('Valid FeatureCollection (2 features)')
  })

  test('identity is stable for same text', () => {
    const a = geoJsonSourceIdentity('{"type":"Feature"}')
    const b = geoJsonSourceIdentity('{"type":"Feature"}')
    expect(a).toBe(b)
  })
})