import { EvaCountdownDigits } from '@components/evangelion/seven-seg'
import type { TelemetrySnapshot } from '@/lib/telemetry'
import { formatCountdown } from '@/lib/telemetry'

type Props = {
  telemetry: TelemetrySnapshot
  power: 'internal' | 'external'
}

/** Countdown chassis structure from the official docs page. */
export function CountdownPanel({ telemetry, power }: Props) {
  const { mins, secs, centis } = formatCountdown(telemetry.tick)

  return (
    <div className="eu-countdown-chassis" data-power={power} data-testid="countdown-panel">
      <div className="eu-cd-beam-top" aria-hidden />
      <div className="eu-cd-grid">
        <div className="eu-cd-left">
          <div className="eu-cd-head">
            <span className="eu-cd-jp">活動限界まで</span>
            <span className="eu-cd-en">ACTIVE TIME REMAINING</span>
          </div>
          <EvaCountdownDigits mins={mins} secs={secs} centis={centis} className="eu-cd-svg" />
          <div className="eu-cd-lamps" role="group" aria-label="Power route">
            <button type="button" className="eu-cd-lamp" data-selected={power === 'internal'} aria-checked={power === 'internal'}>
              INTERNAL
              <span className="eu-cd-lamp-bar" />
            </button>
            <button type="button" className="eu-cd-lamp" data-selected={power === 'external'} aria-checked={power === 'external'}>
              EXTERNAL
              <span className="eu-cd-lamp-bar" />
            </button>
          </div>
        </div>
        <div className="eu-cd-right">
          <button type="button" className="eu-cd-power-box" data-lit="true">
            <span>
              <strong>電</strong>
              <small>POWER FEED</small>
            </span>
            <span className="eu-cd-stripes" aria-hidden />
          </button>
          <div className="eu-cd-mid-plate">
            <strong>制限</strong>
            <small>OPERATING LIMIT</small>
          </div>
        </div>
      </div>
    </div>
  )
}