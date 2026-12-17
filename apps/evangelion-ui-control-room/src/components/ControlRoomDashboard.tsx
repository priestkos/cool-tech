import { EvaAlertFlash } from '@components/evangelion/alert-flash'
import { EvaEmergency } from '@components/evangelion/emergency'
import { EvaLevelBars } from '@components/evangelion/level-bars'
import { EvaMeter } from '@components/evangelion/meter'
import { EvaProgress } from '@components/evangelion/progress'
import { EVA_THEMES, type EvaTheme } from '@components/evangelion/theme'
import { EvaTopoMap } from '@components/evangelion/topo-map'
import { EvaWaveform } from '@components/evangelion/waveform'
import {
  EvaOffsetStrips,
  EvaPhasePlot,
  EvaScope,
  EvaStatTile,
  EvaStatusPlate,
  useSyncModel,
  type SyncScenario,
} from '@components/evangelion/sync'
import { useEffect, useMemo, useState } from 'react'
import {
  acknowledgeEmergency,
  applyAlarmPhase,
  cycleAlarmPhase,
  isAlarmActive,
  type AlarmState,
  INITIAL_ALARM,
} from '@/lib/alarm-state'
import { INITIAL_TELEMETRY, advanceTelemetry, type TelemetrySnapshot } from '@/lib/telemetry'
import { CountdownPanel } from './CountdownPanel'
import { PrimitiveGallery } from './PrimitiveGallery'

const SYNC_CHANNELS = [
  { id: 'a', label: 'LINK 01' },
  { id: 'b', label: 'LINK 02', phase: 4 },
  { id: 'c', label: 'LINK 03', phase: -6 },
] as const

type DashProps = {
  theme: EvaTheme
  onThemeChange: (t: EvaTheme) => void
}

export function ControlRoomDashboard({ theme, onThemeChange }: DashProps) {
  const [alarm, setAlarm] = useState<AlarmState>(INITIAL_ALARM)
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY)
  const [flashOpen, setFlashOpen] = useState(false)

  const scenario: SyncScenario = useMemo(() => {
    if (alarm.phase === 'emergency') return 'lost'
    if (alarm.phase === 'warning') return 'drifting'
    return 'locked'
  }, [alarm.phase])

  const syncModel = useSyncModel([...SYNC_CHANNELS], { scenario })
  const reading = syncModel.reading

  const alarmActive = isAlarmActive(alarm)

  useEffect(() => {
    const id = window.setInterval(() => {
      setTelemetry((prev) => advanceTelemetry(prev, alarmActive || alarm.phase === 'warning'))
    }, 500)
    return () => window.clearInterval(id)
  }, [alarmActive, alarm.phase])

  useEffect(() => {
    if (alarm.phase === 'warning') setFlashOpen(true)
    if (alarm.phase === 'nominal') setFlashOpen(false)
  }, [alarm.phase])

  const statusTone =
    alarm.phase === 'emergency' ? 'alert' : alarm.phase === 'warning' ? 'warn' : reading.state === 'lock' ? 'ok' : 'warn'

  return (
    <div className="eu-dash eu-stack-md" data-testid="control-room">
      <header className="eu-dash-bar eu-wrap-row">
        <div className="eu-stack-xs">
          <span className="eu-dash-jp">第3新東京市</span>
          <h1 className="eu-dash-card-title">NERV CONTROL ROOM</h1>
        </div>
        <EvaStatusPlate tone={statusTone} labelJp="作戦" />
        <p className="eu-inline-meta">
          INCIDENT <strong>{alarm.incidentCode}</strong>
        </p>
        <ThemeSeg theme={theme} onThemeChange={onThemeChange} />
        <div className="eu-wrap-row">
          <button
            type="button"
            className="eu-btn"
            data-variant="nominal"
            data-testid="alarm-cycle"
            onClick={() => setAlarm((s) => applyAlarmPhase(s, cycleAlarmPhase(s.phase)))}
          >
            CYCLE ALARM STATE
          </button>
          <button type="button" className="eu-btn" data-variant="secondary" data-testid="flash-toggle" onClick={() => setFlashOpen((v) => !v)}>
            ALERT FLASH
          </button>
        </div>
      </header>

      <div className="eu-dash-grid" style={{ display: 'grid', gap: 'var(--dash-gap, 16px)', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <article className="eu-dash-card eu-stack-md">
          <header className="eu-dash-card-head">
            <h2 className="eu-dash-card-title">TELEMETRY</h2>
          </header>
          <StatRow telemetry={telemetry} readingRatio={reading.ratio} />
          <EvaMeter value={telemetry.neuralLoad} label="NEURAL LOAD" showValue low={35} high={85} optimum={50} />
          <EvaProgress value={telemetry.patternBlue} label="PATTERN BLUE" showValue tone="mint" />
          <EvaLevelBars
            label="LIFE SUPPORT COLUMNS"
            columns={telemetry.lifeColumns.map((lit, i) => ({
              key: `pilot-${i}`,
              label: `P-${i + 1}`,
              value: lit * 10,
              max: 100,
            }))}
            segments={10}
            threshold={40}
            thresholdLabel="MIN 40%"
          />
          <EvaWaveform phase={telemetry.atFieldPhase / 10} speed={alarmActive ? 2.2 : 1} title="HARMONICS" height={180} />
        </article>

        <article className="eu-dash-card eu-stack-md">
          <header className="eu-dash-card-head">
            <h2 className="eu-dash-card-title">SYNC INSTRUMENTS</h2>
          </header>
          <EvaPhasePlot model={syncModel} caption="PHASE FIELD" />
          <EvaScope model={syncModel} caption="SCOPE" unit="DEG" alarm={reading.out.length ? 'PHASE ERROR' : null} />
          <EvaOffsetStrips model={syncModel} />
        </article>

        <article className="eu-dash-card eu-stack-md">
          <header className="eu-dash-card-head">
            <h2 className="eu-dash-card-title">TOPO / TIME</h2>
          </header>
          <div data-testid="topo-map">
            <EvaTopoMap
              surface="flat"
              height={280}
              controls
              telemetry
              footer="MAGNETIC TOPO — FLAT REFERENCE GRID"
            />
          </div>
          <CountdownPanel telemetry={telemetry} power={alarm.phase === 'warning' ? 'external' : 'internal'} />
        </article>
      </div>

      <PrimitiveGallery />

      <EvaAlertFlash open={flashOpen} variant="danger" contained word="WARNING" jp="警告" tag="PATTERN SHIFT" rate={2} />

      <EvaEmergency
        open={alarmActive}
        onOpenChange={(open) => {
          if (!open) setAlarm((s) => acknowledgeEmergency(s))
        }}
        label="EMERGENCY"
        message="Pattern Blue collapsed. Confirm acknowledgement to stand down wall."
        code={alarm.incidentCode}
      />
    </div>
  )
}

function StatRow({ telemetry, readingRatio }: { telemetry: TelemetrySnapshot; readingRatio: number }) {
  return (
    <div className="eu-wrap-row" style={{ alignItems: 'stretch' }}>
      <EvaStatTile label="SYNC RATIO" labelJp="同期" value={readingRatio.toFixed(1)} unit="%" tone="ok" />
      <EvaStatTile
        label="CORE POWER"
        value={telemetry.powerMw.toFixed(1)}
        unit="MW"
        tone={telemetry.powerMw > 180 ? 'alert' : 'default'}
      />
      <EvaStatTile label="A.T. PHASE" value={telemetry.atFieldPhase.toFixed(0)} unit="°" tone="warn" />
    </div>
  )
}

function ThemeSeg({ theme, onThemeChange }: { theme: EvaTheme; onThemeChange: (t: EvaTheme) => void }) {
  return (
    <div className="eu-seg eu-theme-seg" role="group" aria-label="Theme" data-testid="theme-switcher">
      {EVA_THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          className="eu-seg-item"
          data-selected={theme === t.id ? '' : undefined}
          aria-pressed={theme === t.id}
          onClick={() => onThemeChange(t.id)}
        >
          {t.label.toUpperCase()}
        </button>
      ))}
    </div>
  )
}