import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { ColorMapId } from "@/lib/air/colormaps"
import type { LabMode } from "@/lib/air/engine"
import type { WebGpuState } from "./useAirLab"

type Props = {
  mode: LabMode
  webGpu: WebGpuState
  paused: boolean
  gain: number
  dotScale: number
  colorMap: ColorMapId
  onGain: (v: number) => void
  onDotScale: (v: number) => void
  onColorMap: (v: ColorMapId) => void
  onMock: () => void
  onCamera: () => void
  onCalibrate: () => void
  onPause: () => void
  onSnapshot: () => void
}

export function ControlPanel({
  mode,
  webGpu,
  paused,
  gain,
  dotScale,
  colorMap,
  onGain,
  onDotScale,
  onColorMap,
  onMock,
  onCamera,
  onCalibrate,
  onPause,
  onSnapshot,
}: Props) {
  return (
    <Card data-testid="control-panel">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">Controls</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={mode} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="mock" data-testid="mode-mock" onClick={onMock}>
              Mock camera
            </TabsTrigger>
            <TabsTrigger value="camera" data-testid="mode-camera" onClick={onCamera}>
              Live webcam
            </TabsTrigger>
          </TabsList>
          <TabsContent value="mock" className="text-xs text-muted-foreground">
            Simulated dot screen and rising heat plume. No camera or WebGPU capture needed.
          </TabsContent>
          <TabsContent value="camera" className="space-y-2 text-xs text-muted-foreground">
            Uses the vendored Air WebGPU compute shader on each frame. Show a dot pattern to the lens,
            then calibrate still air.
            {webGpu !== "ready" && (
              <p className="text-destructive">WebGPU is not available in this session.</p>
            )}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="w-full"
              data-testid="calibrate-still-air"
              disabled={mode !== "camera" || webGpu !== "ready"}
              onClick={onCalibrate}
            >
              Calibrate still air
            </Button>
          </TabsContent>
        </Tabs>

        <div className="space-y-2">
          <Label htmlFor="gain-slider">Sensitivity ({gain})</Label>
          <Slider
            id="gain-slider"
            data-testid="gain-slider"
            min={10}
            max={240}
            value={[gain]}
            onValueChange={(v) => onGain(Array.isArray(v) ? (v[0] ?? gain) : v)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="dot-slider">Dot density ({dotScale})</Label>
          <Slider
            id="dot-slider"
            data-testid="dot-slider"
            min={1}
            max={12}
            value={[dotScale]}
            onValueChange={(v) => onDotScale(Array.isArray(v) ? (v[0] ?? dotScale) : v)}
          />
        </div>
        <div className="space-y-2">
          <Label>Color map</Label>
          <Select
            value={colorMap}
            onValueChange={(v) => {
              if (v === "gray" || v === "thermal" || v === "diverging") onColorMap(v)
            }}
          >
            <SelectTrigger data-testid="colormap-select" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="gray">Grayscale</SelectItem>
              <SelectItem value="thermal">Thermal</SelectItem>
              <SelectItem value="diverging">Blue / red diverging</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" data-testid="pause-toggle" onClick={onPause}>
            {paused ? "Resume" : "Pause / freeze"}
          </Button>
          <Button type="button" variant="outline" size="sm" data-testid="snapshot-export" onClick={onSnapshot}>
            Export PNG
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}