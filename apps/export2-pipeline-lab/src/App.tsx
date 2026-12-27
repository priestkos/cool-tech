import { Download, FileImage, Layers, Loader2, Palette, Upload } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { AssetInspection } from "@/export2/types"
import {
  DEFAULT_TOGGLES,
  bundledSamples,
  exportFileName,
  inspectBytes,
  revokePreviewUrls,
  runPipeline,
  sampleToBytes,
  type InspectState,
  type PipelineToggles,
  type ProcessPreview,
} from "@/lib/pipeline-lab"
import { cn } from "@/lib/utils"

function InspectionPanel({ inspection }: { inspection: AssetInspection }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{inspection.format}</Badge>
        <Badge variant="outline">{inspection.kind}</Badge>
        <Badge variant="outline">{inspection.byte_size.toLocaleString()} B</Badge>
        {inspection.width != null && inspection.height != null ? (
          <Badge variant="outline">
            {inspection.width}×{inspection.height}
          </Badge>
        ) : null}
      </div>
      {inspection.layers.length > 0 ? (
        <div className="space-y-1">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Layers</p>
          <ul className="max-h-28 space-y-0.5 overflow-auto rounded-md border bg-muted/30 p-2 text-xs">
            {inspection.layers.map((layer) => (
              <li key={`${layer.name}-${layer.layer_type}`} className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{layer.name}</span>
                <span className="text-muted-foreground shrink-0">
                  {layer.visible ? "visible" : "hidden"} · {layer.layer_type}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {inspection.colors.length > 0 ? (
        <div className="space-y-1">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Colors</p>
          <div className="flex flex-wrap gap-1.5">
            {inspection.colors.slice(0, 12).map((color) => (
              <span
                key={color}
                className="inline-flex items-center gap-1 rounded-full border bg-card px-2 py-0.5 text-xs"
                title={color}
              >
                <span
                  className="size-3 rounded-full border"
                  style={{ backgroundColor: color.startsWith("#") ? color : undefined }}
                />
                {color}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {inspection.scene3d ? (
        <div className="space-y-1">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">3D materials</p>
          <ul className="max-h-32 space-y-1 overflow-auto rounded-md border bg-muted/30 p-2 text-xs">
            {inspection.scene3d.materials.map((mat) => (
              <li key={mat.index} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{mat.name}</span>
                <span className="text-muted-foreground">
                  base {mat.base_color} · {mat.has_texture ? "textured" : "solid"}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs">
            {inspection.scene3d.mesh_count} meshes · {inspection.scene3d.triangle_count} tris
          </p>
        </div>
      ) : null}
    </div>
  )
}

function PreviewPane({
  label,
  url,
  emptyHint,
}: {
  label: string
  url: string | null
  emptyHint: string
}) {
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">{label}</p>
      <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border bg-muted/20">
        {url ? (
          <img src={url} alt="" className="max-h-full max-w-full object-contain" />
        ) : (
          <p className="text-muted-foreground px-4 text-center text-sm">{emptyHint}</p>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const samples = useMemo(() => bundledSamples(), [])
  const [toggles, setToggles] = useState<PipelineToggles>(DEFAULT_TOGGLES)
  const togglesRef = useRef(toggles)
  togglesRef.current = toggles
  const [inspect, setInspect] = useState<InspectState | null>(null)
  const [preview, setPreview] = useState<ProcessPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string>("Load a bundled sample or drop a creative file.")
  const [engineReady, setEngineReady] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const filePickSeqRef = useRef(0)
  const assetSeqRef = useRef(0)
  const pipelineSeqRef = useRef(0)
  const blobUrlsRef = useRef<Set<string>>(new Set())

  const trackBlobUrl = useCallback((url: string | null) => {
    if (url) blobUrlsRef.current.add(url)
    return url
  }, [])

  const releaseBlobUrls = useCallback((...urls: Array<string | null | undefined>) => {
    for (const u of urls) {
      if (u && blobUrlsRef.current.has(u)) {
        URL.revokeObjectURL(u)
        blobUrlsRef.current.delete(u)
      }
    }
  }, [])

  useEffect(() => {
    return () => {
      for (const u of blobUrlsRef.current) {
        URL.revokeObjectURL(u)
      }
      blobUrlsRef.current.clear()
    }
  }, [])

  const refreshPipeline = useCallback(
    async (state: InspectState, nextToggles: PipelineToggles, seq: number) => {
      setStatus("Running export2-wasm pipeline…")
      try {
        const next = await runPipeline({
          bytes: state.bytes,
          fileName: state.fileName,
          toggles: nextToggles,
        })
        if (seq !== pipelineSeqRef.current) {
          revokePreviewUrls(next.beforeUrl, next.afterUrl, next.heatmapUrl)
          return
        }
        setPreview((prev) => {
          releaseBlobUrls(prev?.beforeUrl, prev?.afterUrl, prev?.heatmapUrl)
          trackBlobUrl(next.beforeUrl)
          trackBlobUrl(next.afterUrl)
          trackBlobUrl(next.heatmapUrl)
          return next
        })
        setStatus(
          next.result.appliedOps.length > 0
            ? `Applied ${next.result.appliedOps.length} ops → ${next.result.outputFormat}`
            : `No structural ops (passthrough ${next.result.outputFormat}).`,
        )
      } catch {
        if (seq !== pipelineSeqRef.current) return
        setPreview((prev) => {
          releaseBlobUrls(prev?.beforeUrl, prev?.afterUrl, prev?.heatmapUrl)
          return null
        })
        setStatus("Pipeline failed. Try another format or toggle fewer ops.")
      }
    },
    [releaseBlobUrls, trackBlobUrl],
  )

  const loadBytes = useCallback(
    async (bytes: Uint8Array, fileName: string) => {
      const seq = ++assetSeqRef.current
      ++pipelineSeqRef.current
      setBusy(true)
      setStatus("Inspecting with export2-wasm…")
      try {
        const state = await inspectBytes(bytes, fileName)
        if (seq !== assetSeqRef.current) {
          revokePreviewUrls(state.previewUrl)
          return
        }
        setInspect((prev) => {
          releaseBlobUrls(prev?.previewUrl)
          trackBlobUrl(state.previewUrl)
          return state
        })
        setEngineReady(true)
        const pipelineSeq = ++pipelineSeqRef.current
        await refreshPipeline(state, togglesRef.current, pipelineSeq)
      } catch {
        if (seq !== assetSeqRef.current) return
        setInspect((prev) => {
          releaseBlobUrls(prev?.previewUrl)
          return null
        })
        setPreview((prev) => {
          releaseBlobUrls(prev?.beforeUrl, prev?.afterUrl, prev?.heatmapUrl)
          return null
        })
        setStatus("Inspect failed. Ensure export2_wasm.wasm loaded and the file is supported.")
      } finally {
        if (seq === assetSeqRef.current) setBusy(false)
      }
    },
    [refreshPipeline, releaseBlobUrls, trackBlobUrl],
  )

  const onPickSample = (sampleId: string) => {
    if (busy) return
    const sample = samples.find((s) => s.id === sampleId)
    if (!sample) return
    ++filePickSeqRef.current
    void loadBytes(sampleToBytes(sample), sample.name)
  }

  const onFileChange = (file: File | null, input?: HTMLInputElement | null) => {
    if (!file || busy) return
    const pickSeq = ++filePickSeqRef.current
    ++assetSeqRef.current
    setBusy(true)
    void file
      .arrayBuffer()
      .then((buf) => {
        if (pickSeq !== filePickSeqRef.current) return
        return loadBytes(new Uint8Array(buf), file.name)
      })
      .catch(() => {
        if (pickSeq !== filePickSeqRef.current) return
        setStatus("Could not read the selected file.")
        setBusy(false)
      })
    if (input) input.value = ""
  }

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault()
    if (busy) return
    const file = event.dataTransfer.files[0]
    if (file) onFileChange(file)
  }

  useEffect(() => {
    if (!inspect) return
    const seq = ++pipelineSeqRef.current
    setBusy(true)
    void refreshPipeline(inspect, toggles, seq).finally(() => {
      if (seq === pipelineSeqRef.current) setBusy(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rerun pipeline on toggle changes only; new inspect runs in loadBytes
  }, [toggles, refreshPipeline])

  const exportOutput = () => {
    if (!preview?.result.outputBytesRaw.length || !inspect) return
    const name = exportFileName(inspect.fileName, preview.result.outputFormat)
    const raw = preview.result.outputBytesRaw
    const blob = new Blob(
      [raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer],
      { type: "application/octet-stream" },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = name
    a.click()
    URL.revokeObjectURL(url)
    setStatus(`Downloaded ${name}`)
  }

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <header className="border-b bg-card/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-primary text-xs font-semibold tracking-widest uppercase">Export²</p>
            <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">Pipeline Lab</h1>
            <p className="text-muted-foreground mt-1 max-w-xl text-sm">
              Static workbench for the pinned export2-wasm engine: inspect creative files, chain strip / recolor / resize,
              preview before & after, export in one click.
            </p>
          </div>
          <Badge variant={engineReady ? "default" : "secondary"}>
            {engineReady ? "WASM ready" : "WASM idle"}
          </Badge>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Upload className="size-4" />
                Assets
              </CardTitle>
              <CardDescription>Bundled SVG, raster, GLB, and ASE palette samples — or drop your own file.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {samples.map((sample) => (
                  <Button
                    key={sample.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => onPickSample(sample.id)}
                  >
                    {sample.label}
                  </Button>
                ))}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept=".svg,.png,.jpg,.jpeg,.webp,.gif,.glb,.gltf,.ase,.gpl,.aco,.lottie,.json"
                disabled={busy}
                onChange={(e) => onFileChange(e.target.files?.[0] ?? null, e.target)}
              />
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
                className={cn(
                  "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-center",
                  busy ? "opacity-60" : "hover:bg-muted/40",
                )}
              >
                <FileImage className="text-muted-foreground size-8" />
                <p className="text-sm font-medium">Drag & drop a creative file</p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Browse files
                </Button>
                <p className="text-muted-foreground text-xs">Runs entirely in export2-wasm (no upload).</p>
              </div>
              <p className="text-muted-foreground text-xs" aria-live="polite">
                {busy ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-3 animate-spin" />
                    Working…
                  </span>
                ) : (
                  status
                )}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Layers className="size-4" />
                Pipeline toggles
              </CardTitle>
              <CardDescription>Chained structural edits applied before export.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(
                [
                  ["stripHiddenLayers", "Strip hidden layers", "Removes hidden SVG/Lottie/PSD layers."],
                  ["recolorBrandRed", "Recolor brand reds → blue", "Maps sample reds to studio blues (tolerance 0.12)."],
                  ["resizeTo512", "Resize long edge to 512 px", "Fit resize for raster/vector targets."],
                ] as const
              ).map(([key, title, hint]) => (
                <label key={key} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={toggles[key]}
                    onChange={(e) => setToggles((t) => ({ ...t, [key]: e.target.checked }))}
                    disabled={!inspect || busy}
                  />
                  <span>
                    <span className="block text-sm font-medium">{title}</span>
                    <span className="text-muted-foreground block text-xs">{hint}</span>
                  </span>
                </label>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Inspection</CardTitle>
              <CardDescription>Layers, swatches, dimensions, and 3D materials from export2 inspect.</CardDescription>
            </CardHeader>
            <CardContent>
              {inspect ? (
                <InspectionPanel inspection={inspect.inspection} />
              ) : (
                <p className="text-muted-foreground text-sm">Select a sample or drop a file to inspect.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="text-lg">Before / after</CardTitle>
                <CardDescription>Rasterized previews and optional diff heatmap.</CardDescription>
              </div>
              <Button type="button" size="sm" disabled={!preview?.result.outputBytesRaw.length || busy} onClick={exportOutput}>
                <Download className="size-4" />
                Export
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <PreviewPane label="Before" url={preview?.beforeUrl ?? inspect?.previewUrl ?? null} emptyHint="No preview yet" />
                <PreviewPane label="After" url={preview?.afterUrl ?? null} emptyHint="Run pipeline to preview output" />
              </div>
              {preview?.heatmapUrl ? (
                <>
                  <Separator />
                  <PreviewPane label="Diff heatmap" url={preview.heatmapUrl} emptyHint="" />
                </>
              ) : null}
              {preview?.result.appliedOps.length ? (
                <div className="rounded-md border bg-muted/30 p-3 text-xs">
                  <p className="text-muted-foreground mb-1 font-medium uppercase">Applied ops</p>
                  <ul className="list-disc space-y-0.5 pl-4">
                    {preview.result.appliedOps.map((op) => (
                      <li key={op}>{op}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <p className="text-muted-foreground flex items-center gap-2 text-xs">
            <Palette className="size-3.5" />
            Upstream wrong-nebula/export2 @ 8c2c2e5 · MIT · WASM only (no Clipen/Hullyeah).
          </p>
        </section>
      </main>
    </div>
  )
}