import type { ParseMetrics } from "../lib/types"

export function ParseReadings({ metrics }: { metrics: ParseMetrics }) {
  return (
    <section className="parse-readings" aria-label="Parse timing readings">
      <h3 className="section-title">Parse readings</h3>
      <dl className="metric-grid">
        <div>
          <dt>File</dt>
          <dd>{metrics.fileName || "—"}</dd>
        </div>
        <div>
          <dt>Size</dt>
          <dd>{metrics.fileBytes ? `${metrics.fileBytes.toLocaleString()} B` : "—"}</dd>
        </div>
        <div>
          <dt>WASM init</dt>
          <dd>{metrics.wasmInitMs != null ? `${metrics.wasmInitMs.toFixed(1)} ms` : "—"}</dd>
        </div>
        <div>
          <dt>Parse</dt>
          <dd>{metrics.parseMs != null ? `${metrics.parseMs.toFixed(1)} ms` : "—"}</dd>
        </div>
        <div>
          <dt>Bundle parse (WASM)</dt>
          <dd>{metrics.bundleParseMs != null ? `${metrics.bundleParseMs.toFixed(1)} ms` : "—"}</dd>
        </div>
        <div>
          <dt>Blocks / slides</dt>
          <dd>
            {metrics.blockCount != null
              ? String(metrics.blockCount)
              : metrics.slideCount != null
                ? String(metrics.slideCount)
                : "—"}
          </dd>
        </div>
      </dl>
      {metrics.docxTimings ? (
        <dl className="metric-grid metric-grid--sub">
          <div>
            <dt>DOCX file read</dt>
            <dd>{metrics.docxTimings.fileReadMs.toFixed(1)} ms</dd>
          </div>
          <div>
            <dt>DOCX parse</dt>
            <dd>{metrics.docxTimings.parseMs.toFixed(1)} ms</dd>
          </div>
          <div>
            <dt>Model build</dt>
            <dd>{metrics.docxTimings.modelConstructionMs.toFixed(1)} ms</dd>
          </div>
          <div>
            <dt>Fonts</dt>
            <dd>{metrics.docxTimings.fontLoadingMs.toFixed(1)} ms</dd>
          </div>
          <div>
            <dt>Total (viewer)</dt>
            <dd>{metrics.docxTimings.totalMs.toFixed(1)} ms</dd>
          </div>
        </dl>
      ) : null}
      {metrics.detail ? <p className="muted parse-detail">{metrics.detail}</p> : null}
    </section>
  )
}