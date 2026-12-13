import { describe, expect, test } from 'bun:test'
import { clampWeather, weatherForPreset, weatherQueryParams } from './weather-state.ts'

describe('weather state', () => {
  test('presets stay in range', () => {
    const w = weatherForPreset('snowy')
    expect(clampWeather(w)).toEqual(w)
  })

  test('serializes to query params', () => {
    const p = weatherQueryParams({ snow: 0.4, rain: 0, fog: 1 })
    expect(p.get('snow')).toBe('0.4')
    expect(p.get('rain')).toBe('0')
    expect(p.get('fog')).toBe('1')
  })
})