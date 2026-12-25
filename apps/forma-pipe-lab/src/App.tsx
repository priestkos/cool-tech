import { Download, Play, RefreshCw } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  EXPORT_FORMATS,
  exportFromSession,
  downloadBytes,
} from "@/features/forma/export-bytes"
import { listTagKeys } from "@/features/forma/face-highlight"
import { getFormaEngine } from "@/features/forma/forma-client"
import { FACE_SELECTORS, type FaceSelector } from "@/features/forma/selectors"
import { FormaPreview } from "@/features/lab/FormaPreview"
import { MeshViewer } from "@/features/lab/MeshViewer"
import { usePipeLab } from "@/features/lab/usePipeLab"

export default function App() {
  const lab = usePipeLab()
  const inv = lab.evalResult?.invariants
  const tags = listTagKeys(inv?.tags)

  const handleExport = async (format: (typeof EXPORT_FORMATS)[number]["format"]) => {
    const engine = await getFormaEngine()
    const session = engine.createSession()
    try {
      session.eval(lab.effectiveSource, { strict: true, dialect: "pipe" })
      const bytes = exportFromSession(session, format)
      const meta = EXPORT_FORMATS.find((f) => f.format === format)
      if (meta) {
        downloadBytes(bytes, `forma-part.${meta.extension}`, meta.mime)
      }
    } finally {
      session.free()
    }
  }

  const scrubValue = lab.scrubIndex ?? Math.max(0, lab.stages.length - 1)

  return (
    <div className="mx-auto flex min-h-svh max-w-[1680px] flex-col gap-3 p-3 md:gap-4 md:p-4 lg:h-svh lg:max-h-svh lg:flex-row lg:overflow-hidden">
      <aside className="flex w-full flex-col gap-3 lg:max-h-full lg:max-w-md lg:shrink-0 lg:overflow-y-auto">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">Forma Pipe Lab</h1>
          <p className="text-xs text-muted-foreground">
            Real{" "}
            <code className="text-[10px]">sculta-3d@0.4.7</code> WASM · Sculta-Pipe
            editor · three.js + CPU 4-view preview
          </p>
        </header>

        <Tabs defaultValue="editor">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="editor">Pipe</TabsTrigger>
            <TabsTrigger value="stats">Stats</TabsTrigger>
          </TabsList>
          <TabsContent value="editor" className="mt-2 space-y-3">
            <div className="flex flex-wrap gap-2">
              {lab.presets.map((preset) => (
                <Button
                  key={preset.slug}
                  size="sm"
                  variant="secondary"
                  onClick={() => lab.loadPreset(preset.slug)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pipe-editor">Forma-Pipe script</Label>
              <textarea
                id="pipe-editor"
                className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/30 min-h-[220px] w-full rounded-lg border px-3 py-2 font-mono text-xs leading-relaxed shadow-sm outline-none focus-visible:ring-[2px]"
                spellCheck={false}
                value={lab.source}
                onChange={(e) => {
                  lab.setSource(e.target.value)
                  lab.setScrubIndex(null)
                }}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="face-selector">Face selector highlight</Label>
              <select
                id="face-selector"
                className="border-input bg-background h-9 w-full rounded-lg border px-2 text-sm shadow-sm"
                value={lab.faceSelector ?? ""}
                onChange={(e) =>
                  lab.setFaceSelector(
                    e.target.value ? (e.target.value as FaceSelector) : null
                  )
                }
              >
                <option value="">None</option>
                {FACE_SELECTORS.map((sel) => (
                  <option key={sel} value={sel}>
                    {sel}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground">
                Uses Forma&apos;s{" "}
                <code className="text-[10px]">mat(..., faces=)</code> face selectors
                ({`top`}, {`bottom`}, {`sides`}, {`all`}). Edge names like{" "}
                <code className="text-[10px]">top_rim</code> apply to{" "}
                <code className="text-[10px]">bevel()</code>, not material faces.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Pipeline scrubber</Label>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => lab.setScrubIndex(null)}
                >
                  <Play className="size-3" />
                  Full pipe
                </Button>
              </div>
              {lab.stages.length > 0 ? (
                <>
                  <Slider
                    min={0}
                    max={lab.stages.length - 1}
                    step={1}
                    value={[scrubValue]}
                    onValueChange={(v) => {
                      const next = Array.isArray(v) ? v[0] : v
                      lab.setScrubIndex(typeof next === "number" ? next : 0)
                    }}
                  />
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {lab.stages[scrubValue]?.label}: {lab.stages[scrubValue]?.op}
                  </p>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">No pipe stages parsed.</p>
              )}
            </div>

            {lab.error ? (
              <p className="rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1.5 text-xs text-destructive">
                {lab.error}
              </p>
            ) : null}
          </TabsContent>

          <TabsContent value="stats" className="mt-2 space-y-3">
            <Card size="sm">
              <CardHeader>
                <CardTitle className="text-sm">Mesh invariants</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2 text-xs">
                <Stat label="Vertices" value={inv?.verts} />
                <Stat label="Triangles" value={inv?.tris} />
                <Stat label="Faces" value={inv?.faces} />
                <Stat
                  label="Watertight"
                  value={inv ? (inv.watertight ? "yes" : "no") : "—"}
                />
                <Stat label="Volume" value={inv?.volume?.toFixed(3)} />
                <Stat label="Genus" value={inv?.genus} />
              </CardContent>
            </Card>
            {inv?.bbox_min && inv?.bbox_max ? (
              <p className="font-mono text-[11px] text-muted-foreground">
                bbox [{inv.bbox_min.map((n) => n.toFixed(2)).join(", ")}] → [
                {inv.bbox_max.map((n) => n.toFixed(2)).join(", ")}]
              </p>
            ) : null}
            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-[10px]">
                    {tag} ({inv?.tags?.[tag] ?? 0})
                  </Badge>
                ))}
              </div>
            ) : null}
          </TabsContent>
        </Tabs>

        <Separator />

        <div className="flex flex-wrap gap-2">
          {EXPORT_FORMATS.map((fmt) => (
            <Button
              key={fmt.format}
              size="sm"
              variant="outline"
              disabled={!!lab.error || !lab.evalResult}
              onClick={() => void handleExport(fmt.format)}
            >
              <Download className="size-3.5" />
              {fmt.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => lab.rerun()}>
            <RefreshCw className="size-3.5" />
            Re-eval
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          STEP export uses sculta-3d&apos;s faceted ISO 10303-21 WASM exporter
          (planar faces, no analytic NURBS).
        </p>
      </aside>

      <main className="flex min-h-[420px] flex-1 flex-col gap-3 lg:min-h-0">
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1.2fr_0.8fr]">
          <MeshViewer glb={lab.evalResult?.glb ?? null} loading={lab.loading} />
          <FormaPreview png={lab.evalResult?.png ?? null} />
        </div>
        {lab.evalResult?.observation.text ? (
          <pre className="max-h-28 overflow-auto rounded-lg border bg-muted/30 p-2 font-mono text-[10px] leading-relaxed text-muted-foreground">
            {lab.evalResult.observation.text}
          </pre>
        ) : null}
      </main>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number | undefined }) {
  return (
    <>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono font-medium">{value ?? "—"}</span>
    </>
  )
}
