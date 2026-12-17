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

  test('wraps the active window and pads seconds and centiseconds', () => {
    expect(formatCountdown(29400)).toEqual(formatCountdown(0))
    expect(formatCountdown(29401)).toEqual(formatCountdown(1))
    expect(formatCountdown(23093)).toEqual({ mins: '1', secs: '03', centis: '07' })
  })
})

describe('telemetry ranges', () => {
  test('alarm drops the right-hand life columns on the first tick', () => {
    expect(advanceTelemetry(INITIAL_TELEMETRY, true).lifeColumns).toEqual([8, 7, 6, 4, 3])
    expect(advanceTelemetry(INITIAL_TELEMETRY, false).lifeColumns).toEqual([8, 8, 6, 5, 4])
  })

  test('alarm steps stay inside the critical clamps', () => {
    let s = INITIAL_TELEMETRY
    for (let i = 0; i < 80; i++) {
      s = advanceTelemetry(s, true)
      expect(s.atFieldPhase).toBeGreaterThanOrEqual(0)
      expect(s.atFieldPhase).toBeLessThan(360)
      expect(s.syncRatio).toBeGreaterThanOrEqual(62)
      expect(s.syncRatio).toBeLessThanOrEqual(99.2)
      expect(s.neuralLoad).toBeGreaterThanOrEqual(0)
      expect(s.neuralLoad).toBeLessThanOrEqual(100)
      expect(s.powerMw).toBeGreaterThanOrEqual(90)
      expect(s.powerMw).toBeLessThanOrEqual(210)
      expect(s.patternBlue).toBeGreaterThanOrEqual(35)
      expect(s.patternBlue).toBeLessThanOrEqual(100)
      for (const column of s.lifeColumns) {
        expect(column).toBeGreaterThanOrEqual(0)
        expect(column).toBeLessThanOrEqual(10)
      }
    }
  })
})