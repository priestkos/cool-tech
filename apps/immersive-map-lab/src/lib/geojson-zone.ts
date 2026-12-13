export interface GeoJsonValidationResult {
  readonly ok: boolean
  readonly message: string
}

export const DEFAULT_ZONE_GEOJSON = `{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "name": "Lab zone" },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [12.48, 41.895],
            [12.505, 41.895],
            [12.505, 41.908],
            [12.48, 41.908],
            [12.48, 41.895]
          ]
        ]
      }
    }
  ]
}`

function hasPolygonCoordinates(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const geom = (value as { geometry?: unknown }).geometry
  if (!geom || typeof geom !== 'object') return false
  const type = (geom as { type?: string }).type
  if (type !== 'Polygon' && type !== 'MultiPolygon') return false
  const coords = (geom as { coordinates?: unknown }).coordinates
  return Array.isArray(coords) && coords.length > 0
}

export function validateGeoJsonText(text: string): GeoJsonValidationResult {
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: false, message: 'GeoJSON is empty' }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, message: 'Invalid JSON' }
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, message: 'GeoJSON must be an object' }
  }
  const type = (parsed as { type?: string }).type
  if (type === 'FeatureCollection') {
    const features = (parsed as { features?: unknown }).features
    if (!Array.isArray(features) || features.length === 0) {
      return { ok: false, message: 'FeatureCollection needs at least one feature' }
    }
    const polygonish = features.some((f) => hasPolygonCoordinates(f))
    if (!polygonish) {
      return { ok: false, message: 'Add a Polygon or MultiPolygon feature' }
    }
    return { ok: true, message: `Valid FeatureCollection (${features.length} features)` }
  }
  if (type === 'Feature') {
    if (!hasPolygonCoordinates(parsed)) {
      return { ok: false, message: 'Feature geometry must be Polygon or MultiPolygon' }
    }
    return { ok: true, message: 'Valid Feature polygon' }
  }
  return { ok: false, message: 'Expected Feature or FeatureCollection' }
}

export function geoJsonSourceIdentity(text: string): string {
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0
  }
  return `lab-zone-${Math.abs(hash)}`
}