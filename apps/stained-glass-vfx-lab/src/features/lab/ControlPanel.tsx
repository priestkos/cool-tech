import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import type { BackendBadge } from "@/lib/backend"
import type { EffectKey, EffectToggleState } from "@/lib/effect-toggles"

const EFFECT_ROWS: { key: EffectKey; label: string; hint: string }[] = [
  { key: "glass", label: "Glass", hint: "Windows, shield, sword" },
  { key: "shards", label: "Shards", hint: "Voronoi shield pieces" },
  { key: "spikes", label: "Rock spikes", hint: "Basalt eruption wave" },
  { key: "dustShafts", label: "Dust & shafts", hint: "Motes, dust, light shafts" },
  { key: "bloom", label: "Bloom", hint: "Upstream bloom pass" },
]

type Props = {
  backend: BackendBadge
  webGpuAvailable: boolean
  forceWebgl: boolean
  onForceWebgl: (force: boolean) => void
  effects: EffectToggleState
  onToggleEffect: (key: EffectKey) => void
  muted: boolean
  onToggleMute: () => void
}

export function ControlPanel({
  backend,
  webGpuAvailable,
  forceWebgl,
  onForceWebgl,
  effects,
  onToggleEffect,
  muted,
  onToggleMute,
}: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={backend.backend === "webgpu" ? "default" : "secondary"}>{backend.label}</Badge>
        {backend.forced ? <Badge variant="outline">forced ?webgl</Badge> : null}
        {!webGpuAvailable ? (
          <Badge variant="outline">No WebGPU in this browser</Badge>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
          <CardDescription>
            Scrub, pause, play again, and ¼× speed live in the vendored player bar (two-clock{" "}
            <code className="text-[10px]">stage.js</code> design).
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Effects</CardTitle>
          <CardDescription>Toggle real upstream objects each frame via <code className="text-[10px]">LAB</code> hooks.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {EFFECT_ROWS.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-2">
              <div>
                <Label htmlFor={`fx-${row.key}`}>{row.label}</Label>
                <p className="text-[10px] text-muted-foreground">{row.hint}</p>
              </div>
              <Button
                id={`fx-${row.key}`}
                type="button"
                size="sm"
                variant={effects[row.key] ? "default" : "outline"}
                aria-pressed={effects[row.key]}
                onClick={() => onToggleEffect(row.key)}
              >
                {effects[row.key] ? "On" : "Off"}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Audio & renderer</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button type="button" variant={muted ? "outline" : "secondary"} onClick={onToggleMute}>
            {muted ? "Unmute synth track" : "Mute synth track"}
          </Button>
          <Button
            type="button"
            variant={forceWebgl ? "default" : "outline"}
            onClick={() => onForceWebgl(!forceWebgl)}
            disabled={!webGpuAvailable && !forceWebgl}
          >
            {forceWebgl ? "Using WebGL2 (?webgl)" : "Force WebGL2 fallback"}
          </Button>
          <p className="text-[10px] text-muted-foreground">
            Reloads the demo iframe with upstream <code className="text-[10px]">?webgl</code> when forcing fallback.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}