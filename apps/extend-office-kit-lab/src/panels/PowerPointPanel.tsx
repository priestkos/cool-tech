import { loadSlides } from "@extend-ai/slides"
import {
  ReactPptxViewer,
  extractPresentationBlocks,
  initWasm as initPptxWasm,
  usePptxPresentation,
} from "@extend-ai/react-pptx"
import "@extend-ai/react-pptx/styles.css"
import { useEffect, useState } from "react"
import { JsonTree } from "../components/JsonTree"
import { ParseReadings } from "../components/ParseReadings"
import { emptyMetrics, type ParseMetrics } from "../lib/types"

type Props = {
  fileBytes: ArrayBuffer | null
  fileName: string
}

export function PowerPointPanel({ fileBytes, fileName }: Props) {
  const [metrics, setMetrics] = useState<ParseMetrics>(() => emptyMetrics(fileName))
  const [inspector, setInspector] = useState<unknown>(null)

  const presentationState = usePptxPresentation(fileBytes ?? null)

  useEffect(() => {
    if (!fileBytes) return
    void (async () => {
      const wasmStart = performance.now()
      await initPptxWasm()
      const wasmInitMs = performance.now() - wasmStart
      setMetrics((m) => ({ ...m, fileName, fileBytes: fileBytes.byteLength, wasmInitMs }))
    })()
  }, [fileBytes, fileName])

  useEffect(() => {
    const { presentation, error } = presentationState
    if (!presentation || !fileBytes) return

    void (async () => {
      const structured = await extractPresentationBlocks(presentation.document)
      setInspector({
        metadata: presentation.metadata,
        slides: presentation.document.slides.map((s, i) => ({
          index: i,
          nodeCount: s.nodes.length,
          layout: s.layout?.name,
        })),
        blocks: structured.blocks?.slice(0, 48),
        warnings: presentation.warnings,
      })

      let bundleParseMs: number | null = null
      let slideCount = presentation.document.slides.length
      try {
        const slidesWasm = await loadSlides()
        const start = performance.now()
        const json = slidesWasm.parse_presentation_bundle_wasm(new Uint8Array(fileBytes), "{}")
        bundleParseMs = performance.now() - start
        const bundle = JSON.parse(json) as { slides?: unknown[] }
        if (Array.isArray(bundle.slides)) slideCount = bundle.slides.length
      } catch {
        bundleParseMs = null
      }

      setMetrics({
        fileName,
        fileBytes: fileBytes.byteLength,
        wasmInitMs: metrics.wasmInitMs,
        parseMs: null,
        bundleParseMs,
        blockCount: structured.blocks?.length ?? null,
        slideCount,
        docxTimings: null,
        detail: error
          ? error.message
          : "PowerPoint is view-only here (open-source package is a viewer).",
      })
    })()
  }, [presentationState, fileBytes, fileName, metrics.wasmInitMs])

  if (!fileBytes) {
    return <p className="muted">No presentation loaded.</p>
  }

  return (
    <div className="format-panel">
      <p className="muted viewer-only-label">PowerPoint: viewer only (no open-source PPTX editor).</p>
      <div className="split-panes">
        <div className="pane">
          <h3 className="pane-title">Viewer</h3>
          <div className="pptx-surface">
            <ReactPptxViewer source={fileBytes} />
          </div>
        </div>
        <div className="pane">
          <h3 className="pane-title">Slide model</h3>
          {presentationState.isLoading ? (
            <p className="muted">Parsing presentation…</p>
          ) : presentationState.error ? (
            <p className="status-line">{presentationState.error.message}</p>
          ) : (
            <JsonTree data={inspector} label="presentation" />
          )}
        </div>
      </div>
      <div className="below-panes">
        <ParseReadings metrics={metrics} />
      </div>
    </div>
  )
}