import {
  XlsxViewer,
  useXlsxViewer,
  useXlsxViewerCharts,
  useXlsxViewerController,
  XlsxViewerProvider,
} from "@extend-ai/react-xlsx"
import { initWasm as initXlsxWasm } from "@extend-ai/react-xlsx/vanilla"
import { useEffect, useMemo, useRef, useState } from "react"
import { JsonTree } from "../components/JsonTree"
import { ParseReadings } from "../components/ParseReadings"
import { mountSvgString } from "../lib/safe"
import { emptyMetrics, type ParseMetrics } from "../lib/types"

type Props = {
  fileBytes: ArrayBuffer | null
  fileName: string
  onInspector: (data: unknown) => void
  onMetrics: (metrics: ParseMetrics) => void
}

function WorkbookInspectorBridge({ onInspector }: { onInspector: (data: unknown) => void }) {
  const viewer = useXlsxViewer()
  const charts = useXlsxViewerCharts()

  useEffect(() => {
    onInspector({
      tabs: charts.tabs.map((t) => ({ name: t.name, kind: t.kind })),
      chartCount: charts.charts.length,
      chartsheets: charts.chartsheets.map((s) => s.name),
      readOnly: viewer.readOnly,
    })
  }, [charts.tabs, charts.charts, charts.chartsheets, viewer.readOnly, onInspector])

  return null
}

function ChartSvgPreview() {
  const viewer = useXlsxViewer()
  const charts = useXlsxViewerCharts()
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const subtypeIndex = charts.tabs.findIndex((t) => t.name.includes("Subtype"))
    if (subtypeIndex >= 0 && charts.activeTabIndex !== subtypeIndex) {
      charts.setActiveTabIndex(subtypeIndex)
    }
  }, [charts.tabs, charts.activeTabIndex, charts.setActiveTabIndex])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const chart = charts.charts[0]
    if (!chart?.renderSource) {
      while (host.firstChild) host.removeChild(host.firstChild)
      return
    }
    if (!viewer.renderChartAsync) return
    void viewer.renderChartAsync(chart, chart.renderSource, 480, 320).then((result) => {
      if (!hostRef.current) return
      const svg = result?.svg
      if (svg) mountSvgString(hostRef.current, svg)
    })
  }, [charts.charts, charts.activeTabIndex, viewer])

  return (
    <section className="chart-preview" aria-label="Office chart SVG preview">
      <h3 className="section-title">Chart SVG (office-charts WASM)</h3>
      <div ref={hostRef} className="chart-svg-host" />
    </section>
  )
}

function ExcelPane({
  label,
  readOnly,
  file,
  fileName,
  showChartPanel,
  onInspector,
}: {
  label: string
  readOnly: boolean
  file: ArrayBuffer
  fileName: string
  showChartPanel: boolean
  onInspector?: (data: unknown) => void
}) {
  const controller = useXlsxViewerController({ file, fileName, readOnly })

  return (
    <XlsxViewerProvider controller={controller} readOnly={readOnly}>
      {onInspector ? <WorkbookInspectorBridge onInspector={onInspector} /> : null}
      <div className="pane">
        <h3 className="pane-title">{label}</h3>
        <div className="xlsx-surface">
          <XlsxViewer readOnly={readOnly} showDefaultToolbar={!readOnly} rounded />
        </div>
        {showChartPanel ? <ChartSvgPreview /> : null}
      </div>
    </XlsxViewerProvider>
  )
}

export function ExcelPanel({ fileBytes, fileName, onInspector, onMetrics }: Props) {
  const fileKey = useMemo(
    () => (fileBytes ? `${fileName}:${fileBytes.byteLength}` : ""),
    [fileBytes, fileName],
  )

  useEffect(() => {
    if (!fileBytes) return
    void (async () => {
      const wasmStart = performance.now()
      await initXlsxWasm()
      const wasmInitMs = performance.now() - wasmStart
      onMetrics({
        fileName,
        fileBytes: fileBytes.byteLength,
        wasmInitMs,
        parseMs: null,
        bundleParseMs: null,
        blockCount: null,
        slideCount: null,
        docxTimings: null,
        detail: "Workbook parse runs inside XlsxViewer when the grid mounts.",
      })
    })()
  }, [fileBytes, fileName, onMetrics])

  if (!fileBytes) {
    return <p className="muted">No workbook loaded.</p>
  }

  return (
    <div className="format-panel" key={fileKey}>
      <div className="split-panes">
        <ExcelPane
          label="Viewer (read-only)"
          readOnly
          file={fileBytes}
          fileName={fileName}
          showChartPanel
          onInspector={onInspector}
        />
        <ExcelPane label="Editor" readOnly={false} file={fileBytes} fileName={fileName} showChartPanel={false} />
      </div>
    </div>
  )
}

export function ExcelPanelFooter({
  metrics,
  inspector,
}: {
  metrics: ParseMetrics
  inspector: unknown
}) {
  return (
    <div className="below-panes">
      <ParseReadings metrics={metrics} />
      <section className="inspector-section">
        <h3 className="section-title">Workbook structure</h3>
        <JsonTree data={inspector} label="workbook" />
      </section>
    </div>
  )
}

export function makeInitialExcelMetrics(fileName: string, fileBytes: number): ParseMetrics {
  return emptyMetrics(fileName, fileBytes)
}