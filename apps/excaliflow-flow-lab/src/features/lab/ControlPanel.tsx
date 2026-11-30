import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  FLOW_MODES,
  FLOW_SPEEDS,
  OFFICIAL_TEMPLATES,
  type FlowModeId,
  type OfficialTemplate,
} from "./constants"
import type { useExcaliflowFrame } from "./useExcaliflowFrame"

type FrameApi = ReturnType<typeof useExcaliflowFrame>

export function ControlPanel({ api }: { api: FrameApi }) {
  return (
    <Card className="h-full">
      <CardHeader className="gap-1 pb-3">
        <CardTitle className="text-base">Lab controls</CardTitle>
        <CardDescription className="text-xs">
          Shell buttons drive the official ExcaliFlow UI inside the frame (same-origin clicks).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <section aria-labelledby="templates-heading" className="space-y-2">
          <Label id="templates-heading" className="text-xs font-medium uppercase tracking-wide">
            Starter templates
          </Label>
          <ul className="grid gap-1.5">
            {OFFICIAL_TEMPLATES.map((name) => (
              <li key={name}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full justify-start"
                  disabled={!api.ready}
                  aria-label={`Load template ${name}`}
                  onClick={() => api.loadTemplate(name as OfficialTemplate)}
                >
                  {name}
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <Separator />

        <section aria-labelledby="flow-heading" className="space-y-2">
          <Label id="flow-heading" className="text-xs font-medium uppercase tracking-wide">
            Flow animation style
          </Label>
          <ul className="grid grid-cols-2 gap-1.5">
            {FLOW_MODES.map((mode) => (
              <li key={mode.id}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  disabled={!api.ready}
                  aria-label={`Flow mode ${mode.label}`}
                  onClick={() => api.setFlowMode(mode.id as FlowModeId)}
                >
                  <span aria-hidden="true" className="mr-1">
                    {mode.icon}
                  </span>
                  {mode.label}
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="speed-heading" className="space-y-2">
          <Label id="speed-heading" className="text-xs font-medium uppercase tracking-wide">
            Flow speed (optional)
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {FLOW_SPEEDS.map((speed) => (
              <Button
                key={speed}
                type="button"
                variant="ghost"
                size="sm"
                disabled={!api.ready}
                aria-label={`Flow speed ${speed}x`}
                onClick={() => api.setFlowSpeed(speed)}
              >
                {speed}×
              </Button>
            ))}
          </div>
        </section>

        <Separator />

        <section aria-labelledby="tabs-heading" className="space-y-2">
          <Label id="tabs-heading" className="text-xs font-medium uppercase tracking-wide">
            Canvas tabs
          </Label>
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" size="sm" disabled={!api.ready} onClick={api.addCanvasTab}>
              + New tab
            </Button>
            <Button type="button" size="sm" variant="secondary" disabled={!api.ready} onClick={api.forkCanvas}>
              Fork
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={!api.ready} onClick={api.prevCanvas}>
              ‹ Prev
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={!api.ready} onClick={api.nextCanvas}>
              Next ›
            </Button>
          </div>
        </section>

        <Separator />

        <section aria-labelledby="export-heading" className="space-y-2">
          <Label id="export-heading" className="text-xs font-medium uppercase tracking-wide">
            Official export
          </Label>
          <p className="text-[11px] text-muted-foreground">
            Uses <code className="text-[10px]">#btnSavePng</code> and <code className="text-[10px]">#btnRecordVideo</code>{" "}
            in the engine.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" size="sm" disabled={!api.ready} onClick={api.exportPng} aria-label="Export 2x PNG">
              PNG 2×
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!api.ready}
              onClick={api.recordWebm}
              aria-label="Record 60fps WebM"
            >
              WebM 60fps
            </Button>
          </div>
        </section>
      </CardContent>
    </Card>
  )
}