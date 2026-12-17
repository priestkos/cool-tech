export type AlarmPhase = 'nominal' | 'warning' | 'emergency'

export type AlarmState = {
  phase: AlarmPhase
  acknowledged: boolean
  incidentCode: string
}

export const INITIAL_ALARM: AlarmState = {
  phase: 'nominal',
  acknowledged: false,
  incidentCode: 'K4-STBY-0000',
}

export function cycleAlarmPhase(prev: AlarmPhase): AlarmPhase {
  switch (prev) {
    case 'nominal':
      return 'warning'
    case 'warning':
      return 'emergency'
    case 'emergency':
      return 'nominal'
    default: {
      const _exhaustive: never = prev
      return _exhaustive
    }
  }
}

export function applyAlarmPhase(_state: AlarmState, phase: AlarmPhase): AlarmState {
  const incidentCode =
    phase === 'emergency'
      ? 'K4-ALM-0712'
      : phase === 'warning'
        ? 'K4-WARN-0204'
        : 'K4-STBY-0000'
  return {
    phase,
    acknowledged: phase === 'nominal',
    incidentCode,
  }
}

export function acknowledgeEmergency(state: AlarmState): AlarmState {
  if (state.phase !== 'emergency') return state
  return { ...state, acknowledged: true }
}

export function isAlarmActive(state: AlarmState) {
  return state.phase === 'emergency' && !state.acknowledged
}