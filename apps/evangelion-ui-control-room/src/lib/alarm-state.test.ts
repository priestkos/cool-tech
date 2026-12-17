import { describe, expect, test } from 'bun:test'
import {
  INITIAL_ALARM,
  acknowledgeEmergency,
  applyAlarmPhase,
  cycleAlarmPhase,
  isAlarmActive,
} from './alarm-state'

describe('alarm-state', () => {
  test('cycles phases', () => {
    expect(cycleAlarmPhase('nominal')).toBe('warning')
    expect(cycleAlarmPhase('warning')).toBe('emergency')
    expect(cycleAlarmPhase('emergency')).toBe('nominal')
  })

  test('emergency requires acknowledgement', () => {
    const emerg = applyAlarmPhase(INITIAL_ALARM, 'emergency')
    expect(isAlarmActive(emerg)).toBe(true)
    const ack = acknowledgeEmergency(emerg)
    expect(isAlarmActive(ack)).toBe(false)
  })
})