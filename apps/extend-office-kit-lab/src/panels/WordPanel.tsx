import { loadPages } from "@extend-ai/pages"
import {
  DocxEditorViewer,
  extractDocumentBlocks,
  initWasm,
  parseDocxForViewer,
  useDocxEditor,
} from "@extend-ai/react-docx"
import { useCallback, useEffect, useState } from "react"
import { JsonTree } from "../components/JsonTree"
import { ParseReadings } from "../components/ParseReadings"
import { emptyMetrics, type ParseMetrics } from "../lib/types"

type Props = {
  fileBytes: ArrayBuffer | null
  fileName: string
}

export function WordPanel({ fileBytes, fileName }: Props) {
  const viewEditor = useDocxEditor()
  const editEditor = useDocxEditor()
  const [metrics, setMetrics] = useState<ParseMetrics>(() => emptyMetrics(fileName))
  const [inspector, setInspector] = useState<unknown>(null)
  const [exportStatus, setExportStatus] = useState("")

  useEffect(() => {
    if (!fileBytes) return
    let active = true

    void (async () => {
      const wasmStart = performance.now()
      await initWasm()
      const wasmInitMs = performance.now() - wasmStart

      const parseStart = performance.now()
      const parsed = await parseDocxForViewer(fileBytes, { fileName })
      const parseMs = performance.now() - parseStart

      let bundleParseMs: number | null = null
      let blockCount: number | null = null
      try {
        const pages = await loadPages()
        const bundleStart = performance.now()
        const bundleText = pages.parse_document_bundle_wasm(new Uint8Array(fileBytes), "{}")
        bundleParseMs = performance.now() - bundleStart
        const bundle = JSON.parse(bundleText) as { blocks?: unknown[] }
        blockCount = Array.isArray(bundle.blocks) ? bundle.blocks.length : null
      } catch {
        bundleParseMs = null
      }

      const blocks = await extractDocumentBlocks(parsed.model)
      if (!active) {
        parsed.dispose()
        return
      }

      setInspector(blocks)
      setMetrics({
        fileName,
        fileBytes: fileBytes.byteLength,
        wasmInitMs,
        parseMs,
        bundleParseMs,
        blockCount,
        slideCount: null,
        docxTimings: parsed.timings,
        detail: "Structured document blocks via extractDocumentBlocks.",
      })

      const fileObj = new File([fileBytes], fileName, {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
      await viewEditor.importDocxFile(fileObj)
      await editEditor.importDocxFile(fileObj)
      parsed.dispose()
    })()

    return () => {
      active = false
    }
    // Controllers are replaced each render; imports target the latest instance for this mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed remount via parent
  }, [fileBytes, fileName])

  const exportDocx = useCallback(async () => {
    try {
      setExportStatus("Exporting…")
      const bytes = await editEditor.getDocxBytes()
      const blob = new Blob([bytes], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = fileName.replace(/\.docx$/i, "") + "-edited.docx"
      a.click()
      URL.revokeObjectURL(url)
      setExportStatus(`Exported ${bytes.byteLength.toLocaleString()} bytes`)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Export failed"
      setExportStatus(message)
    }
  }, [editEditor, fileName])

  return (
    <div className="format-panel">
      <div className="split-panes">
        <div className="pane">
          <h3 className="pane-title">Viewer (read-only)</h3>
          <div className="docx-surface">
            <DocxEditorViewer editor={viewEditor} mode="read-only" />
          </div>
        </div>
        <div className="pane">
          <div className="pane-header">
            <h3 className="pane-title">Editor</h3>
            <button type="button" className="btn btn--small" onClick={() => void exportDocx()}>
              Export DOCX
            </button>
          </div>
          <p className="muted pane-hint">Edits apply to the model; export downloads the edited file.</p>
          {exportStatus ? <p className="status-line">{exportStatus}</p> : null}
          <div className="docx-surface">
            <DocxEditorViewer editor={editEditor} mode="edit" />
          </div>
        </div>
      </div>
      <div className="below-panes">
        <ParseReadings metrics={metrics} />
        <section className="inspector-section">
          <h3 className="section-title">Document blocks</h3>
          <JsonTree data={inspector} label="blocks" />
        </section>
      </div>
    </div>
  )
}