import { useMemo, useRef, useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  buildConverterFlags,
  DEFAULT_CONVERTER_STATE,
  INITIAL_CONVERTER_UI,
  type ConverterFormState,
  type ConverterUiState,
} from "@/lib/converter-state"
import { detectSplatFileType } from "@/lib/file-types"

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export function ConverterPanel() {
  const [form, setForm] = useState<ConverterFormState>(DEFAULT_CONVERTER_STATE)
  const [ui, setUi] = useState<ConverterUiState>(INITIAL_CONVERTER_UI)
  const downloadRef = useRef<{ blob: Blob; name: string } | null>(null)
  const isolated = typeof crossOriginIsolated !== "undefined" ? crossOriginIsolated : false

  const canConvert = useMemo(() => isolated, [isolated])

  async function runConversion(file: File) {
    const ext = detectSplatFileType(file.name)
    if (ext !== "ply" && ext !== "spz") {
      setUi({
        ...INITIAL_CONVERTER_UI,
        phase: "error",
        error: "Converter accepts PLY or SPZ only.",
      })
      return
    }
    setUi({
      ...INITIAL_CONVERTER_UI,
      phase: "running",
      statusLine: `Starting ${form.format.toUpperCase()} conversion…`,
    })
    downloadRef.current = null

    const { convertFile } = await import("gaussian-splat-lite/converter")
    try {
      const workingDirectory = await navigator.storage.getDirectory()
      const flags = buildConverterFlags(form)
      const { directory, entryPath } = await convertFile(file, {
        format: form.format,
        memoryBudget: form.memoryBudgetGiB,
        workingDirectory,
        flags,
        onProgress: (event) => {
          if ("progress" in event) {
            setUi((prev) => ({
              ...prev,
              phase: "running",
              progressPercent: Math.round(event.progress.percent),
              statusLine: event.progress.line,
            }))
          } else if ("log" in event && event.level === "error") {
            setUi((prev) => ({
              ...prev,
              phase: "error",
              error: event.log,
            }))
          }
        },
      })
      const handle = await directory.getFileHandle(entryPath)
      const outFile = await handle.getFile()
      downloadRef.current = { blob: outFile, name: entryPath.split("/").pop() ?? entryPath }
      setUi({
        phase: "done",
        progressPercent: 100,
        statusLine: "Conversion finished.",
        outputBytes: outFile.size,
        outputName: downloadRef.current.name,
        error: null,
      })
    } catch (error) {
      setUi({
        ...INITIAL_CONVERTER_UI,
        phase: "error",
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  function onFileInput(files: FileList | null) {
    const file = files?.[0]
    if (file) void runConversion(file)
  }

  function downloadOutput() {
    const payload = downloadRef.current
    if (!payload) return
    const url = URL.createObjectURL(payload.blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = payload.name
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>In-browser converter</CardTitle>
        <CardDescription>
          Uses <code className="text-[10px]">gaussian-splat-lite/converter</code> (PLY/SPZ → RAD or
          SOG with LOD). Requires COOP/COEP —{" "}
          {isolated ? "active on this origin." : "not active; conversion disabled."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label htmlFor="conv-format">Output format</Label>
            <select
              id="conv-format"
              className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              value={form.format}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  format: e.target.value as ConverterFormState["format"],
                }))
              }
              disabled={ui.phase === "running"}
            >
              <option value="rad">RAD (streaming LOD)</option>
              <option value="sog">SOG v3 LOD</option>
            </select>
          </div>
          <div>
            <Label htmlFor="conv-mem">Memory budget (GiB)</Label>
            <input
              id="conv-mem"
              type="number"
              min={1}
              max={16}
              step={0.5}
              className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              value={form.memoryBudgetGiB}
              onChange={(e) =>
                setForm((f) => ({ ...f, memoryBudgetGiB: Number(e.target.value) || 2 }))
              }
              disabled={ui.phase === "running"}
            />
          </div>
          <div>
            <Label htmlFor="conv-lod">LOD base</Label>
            <input
              id="conv-lod"
              type="number"
              min={1.1}
              max={16}
              step={0.05}
              className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
              value={form.lodBase}
              onChange={(e) => setForm((f) => ({ ...f, lodBase: Number(e.target.value) || 1.75 }))}
              disabled={ui.phase === "running"}
            />
          </div>
          {form.format === "rad" ? (
            <label className="mt-5 flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={form.radChunked}
                onChange={(e) => setForm((f) => ({ ...f, radChunked: e.target.checked }))}
                disabled={ui.phase === "running"}
              />
              RAD chunked (.rad + .radc)
            </label>
          ) : null}
        </div>

        <div
          className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (!canConvert) return
            onFileInput(e.dataTransfer.files)
          }}
        >
          <p className="mb-2 text-muted-foreground">{ui.statusLine}</p>
          {ui.phase === "running" ? (
            <div className="mb-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${ui.progressPercent}%` }}
              />
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!canConvert || ui.phase === "running"}
              onClick={() => document.getElementById("conv-file")?.click()}
            >
              {ui.phase === "running" ? (
                <Loader2 className="animate-spin" />
              ) : (
                "Choose PLY/SPZ"
              )}
            </Button>
            <input
              id="conv-file"
              type="file"
              accept=".ply,.spz"
              className="hidden"
              onChange={(e) => onFileInput(e.target.files)}
            />
            {ui.phase === "done" && downloadRef.current ? (
              <Button type="button" variant="outline" onClick={downloadOutput}>
                <Download />
                Download {ui.outputName}
                {ui.outputBytes != null ? ` (${formatBytes(ui.outputBytes)})` : ""}
              </Button>
            ) : null}
          </div>
          {ui.error ? <p className="mt-2 text-destructive">{ui.error}</p> : null}
        </div>
      </CardContent>
    </Card>
  )
}