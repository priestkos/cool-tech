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

  test('warning and nominal do not acknowledge, and nominal clears an emergency', () => {
    expect(acknowledgeEmergency(INITIAL_ALARM)).toBe(INITIAL_ALARM)
    const warning = applyAlarmPhase(INITIAL_ALARM, 'warning')
    expect(warning).toEqual({
      phase: 'warning',
      acknowledged: false,
      incidentCode: 'K4-WARN-0204',
    })
    expect(acknowledgeEmergency(warning)).toBe(warning)
    expect(isAlarmActive(warning)).toBe(false)
    const emerg = applyAlarmPhase(INITIAL_ALARM, 'emergency')
    expect(emerg.incidentCode).toBe('K4-ALM-0712')
    expect(emerg.acknowledged).toBe(false)
    const acked = acknowledgeEmergency(emerg)
    expect(applyAlarmPhase(acked, 'nominal')).toEqual({
      phase: 'nominal',
      acknowledged: true,
      incidentCode: 'K4-STBY-0000',
    })
  })
})