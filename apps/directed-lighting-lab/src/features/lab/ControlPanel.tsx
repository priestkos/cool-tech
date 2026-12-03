import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { formatHour } from "@/features/look/look-share"
import type { CheckReport } from "directed-lighting"

type Props = {
  rigEnabled: boolean
  onRigEnabled: (on: boolean) => void
  hour: number
  onHour: (h: number) => void
  themeId: string
  themeIds: string[]
  onTheme: (id: string) => void
  lookJson: string
  onCopyJson: () => void
  onShareLink: () => void
  volumetricsOn: boolean
  postStackOn: boolean
  onVolumetrics: (on: boolean) => void
  onPostStack: (on: boolean) => void
  checkReport: CheckReport | null
  onRefreshCheck: () => void
}

export function ControlPanel(props: Props) {
  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Directed Lighting kit</CardTitle>
          <CardDescription className="text-xs">
            Coexist mode · commit <code className="text-[10px]">41f8a54…</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="kit-enabled">Kit enabled (rig.setEnabled)</Label>
            <Switch
              id="kit-enabled"
              checked={props.rigEnabled}
              onCheckedChange={props.onRigEnabled}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Toggle off to see the game&apos;s own lighting before the kit. Press <kbd>B</kbd> in the
            viewport for the upstream shortcut.
          </p>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="post-stack">Post stack</Label>
            <Switch id="post-stack" checked={props.postStackOn} onCheckedChange={props.onPostStack} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="volumetrics">Volumetrics / god rays</Label>
            <Switch
              id="volumetrics"
              checked={props.volumetricsOn}
              disabled={!props.postStackOn}
              onCheckedChange={props.onVolumetrics}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sun · time of day</CardTitle>
          <CardDescription className="text-xs">rig.daylight.setHour</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Hour</span>
            <span className="font-mono text-foreground">{formatHour(props.hour)}</span>
          </div>
          <Slider
            min={0}
            max={24}
            step={0.05}
            value={[props.hour]}
            onValueChange={(values) => props.onHour(Array.isArray(values) ? values[0]! : values)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Look themes</CardTitle>
          <CardDescription className="text-xs">LOOK_THEMES · ?look= share links</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <select
            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            value={props.themeId}
            onChange={(e) => props.onTheme(e.target.value)}
          >
            <option value="">— Default / URL —</option>
            {props.themeIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={props.onCopyJson}>
              Copy look JSON
            </Button>
            <Button type="button" size="sm" onClick={props.onShareLink}>
              Copy ?look= link
            </Button>
          </div>
          <Textarea
            readOnly
            className="min-h-[120px] font-mono text-[10px]"
            value={props.lookJson}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">rig.check()</CardTitle>
          <CardDescription className="text-xs">
            {props.checkReport
              ? props.checkReport.ok
                ? "All checks passing"
                : "Fix failures before shipping"
              : "Run after WebGPU starts"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button type="button" size="sm" variant="outline" onClick={props.onRefreshCheck}>
            Refresh checks
          </Button>
          <ScrollArea className="h-[220px] rounded-md border border-border p-2">
            <ul className="space-y-2 text-xs">
              {props.checkReport?.items.map((item) => (
                <li key={item.id} className="space-y-0.5">
                  <CheckStatusLine status={item.status} id={item.id} />
                  <p className="text-muted-foreground">{item.message}</p>
                  {item.fix ? <p className="text-primary/90">Fix: {item.fix}</p> : null}
                </li>
              )) ?? (
                <li className="text-muted-foreground">No report yet.</li>
              )}
            </ul>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}

function CheckStatusLine({ status, id }: { status: string; id: string }) {
  const tone =
    status === "pass" ? "text-emerald-400" : status === "warn" ? "text-amber-400" : "text-red-400"
  return (
    <span className={tone}>
      [{status}] {id}
    </span>
  )
}