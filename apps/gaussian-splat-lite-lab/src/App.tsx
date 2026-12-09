import { useCallback, useRef, useState } from "react"
import { Camera, ImageDown, Upload } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ConverterPanel } from "@/features/converter/ConverterPanel"
import type { SplatViewportHandle } from "@/features/splat/SplatViewport"
import { SplatViewport } from "@/features/splat/SplatViewport"
import type { CameraMode, EngineStats, RenderBackend } from "@/features/splat/splat-engine"
import { BUNDLED_SCENES, type BundledSceneId } from "@/lib/scenes"
import { isSplatFileName } from "@/lib/file-types"

const initialStats: EngineStats = {
  fps: 0,
  splatCount: 0,
  backendLabel: "…",
  webgpuAvailable: false,
  usingWebgpu: false,
  isolated: false,
  stream: null,
}

export default function App() {
  const handleRef = useRef<SplatViewportHandle | null>(null)
  const [stats, setStats] = useState<EngineStats>(initialStats)
  const [sceneLabel, setSceneLabel] = useState("Orbital shell (PLY)")
  const [backend, setBackend] = useState<RenderBackend>("webgpu")
  const [cameraMode, setCameraMode] = useState<CameraMode>("orbit")
  const [toast, setToast] = useState<string | null>(null)

  const onReady = useCallback((handle: SplatViewportHandle) => {
    handleRef.current = handle
  }, [])

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(null), 3500)
  }, [])

  const loadBundled = (id: BundledSceneId) => {
    void handleRef.current?.loadBundled(id)
  }

  const onUserFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    if (!isSplatFileName(file.name)) {
      showToast("Expected .ply, .spz, .sog, or .rad")
      return
    }
    void handleRef.current?.loadUserFile(file)
  }

  const toggleBackend = () => {
    const next: RenderBackend = backend === "webgpu" ? "webgl2" : "webgpu"
    setBackend(next)
    void handleRef.current?.setBackend(next)
  }

  const toggleCamera = () => {
    const next: CameraMode = cameraMode === "orbit" ? "fly" : "orbit"
    setCameraMode(next)
    handleRef.current?.setCameraMode(next)
  }

  const saveScreenshot = () => {
    const data = handleRef.current?.screenshotPng()
    if (!data) {
      showToast("Screenshot failed")
      return
    }
    const anchor = document.createElement("a")
    anchor.href = data
    anchor.download = `gsl-lab-${Date.now()}.png`
    anchor.click()
  }

  const stream = stats.stream
  const lodPct = stream ? Math.round(stream.loadProgress * 100) : null

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b border-border px-4 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Gaussian Splat Lite Lab</h1>
            <p className="text-xs text-muted-foreground">
              Streaming RAD LOD · in-browser converter · gaussian-splat-lite@1.11.1
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={stats.webgpuAvailable ? "secondary" : "outline"}>
              WebGPU {stats.webgpuAvailable ? "available" : "unavailable"}
            </Badge>
            <Badge variant="outline">{stats.backendLabel}</Badge>
            <Badge variant={stats.isolated ? "secondary" : "destructive"}>
              COOP/COEP {stats.isolated ? "on" : "off"}
            </Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="flex min-h-[50vh] flex-col gap-3">
          <div className="relative overflow-hidden rounded-xl border border-border">
            <SplatViewport
              onReady={onReady}
              onStats={setStats}
              onSceneLabel={setSceneLabel}
              onError={showToast}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap justify-between gap-2 p-2 text-[10px]">
              <span className="rounded-md bg-background/85 px-2 py-1 backdrop-blur-sm">
                {sceneLabel} · {stats.splatCount.toLocaleString()} splats · {stats.fps} FPS
              </span>
              {stream ? (
                <span className="rounded-md bg-primary/90 px-2 py-1 text-primary-foreground backdrop-blur-sm">
                  LOD loading {lodPct}% · visible {stream.visibleSplats.toLocaleString()} · chunks{" "}
                  {stream.loadingChunks} · LOD pass {stream.lodTimeMs.toFixed(1)} ms
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={toggleBackend}>
              Backend: {backend === "webgpu" ? "WebGPU" : "WebGL2 (force)"}
            </Button>
            <Button type="button" variant="outline" onClick={toggleCamera}>
              <Camera />
              {cameraMode === "orbit" ? "Orbit (drag)" : "Fly (WASD/QE)"}
            </Button>
            <Button type="button" onClick={saveScreenshot}>
              <ImageDown />
              Screenshot PNG
            </Button>
            <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md bg-secondary px-2.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80">
              <Upload className="size-4" />
              Load splat file
              <input
                type="file"
                accept=".ply,.spz,.sog,.rad"
                className="hidden"
                onChange={(e) => onUserFiles(e.target.files)}
              />
            </label>
          </div>
        </section>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Scene picker</CardTitle>
              <CardDescription>Bundled samples and drag-and-drop on the viewport.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {BUNDLED_SCENES.map((scene) => (
                <button
                  key={scene.id}
                  type="button"
                  className="w-full rounded-lg border border-border bg-card p-2 text-left transition hover:bg-muted/50"
                  onClick={() => loadBundled(scene.id)}
                >
                  <div className="text-xs font-medium">{scene.title}</div>
                  <div className="text-[10px] text-muted-foreground">{scene.description}</div>
                </button>
              ))}
              <div
                className="rounded-lg border border-dashed border-border p-3 text-[10px] text-muted-foreground"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  onUserFiles(e.dataTransfer.files)
                }}
              >
                Drop PLY / SPZ / SOG / RAD here
              </div>
            </CardContent>
          </Card>

          <ConverterPanel />

          <Card>
            <CardHeader>
              <CardTitle>Apache-2.0 notice</CardTitle>
            </CardHeader>
            <CardContent className="text-[10px] text-muted-foreground">
              This lab uses{" "}
              <a
                className="text-primary underline"
                href="https://github.com/WilliamLiu-1997/Gaussian-Splat-Lite"
                rel="noreferrer"
                target="_blank"
              >
                Gaussian-Splat-Lite
              </a>{" "}
              (Apache-2.0). See <code>UPSTREAM.md</code> in the app folder.
            </CardContent>
          </Card>
        </aside>
      </main>

      {toast ? (
        <div className="fixed bottom-4 left-1/2 z-50 max-w-md -translate-x-1/2 rounded-lg bg-foreground px-3 py-2 text-xs text-background shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  )
}