import { useCallback, useEffect, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AboutPanel } from "@/features/lab/AboutPanel"
import { BaselinePanel } from "@/features/lab/BaselinePanel"
import { CompareSlider } from "@/features/lab/CompareSlider"
import { PathPreview } from "@/features/lab/PathPreview"
import type { BaselineResult } from "@/lib/baselines"
import {
  fixtureFile,
  getOpenVectorHost,
  loadFilesIntoEditor,
} from "@/lib/editor-bridge"
import { FIXTURES } from "@/lib/fixtures"
import { analyzeSvg, byteSizeUtf8 } from "@/lib/svg-stats"

export function TraceLabApp() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [comparePos, setComparePos] = useState(50)
  const [activeFixture, setActiveFixture] = useState<(typeof FIXTURES)[number]>(FIXTURES[0])
  const [exportedSvg, setExportedSvg] = useState<string>("")
  const [sourceBytes, setSourceBytes] = useState<number | null>(null)
  const [isolationOk, setIsolationOk] = useState<boolean | null>(null)
  const [baselines, setBaselines] = useState<BaselineResult[]>([])
  const [status, setStatus] = useState("Load a fixture or use the editor drop zone.")

  const svgStats = exportedSvg ? analyzeSvg(exportedSvg) : null

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return
    const onLoad = () => {
      const isolated = iframe.contentWindow?.crossOriginIsolated ?? false
      setIsolationOk(isolated)
    }
    iframe.addEventListener("load", onLoad)
    return () => iframe.removeEventListener("load", onLoad)
  }, [])

  const loadFixture = useCallback(async (fixture: (typeof FIXTURES)[number]) => {
    const iframe = iframeRef.current
    if (!iframe) return
    setActiveFixture(fixture)
    const file = await fixtureFile(fixture.url, fixture.name, fixture.type)
    setSourceBytes(file.size)
    const ok = await loadFilesIntoEditor(iframe, [file])
    setStatus(ok ? `Opened ${fixture.label} in the official editor.` : "Could not dispatch fixture drop.")
  }, [])

  const pickInEditor = useCallback(async () => {
    const host = iframeRef.current ? getOpenVectorHost(iframeRef.current) : null
    if (!host) {
      setStatus("Editor host not ready — wait for WebGL2 editor to start.")
      return
    }
    await host.pickImages(true)
    setStatus("Used openVectorHost.pickImages — trace in the official UI.")
  }, [])

  const onExportSvgPick = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setExportedSvg(text)
    setStatus(`Loaded export ${file.name} (${file.size} bytes) for compare / paths views.`)
    event.target.value = ""
  }, [])

  const svgBytes = exportedSvg ? byteSizeUtf8(exportedSvg) : null

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b bg-card/80 px-4 py-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-heading text-xl font-semibold tracking-tight">OpenVector Trace Lab</h1>
                <p className="text-sm text-muted-foreground">
                  Official v0.1.6 WASM editor · offline · independent demo
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={isolationOk ? "default" : "destructive"}>
                  crossOriginIsolated: {String(isolationOk)}
                </Badge>
                <a href="#about" className="text-sm text-primary underline underline-offset-2">
                  About
                </a>
              </div>
        </div>
      </header>

        <main className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-label="Official OpenVector editor" className="min-h-[min(70vh,720px)]">
            <iframe
              ref={iframeRef}
              title="OpenVector v0.1.6 editor"
              src={`${import.meta.env.BASE_URL}app/`}
              className="h-[min(70vh,720px)] w-full rounded-xl border bg-[#17181b]"
              allow="fullscreen"
            />
            <p className="mt-2 text-xs text-muted-foreground" role="status">
              {status}
            </p>
          </section>

          <ScrollArea className="h-[min(70vh,720px)] pr-3">
            <div className="space-y-4 pb-8">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Fixtures</CardTitle>
                  <CardDescription>importImages + open_images via official drop handler</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {FIXTURES.map((fixture) => (
                    <Button
                      key={fixture.id}
                      type="button"
                      variant={activeFixture.id === fixture.id ? "default" : "outline"}
                      onClick={() => void loadFixture(fixture)}
                    >
                      {fixture.label}
                    </Button>
                  ))}
                  <Button type="button" onClick={() => void pickInEditor()}>
                    Pick images in editor
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Export capture</CardTitle>
                  <CardDescription>
                    After SVG/PDF/DXF export via openVectorHost.download, load the SVG here.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Label htmlFor="export-svg">Official SVG export</Label>
                  <Input
                    id="export-svg"
                    type="file"
                    accept=".svg,image/svg+xml"
                    className="mt-2"
                    onChange={onExportSvgPick}
                  />
                  {svgBytes !== null && sourceBytes !== null ? (
                    <p className="mt-2 font-mono text-xs">
                      Raster {sourceBytes} B · SVG {svgBytes} B · paths {svgStats?.pathCount ?? 0}
                    </p>
                  ) : null}
                </CardContent>
              </Card>

              <Tabs defaultValue="compare">
                <TabsList className="w-full">
                  <TabsTrigger value="compare">Compare</TabsTrigger>
                  <TabsTrigger value="paths">Paths</TabsTrigger>
                  <TabsTrigger value="baselines">Baselines</TabsTrigger>
                </TabsList>
                <TabsContent value="compare" className="mt-3">
                  {exportedSvg && activeFixture ? (
                    <CompareSlider
                      rasterUrl={activeFixture.url}
                      svgUrl={`data:image/svg+xml,${encodeURIComponent(exportedSvg)}`}
                      position={comparePos}
                      onPosition={setComparePos}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">Load a fixture and captured SVG export.</p>
                  )}
                </TabsContent>
                <TabsContent value="paths" className="mt-3">
                  {exportedSvg && svgStats ? (
                    <PathPreview svgMarkup={exportedSvg} stats={svgStats} />
                  ) : (
                    <p className="text-sm text-muted-foreground">Paths view uses a real exported SVG.</p>
                  )}
                </TabsContent>
                <TabsContent value="baselines" className="mt-3">
                  <BaselinePanel
                    fixtureUrl={activeFixture.url}
                    results={baselines}
                    onResults={setBaselines}
                  />
                </TabsContent>
              </Tabs>

              <Separator />
              <AboutPanel />
            </div>
          </ScrollArea>
        </main>
    </div>
  )
}