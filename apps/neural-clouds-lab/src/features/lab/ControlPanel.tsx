import { Pause, Play, RotateCcw } from "lucide-react"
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
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import type { ReactNode } from "react"
import type { LightingMode, LabTelemetry } from "@/lib/neural-clouds/types"
import type { SunPresetId } from "@/lib/neural-clouds/sun-presets"

type Shot = { name: string; start: number }

type Props = {
  telemetry: LabTelemetry
  formatClock: string
  duration: number
  shots: Shot[]
  sunPresets: readonly { id: SunPresetId; label: string; description: string }[]
  togglePlay: () => void
  setLoop: (loop: boolean) => void
  onScrubStart: () => void
  onScrub: (time: number) => void
  onScrubEnd: () => void
  setLightingMode: (mode: LightingMode) => void
  setCompareSplit: (percent: number) => void
  applySunPreset: (id: SunPresetId) => void
  replayFromStart: () => void
}

export function ControlPanel(props: Props) {
  const {
    telemetry,
    formatClock,
    duration,
    shots,
    sunPresets,
    togglePlay,
    setLoop,
    onScrubStart,
    onScrub,
    onScrubEnd,
    setLightingMode,
    setCompareSplit,
    applySunPreset,
    replayFromStart,
  } = props

  const splitPercent = Math.round(telemetry.compareSplit * 100)

  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Timeline</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span data-testid="clock">{formatClock}</span>
            <span>0:{String(Math.floor(duration)).padStart(2, "0")}</span>
          </div>
          <Slider
            aria-label="Flight timeline"
            data-testid="timeline-scrubber"
            max={duration}
            min={0}
            step={0.05}
            value={[telemetry.time]}
            onPointerDown={onScrubStart}
            onValueChange={(value) => onScrub(Array.isArray(value) ? value[0]! : value)}
            onPointerUp={onScrubEnd}
            onPointerCancel={onScrubEnd}
          />
          <MotionRow>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              data-testid="play-toggle"
              onClick={togglePlay}
              disabled={telemetry.status !== "ready"}
            >
              {telemetry.playing ? <Pause className="size-4" /> : <Play className="size-4" />}
              {telemetry.playing ? "Pause" : "Play"}
            </Button>
            <Button
              type="button"
              variant={telemetry.loop ? "default" : "outline"}
              size="sm"
              data-testid="loop-toggle"
              aria-pressed={telemetry.loop}
              onClick={() => setLoop(!telemetry.loop)}
              disabled={telemetry.status !== "ready"}
            >
              Loop
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="replay-button"
              onClick={replayFromStart}
              disabled={telemetry.status !== "ready"}
            >
              <RotateCcw className="size-4" />
              Replay
            </Button>
          </MotionRow>
          <p className="text-xs text-muted-foreground">
            Shot: <span data-testid="shot-name">{telemetry.shotName}</span>
            {telemetry.fps ? ` · ~${Math.round(telemetry.fps)} fps` : null}
            {telemetry.renderWidth > 0
              ? ` · ${telemetry.renderWidth}×${telemetry.renderHeight}`
              : null}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Lighting</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ButtonRow label="Render mode" htmlFor="lighting-mode">
            <Select
              value={telemetry.lightingMode}
              onValueChange={(v) => setLightingMode(v as LightingMode)}
              disabled={telemetry.status !== "ready"}
            >
              <SelectTrigger id="lighting-mode" data-testid="lighting-mode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tour">Tour (auto wipe)</SelectItem>
                <SelectItem value="neural">Neural scattering</SelectItem>
                <SelectItem value="direct">Direct only</SelectItem>
              </SelectContent>
            </Select>
          </ButtonRow>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="split-slider">Direct ↔ neural split</Label>
              <span className="text-xs tabular-nums text-muted-foreground" data-testid="split-value">
                {splitPercent}% direct
              </span>
            </div>
            <Slider
              id="split-slider"
              data-testid="split-slider"
              min={0}
              max={100}
              step={1}
              value={[splitPercent]}
              onValueChange={(value) =>
                setCompareSplit(Array.isArray(value) ? value[0]! : value)
              }
              disabled={telemetry.status !== "ready"}
            />
            <p className="text-[11px] leading-snug text-muted-foreground">
              Left: learned multiple scattering. Right: first-bounce direct light with small ambient term.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Sun angle presets</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {sunPresets.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              variant="outline"
              size="sm"
              className="h-auto flex-col items-start gap-0.5 py-2 text-left"
              data-testid={`sun-preset-${preset.id}`}
              onClick={() => applySunPreset(preset.id)}
              disabled={telemetry.status !== "ready"}
            >
              <span className="text-xs font-medium">{preset.label}</span>
              <span className="text-[11px] font-normal text-muted-foreground">{preset.description}</span>
            </Button>
          ))}
        </CardContent>
      </Card>

      <Separator />
      <div className="flex flex-wrap gap-1.5">
        {shots.map((shot) => (
          <Button
            key={shot.name}
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              onScrubStart()
              onScrub(shot.start)
              onScrubEnd()
            }}
            disabled={telemetry.status !== "ready"}
          >
            {shot.name}
          </Button>
        ))}
      </div>
    </div>
  )
}

function MotionRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>
}

function ButtonRow({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  )
}