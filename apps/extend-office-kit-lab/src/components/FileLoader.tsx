import { useCallback, useRef } from "react"
import { isSupportedOfficeFile } from "../lib/safe"
import type { LabFormat } from "../lib/types"

type Props = {
  activeFormat: LabFormat
  onFile: (format: LabFormat, name: string, bytes: ArrayBuffer) => void
  onError: (message: string) => void
}

const ACCEPT = ".docx,.doc,.odt,.xlsx,.pptx,.ppt,.odp"

export function FileLoader({ activeFormat, onFile, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  const ingest = useCallback(
    (file: File) => {
      if (!isSupportedOfficeFile(file.name)) {
        onError("Unsupported file type. Use DOCX, XLSX, PPTX, or related OpenDocument formats.")
        return
      }
      void file.arrayBuffer().then((bytes) => {
        const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase()
        let format: LabFormat = activeFormat
        if (ext === ".xlsx") format = "excel"
        else if (ext === ".pptx" || ext === ".ppt" || ext === ".odp") format = "powerpoint"
        else format = "word"
        onFile(format, file.name, bytes)
      })
    },
    [activeFormat, onFile, onError],
  )

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      const file = event.dataTransfer.files[0]
      if (file) ingest(file)
    },
    [ingest],
  )

  return (
    <div
      className="file-loader"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) ingest(file)
          e.target.value = ""
        }}
      />
      <button type="button" className="btn" onClick={() => inputRef.current?.click()}>
        Choose file
      </button>
      <span className="muted">or drop a local office file (browser only, no upload)</span>
    </div>
  )
}