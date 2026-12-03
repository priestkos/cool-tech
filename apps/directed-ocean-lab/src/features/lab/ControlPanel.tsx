import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { BackendBadge } from "@/features/lab/useOceanLab"
import type { SeaStatePreset } from "@/lib/presets"
import type { ViewQuery } from "@/lib/vendor-url"
import { buildVendorOceanUrl } from "@/lib/vendor-url"

type ViewPreset = { id: string; label: string; description: string; view: ViewQuery }

type Props = {
  backend: BackendBadge
  hostCaps: { webgpu: boolean; webgl2: boolean }
  seaPresets: SeaStatePreset[]
  activePresetId: string
  onSeaPreset: (preset: SeaStatePreset) => void
  viewPresets: ViewPreset[]
  onViewPreset: (view: ViewQuery) => void
}

export function ControlPanel({
  backend,
  hostCaps,
  seaPresets,
  activePresetId,
  onSeaPreset,
  viewPresets,
  onViewPreset,
}: Props) {
  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Graphics backend</CardTitle>
          <CardDescription className="text-xs">
            From the live vendored demo (<code>canvas.dataset.backend</code>). Host: WebGPU{" "}
            {hostCaps.webgpu ? "yes" : "no"}, WebGL2 {hostCaps.webgl2 ? "yes" : "no"}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {backend.state === "checking" && <Badge variant="secondary">Starting…</Badge>}
          {(backend.state === "webgpu" || backend.state === "webgl2") && (
            <Badge className="w-fit">{backend.label}</Badge>
          )}
          {backend.state === "unsupported" && (
            <p className="text-xs text-destructive">
              <strong>{backend.label}.</strong> {backend.detail}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Sea state presets</CardTitle>
          <CardDescription className="text-xs">
            Sets upstream sliders/checkboxes only — vendored logic unchanged.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-1.5">
          {seaPresets.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              size="sm"
              variant={activePresetId === preset.id ? "default" : "secondary"}
              className="h-auto flex-col items-start gap-0.5 py-2 text-left whitespace-normal"
              onClick={() => onSeaPreset(preset)}
            >
              <span className="font-medium">{preset.label}</span>
              <span className="text-[10px] font-normal opacity-80">{preset.description}</span>
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">View / URL params</CardTitle>
          <CardDescription className="text-xs">
            Real upstream query flags — open in new tab or load in frame.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-1.5">
          {viewPresets.map((preset) => {
            const href = buildVendorOceanUrl(preset.view)
            return (
              <div key={preset.id} className="flex flex-col gap-1 rounded-md border border-border/60 p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium">{preset.label}</span>
                  <div className="flex gap-1">
                    <Button type="button" size="sm" variant="outline" className="h-7 text-[10px]" onClick={() => onViewPreset(preset.view)}>
                      Load
                    </Button>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-7 items-center rounded-md px-2 text-[10px] text-primary hover:underline"
                    >
                      Tab
                    </a>
                  </div>
                </div>
                <code className="text-[10px] text-muted-foreground break-all">{href}</code>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Lab notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground leading-relaxed">
          <p>
            <strong className="text-foreground">3 cascades</strong> partition wavenumber space across periodic patches
            (384 m, 72 m, 13.5 m) with JONSWAP deep-water spectra and Mitsuyasu spreading in{" "}
            <code>spectrum.js</code>. Each frame evolves amplitudes, runs a 128-point IFFT per cascade, and blends
            displacement/normals in the shader.
          </p>
          <Separator />
          <p>
            <strong className="text-foreground">Buoyancy</strong>: four probes on the moored buoy and six on the steel
            barge integrate heave, pitch, and roll on the GPU; sixteen waterline probes spawn ballistic spray when hull
            motion lags the waves (<code>compute.js</code> / <code>webgl.js</code>).
          </p>
          <Separator />
          <p>
            <strong className="text-foreground">Foam</strong>: Jacobian crest compression gates persistent foam (~1.9 s
            decay) into a mipmapped texture; procedural tile in <code>foam.js</code> layers macro/fine bubble detail and
            shoreline surf on the island shoal.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}