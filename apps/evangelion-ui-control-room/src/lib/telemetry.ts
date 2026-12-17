/** Deterministic mock NERV telemetry (no network). */

export type TelemetrySnapshot = {
  tick: number
  syncRatio: number
  neuralLoad: number
  atFieldPhase: number
  powerMw: number
  patternBlue: number
  lifeColumns: number[]
}

export const INITIAL_TELEMETRY: TelemetrySnapshot = {
  tick: 0,
  syncRatio: 96.4,
  neuralLoad: 42,
  atFieldPhase: 12,
  powerMw: 128.5,
  patternBlue: 87,
  lifeColumns: [8, 7, 6, 5, 4],
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n))
}

/** Advance one simulation step; alarm drives values toward critical bands. */
export function advanceTelemetry(
  prev: TelemetrySnapshot,
  alarmActive: boolean,
): TelemetrySnapshot {
  const t = prev.tick + 1
  const wobble = Math.sin(t / 7) * 1.8 + Math.cos(t / 13) * 0.9
  const stress = alarmActive ? 1.65 : 1

  const syncRatio = clamp(
    prev.syncRatio + wobble * 0.35 * stress + (alarmActive ? -0.45 : 0.08),
    alarmActive ? 62 : 88,
    99.2,
  )
  const neuralLoad = clamp(
    prev.neuralLoad + (alarmActive ? 1.1 : 0.35) + wobble * 0.5,
    0,
    100,
  )
  const atFieldPhase = ((prev.atFieldPhase + 2.4 * stress + wobble) % 360 + 360) % 360
  const powerMw = clamp(prev.powerMw + wobble * 0.6 * stress, 90, alarmActive ? 210 : 165)
  const patternBlue = clamp(
    prev.patternBlue + (alarmActive ? -1.2 : 0.4) + wobble * 0.3,
    alarmActive ? 35 : 70,
    100,
  )

  const lifeColumns = prev.lifeColumns.map((lit, i) => {
    const drop = alarmActive && i >= 3 ? 1 : 0
    const gain = alarmActive ? 0 : lit < 9 && t % 17 === i ? 1 : 0
    return clamp(lit - drop + gain, 0, 10)
  })

  return {
    tick: t,
    syncRatio,
    neuralLoad,
    atFieldPhase,
    powerMw,
    patternBlue,
    lifeColumns,
  }
}

export function formatCountdown(tick: number) {
  const totalCs = Math.max(0, 294_00 - (tick % 294_00))
  const mins = Math.floor(totalCs / 6000)
  const secs = Math.floor((totalCs % 6000) / 100)
  const centis = totalCs % 100
  return {
    mins: String(mins).padStart(1, '0'),
    secs: String(secs).padStart(2, '0'),
    centis: String(centis).padStart(2, '0'),
  }
}