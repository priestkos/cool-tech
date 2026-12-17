import { Button } from '@ui-sdk/react/button'

/**
 * Primitive gallery markup copied from https://www.ff.bio/ui/evangelion/components/*
 * (verified against kernelzeroday/evangelion-ui @ 733f1a3 on 2026-12-11).
 */
export function PrimitiveGallery() {
  return (
    <section className="eu-stack-md" data-testid="primitive-gallery" aria-labelledby="gallery-title">
      <header className="eu-panel-head">
        <h2 id="gallery-title" className="eu-dash-card-title">
          COMPONENT GALLERY
        </h2>
        <p className="eu-inline-meta">
          Registry primitives · official <code className="eu-inline-meta">eu-*</code> markup
        </p>
      </header>

      <div className="eu-stack-sm">
        <p className="eu-field-label">Buttons</p>
        <div className="eu-wrap-row">
          <Button className="eu-btn" data-variant="primary" type="button">
            EXECUTE DIRECTIVE
          </Button>
          <Button className="eu-btn" data-variant="secondary" type="button">
            STANDBY MODE
          </Button>
          <Button className="eu-btn" data-variant="nominal" type="button">
            INVERT A.T. FIELD
          </Button>
          <Button className="eu-btn" data-variant="emergency" type="button">
            EMERGENCY OVERRIDE
          </Button>
          <Button className="eu-btn" data-variant="monolith" type="button">
            EPISODE: 01
          </Button>
        </div>
      </div>

      <div className="eu-stack-sm">
        <p className="eu-field-label">Alerts & badges</p>
        <div className="eu-alert" data-variant="nominal">
          <div className="eu-alert-rail" aria-hidden />
          <div className="eu-alert-body">
            <div className="eu-alert-head">
              <span className="eu-alert-jp">正常</span>
              <span className="eu-alert-title">PATTERN BLUE</span>
            </div>
            <p className="eu-alert-desc">All MAGI nodes reporting nominal sync.</p>
          </div>
        </div>
        <div className="eu-wrap-row">
          <span className="eu-badge" data-variant="mint">
            NOMINAL
          </span>
          <span className="eu-badge" data-variant="blue">
            LINK 03
          </span>
          <span className="eu-badge" data-variant="emergency">
            IMPACT ALERT
          </span>
        </div>
      </div>

      <div className="eu-seg" role="group" aria-label="Telemetry filter">
        <button type="button" className="eu-seg-item" data-selected aria-pressed>
          LIVE
        </button>
        <button type="button" className="eu-seg-item" aria-pressed={false}>
          LOG
        </button>
        <button type="button" className="eu-seg-item" data-tone="alert" aria-pressed={false}>
          ALARM
        </button>
      </div>
    </section>
  )
}