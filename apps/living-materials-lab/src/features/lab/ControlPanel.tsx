import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  ENVIRONMENT_OPTIONS,
  FORM_OPTIONS,
  MATERIAL_TYPES,
} from "@/lib/lab-catalog"
import type { useLivingMaterialsLab } from "@/features/lab/useLivingMaterialsLab"

type Lab = ReturnType<typeof useLivingMaterialsLab>

export function ControlPanel({ lab }: { lab: Lab }) {
  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Word &amp; form</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="word-input">Text (forms.text)</Label>
            <Input
              id="word-input"
              value={lab.word}
              maxLength={32}
              onChange={(e) => lab.setWord(e.target.value)}
              disabled={lab.formId !== "text"}
              spellCheck={false}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="form-select">Form</Label>
            <select
              id="form-select"
              className="border-input bg-background ring-offset-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
              value={lab.formId}
              onChange={(e) => lab.setFormId(e.target.value)}
            >
              {FORM_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Material</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="mat-type">Type</Label>
            <select
              id="mat-type"
              className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm"
              value={lab.materialType}
              onChange={(e) => lab.setMaterialType(e.target.value)}
            >
              {MATERIAL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="preset-select">Preset</Label>
            <select
              id="preset-select"
              className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm"
              value={lab.presetName}
              onChange={(e) => lab.setPresetName(e.target.value)}
            >
              {lab.presetsForType.length === 0 ? (
                <option value={lab.presetName}>{lab.presetName}</option>
              ) : (
                lab.presetsForType.map((p) => (
                  <option key={p.key} value={p.preset}>
                    {p.label}
                  </option>
                ))
              )}
            </select>
          </div>
          <ScrollArea className="h-28 rounded-md border p-2">
            <div className="flex flex-wrap gap-1">
              {lab.presetsForType.slice(0, 24).map((p) => (
                <Button
                  key={p.key}
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-7 text-xs"
                  onClick={() => lab.applyPresetRow(p)}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Environment</CardTitle>
        </CardHeader>
        <CardContent>
          <select
            id="env-select"
            className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm"
            value={lab.environment}
            onChange={(e) => lab.setEnvironment(e.target.value)}
          >
            {ENVIRONMENT_OPTIONS.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Living fields</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {lab.fieldOptions.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-2">
              <Label htmlFor={`field-${f.id}`} className="text-sm font-normal">
                {f.label}
              </Label>
              <Switch
                id={`field-${f.id}`}
                checked={lab.enabledFields.has(f.id)}
                onCheckedChange={(on) => lab.toggleField(f.id, on)}
              />
            </div>
          ))}
          <Separator />
          <p className="text-muted-foreground text-xs leading-relaxed">
            Drag on the canvas to orbit; hover and drag on the matter when Touch is on. Uses upstream{" "}
            <code className="text-[10px]">createStage</code> pointer wiring.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">FPS {lab.fps || "—"}</Badge>
        {lab.status.kind === "ready" ? (
          <Badge variant="outline">{lab.status.units.toLocaleString()} units</Badge>
        ) : null}
      </div>
    </div>
  )
}