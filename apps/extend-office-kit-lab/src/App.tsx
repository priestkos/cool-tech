import { useCallback, useEffect, useMemo, useState } from "react"
import { FileLoader } from "./components/FileLoader"
import {
  ExcelPanel,
  ExcelPanelFooter,
  makeInitialExcelMetrics,
} from "./panels/ExcelPanel"
import { PowerPointPanel } from "./panels/PowerPointPanel"
import { WordPanel } from "./panels/WordPanel"
import type { LabFormat } from "./lib/types"

const PINS = {
  pages: "0.6.7",
  slides: "0.6.4",
  reactDocx: "0.16.0",
  reactXlsx: "0.27.0",
  reactPptx: "0.8.0",
} as const

const SAMPLE_PATHS: Record<LabFormat, { path: string; name: string }> = {
  word: { path: "./samples/lab-report.docx", name: "lab-report.docx" },
  excel: { path: "./samples/crazy-chart-zoo-subtypes.xlsx", name: "crazy-chart-zoo-subtypes.xlsx" },
  powerpoint: { path: "./samples/generative-ai.pptx", name: "generative-ai.pptx" },
}

export function App() {
  const [format, setFormat] = useState<LabFormat>("word")
  const [error, setError] = useState("")
  const [files, setFiles] = useState<Record<LabFormat, { name: string; bytes: ArrayBuffer } | null>>({
    word: null,
    excel: null,
    powerpoint: null,
  })
  const [excelMetrics, setExcelMetrics] = useState(makeInitialExcelMetrics("", 0))
  const [excelInspector, setExcelInspector] = useState<unknown>(null)

  const loadSample = useCallback(async (target: LabFormat) => {
    const sample = SAMPLE_PATHS[target]
    const res = await fetch(sample.path)
    if (!res.ok) throw new Error(`Sample ${sample.path} (${res.status})`)
    const bytes = await res.arrayBuffer()
    setFiles((prev) => ({ ...prev, [target]: { name: sample.name, bytes } }))
    if (target === "excel") {
      setExcelMetrics(makeInitialExcelMetrics(sample.name, bytes.byteLength))
    }
  }, [])

  useEffect(() => {
    void loadSample("word").catch((err) => {
      setError(err instanceof Error ? err.message : "Failed to load samples")
    })
    void loadSample("excel").catch(() => undefined)
    void loadSample("powerpoint").catch(() => undefined)
  }, [loadSample])

  const onFile = useCallback((target: LabFormat, name: string, bytes: ArrayBuffer) => {
    setError("")
    setFormat(target)
    setFiles((prev) => ({ ...prev, [target]: { name, bytes } }))
    if (target === "excel") {
      setExcelMetrics(makeInitialExcelMetrics(name, bytes.byteLength))
    }
  }, [])

  const active = files[format]
  const pinLine = useMemo(
    () =>
      `@extend-ai/pages@${PINS.pages}, @extend-ai/slides@${PINS.slides}, @extend-ai/react-docx@${PINS.reactDocx}, @extend-ai/react-xlsx@${PINS.reactXlsx}, @extend-ai/react-pptx@${PINS.reactPptx}`,
    [],
  )

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Extend Office Kit Lab</h1>
          <p className="lede">
            Local Word, Excel, and PowerPoint parsing and viewing with pinned{" "}
            <code>@extend-ai</code> packages (Rust → WebAssembly in the browser).
          </p>
          <p className="muted pins">{pinLine}</p>
          <p className="links">
            <a href="https://github.com/extend-hq/office-kit" rel="noopener" target="_blank">
              office-kit
            </a>
            {" · "}
            <a href="https://www.extend.ai/officekit" rel="noopener" target="_blank">
              extend.ai/officekit
            </a>
            {" · "}
            <a href="https://docs.extend.ai/office-kit/overview" rel="noopener" target="_blank">
              docs
            </a>
            {" · "}
            <a
              href="https://x.com/kushalbyatnal/status/2135424027992666562"
              rel="noopener"
              target="_blank"
            >
              scout post
            </a>
          </p>
        </div>
        <FileLoader activeFormat={format} onFile={onFile} onError={setError} />
      </header>

      {error ? <p className="banner banner--error">{error}</p> : null}

      <nav className="format-tabs" aria-label="Office format">
        {(
          [
            ["word", "Word"],
            ["excel", "Excel"],
            ["powerpoint", "PowerPoint"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={format === id ? "tab tab--active" : "tab"}
            onClick={() => setFormat(id)}
          >
            {label}
          </button>
        ))}
        <button type="button" className="btn btn--small tab-action" onClick={() => void loadSample(format)}>
          Reload sample
        </button>
      </nav>

      <main className="main">
        {format === "word" && active ? (
          <WordPanel fileBytes={active.bytes} fileName={active.name} key={`${active.name}:${active.bytes.byteLength}`} />
        ) : null}
        {format === "excel" && active ? (
          <>
            <ExcelPanel
              fileBytes={active.bytes}
              fileName={active.name}
              onInspector={setExcelInspector}
              onMetrics={setExcelMetrics}
            />
            <ExcelPanelFooter metrics={excelMetrics} inspector={excelInspector} />
          </>
        ) : null}
        {format === "powerpoint" && active ? (
          <PowerPointPanel fileBytes={active.bytes} fileName={active.name} />
        ) : null}
        {!active ? <p className="muted">Loading sample…</p> : null}
      </main>
    </div>
  )
}