import { useCallback, useEffect, useRef, useState } from "react"
import { Copy, Check, Upload } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { FRAMEWORKS } from "./convert"
import { SAMPLE_LABELS, type SampleId } from "./samples"
import { createSvgPreviewUrl } from "./svg-preview"
import type { ForgeApi } from "./useForge"

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  return `${(n / 1024).toFixed(1)} KiB`
}

function PreviewPane({ svg }: { svg: string }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    const url = createSvgPreviewUrl(svg)
    setPreviewUrl(url)
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [svg])

  return (
    <div className="flex min-h-[160px] items-center justify-center rounded-md border border-dashed border-border bg-muted/30 p-4">
      {previewUrl && <img className="h-auto max-h-36 min-h-8 w-auto min-w-8 max-w-full" src={previewUrl} alt="SVG preview" />}
    </div>
  )
}

export function ForgeLab({ api }: { api: ForgeApi }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const onCopy = useCallback(async () => {
    if (!api.result.ok) return
    await navigator.clipboard.writeText(api.result.code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }, [api.result])

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      setDragOver(false)
      const file = event.dataTransfer.files[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === "string") api.onFileText(reader.result)
      }
      reader.readAsText(file)
    },
    [api],
  )

  const onFileChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === "string") api.onFileText(reader.result)
      }
      reader.readAsText(file)
      event.target.value = ""
    },
    [api],
  )

  const typescriptSupported = FRAMEWORKS[api.framework].typescriptOption

  return (
    <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex min-h-0 flex-col gap-3">
        <Card className="flex min-h-0 flex-1 flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">SVG input</CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(SAMPLE_LABELS) as SampleId[]).map((id) => (
                <Button key={id} type="button" size="sm" variant="secondary" onClick={() => api.loadSample(id)}>
                  {SAMPLE_LABELS[id]}
                </Button>
              ))}
            </div>
            <div
              className={`relative rounded-md border border-dashed p-2 transition-colors ${dragOver ? "border-primary bg-primary/5" : "border-border"}`}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".svg,image/svg+xml,text/xml"
                className="hidden"
                onChange={onFileChange}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mb-2 w-full"
                onClick={() => fileRef.current?.click()}
              >
                <Upload />
                Drop or choose .svg file
              </Button>
              <Textarea
                value={api.svg}
                onChange={(e) => api.setSvg(e.target.value)}
                className="min-h-[200px] font-mono text-[11px] leading-relaxed"
                spellCheck={false}
              />
            </div>
            <PreviewPane svg={api.svg} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Transform options</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="component-name">Component name</Label>
              <input
                id="component-name"
                className="h-8 w-full rounded-md border border-input bg-input/20 px-2 text-xs"
                value={api.settings.componentName}
                onChange={(e) => api.patchSettings({ componentName: e.target.value })}
              />
            </div>

            {(["react", "web-components"] as const).includes(api.framework as "react" | "web-components") && (
              <div className="space-y-1.5">
                <Label>Export type</Label>
                <Select
                  value={api.settings.exportType}
                  onValueChange={(v) => api.patchSettings({ exportType: v as "default" | "directly" })}
                >
                  <SelectTrigger size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">default export</SelectItem>
                    <SelectItem value="directly">named export</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Expand props</Label>
              <Select
                value={String(api.settings.expandProps)}
                onValueChange={(v) =>
                  api.patchSettings({
                    expandProps: v === "false" ? false : (v as "start" | "end"),
                  })
                }
              >
                <SelectTrigger size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="end">end (default)</SelectItem>
                  <SelectItem value="start">start</SelectItem>
                  <SelectItem value="false">disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="keep-dims">Keep width/height</Label>
              <Switch
                id="keep-dims"
                checked={api.settings.keepDimensions}
                onCheckedChange={(checked) => api.patchSettings({ keepDimensions: checked })}
              />
            </div>

            {typescriptSupported && (
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="typescript">TypeScript</Label>
                <Switch
                  id="typescript"
                  checked={api.settings.typescript}
                  onCheckedChange={(checked) => api.patchSettings({ typescript: checked })}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="trim">preTransform trim</Label>
              <Switch
                id="trim"
                checked={api.settings.trimWhitespace}
                onCheckedChange={(checked) => api.patchSettings({ trimWhitespace: checked })}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="svg-props">output.svgProps (JSON)</Label>
              <Textarea
                id="svg-props"
                value={api.settings.svgPropsJson}
                onChange={(e) => api.patchSettings({ svgPropsJson: e.target.value })}
                placeholder='{"role": "img", "aria-hidden": null}'
                className="min-h-14 font-mono text-[11px]"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="flex min-h-0 flex-col">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <CardTitle className="text-sm">Generated component</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {api.result.ok ? (
              <>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  in {formatBytes(api.result.inputBytes)}
                </Badge>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  out {formatBytes(api.result.outputBytes)}
                </Badge>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {api.result.suggestedFile}
                </Badge>
              </>
            ) : null}
            <Button type="button" size="sm" variant="outline" disabled={!api.result.ok} onClick={onCopy}>
              {copied ? <Check /> : <Copy />}
              Copy
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-2">
          <Tabs
            value={api.framework}
            onValueChange={(v) => api.setFramework(v as typeof api.framework)}
            className="min-h-0 flex-1"
          >
            <TabsList variant="line" className="h-auto flex-wrap gap-1">
              {api.frameworks.map((id) => (
                <TabsTrigger key={id} value={id} className="text-[11px]">
                  {FRAMEWORKS[id].label}
                </TabsTrigger>
              ))}
            </TabsList>
            {api.frameworks.map((id) => (
              <TabsContent key={id} value={id} className="mt-2 min-h-0 flex-1">
                {api.result.ok ? (
                  <ScrollArea className="h-[min(520px,50vh)] rounded-md border border-border bg-muted/20">
                    <pre className="p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all">
                      {api.result.code}
                    </pre>
                  </ScrollArea>
                ) : (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    {api.result.message}
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
          <Separator />
          <p className="text-[10px] text-muted-foreground">
            Engine: <code>@svgt/core@0.1.0</code> (MIT) · zero runtime network · all targets from{" "}
            <code>FRAMEWORK_IDS</code>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}