import { describe, expect, test } from 'bun:test'
import { INITIAL_TELEMETRY, advanceTelemetry, formatCountdown } from './telemetry'

describe('advanceTelemetry', () => {
  test('moves values deterministically', () => {
    let s = INITIAL_TELEMETRY
    const a = advanceTelemetry(s, false)
    const b = advanceTelemetry(s, false)
    expect(a).toEqual(b)
    expect(a.tick).toBe(1)
  })

  test('alarm pulls sync and pattern into critical range over time', () => {
    let s = INITIAL_TELEMETRY
    for (let i = 0; i < 40; i++) s = advanceTelemetry(s, true)
    expect(s.syncRatio).toBeLessThan(75)
    expect(s.patternBlue).toBeLessThan(55)
    expect(s.neuralLoad).toBeGreaterThan(50)
  })
})

describe('formatCountdown', () => {
  test('pads segments', () => {
    expect(formatCountdown(0)).toEqual({ mins: '4', secs: '54', centis: '00' })
  })
})