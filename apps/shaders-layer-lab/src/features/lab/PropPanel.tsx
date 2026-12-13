import { SlidersHorizontal } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { groupPropControls, listEditableProps, type PropControlSpec } from "@/lib/prop-metadata"
import type { StackLayer } from "@/lib/stack-model"

type PropPanelProps = {
  layer: StackLayer | null
  onProp: (layerId: string, name: string, value: unknown) => void
}

function controlForLayer(
  layer: StackLayer,
  spec: PropControlSpec,
  onProp: PropPanelProps["onProp"]
) {
  const value = layer.props[spec.name]

  switch (spec.kind) {
    case "range":
      return (
        <div key={spec.name} className="space-y-1">
          <Label className="text-[10px]">
            {spec.label}{" "}
            <span className="text-muted-foreground">
              {typeof value === "number" ? value.toFixed(2) : ""}
            </span>
          </Label>
          <Slider
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={[typeof value === "number" ? value : spec.min]}
            onValueChange={(vals) => {
              const v = Array.isArray(vals) ? vals[0] : vals
              if (typeof v === "number") onProp(layer.id, spec.name, v)
            }}
          />
        </div>
      )
    case "color":
      return (
        <div key={spec.name} className="space-y-1">
          <Label className="text-[10px]">{spec.label}</Label>
          <Input
            type="color"
            className="h-8 w-full cursor-pointer p-1"
            value={typeof value === "string" ? value : "#ffffff"}
            onChange={(e) => onProp(layer.id, spec.name, e.target.value)}
          />
        </div>
      )
    case "checkbox":
      return (
        <div key={spec.name} className="flex items-center justify-between gap-2">
          <Label className="text-[10px]">{spec.label}</Label>
          <Switch
            checked={Boolean(value)}
            onCheckedChange={(checked) => onProp(layer.id, spec.name, checked)}
          />
        </div>
      )
    case "select":
      return (
        <div key={spec.name} className="space-y-1">
          <Label className="text-[10px]">{spec.label}</Label>
          <Select
            value={typeof value === "string" ? value : spec.options[0]?.value}
            onValueChange={(v) => onProp(layer.id, spec.name, v)}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {spec.options.map((o) => (
                <SelectItem key={o.value} value={o.value} className="text-xs">
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )
    case "position": {
      const pos =
        value && typeof value === "object" && "x" in value && "y" in value
          ? (value as { x: number; y: number })
          : { x: 0.5, y: 0.5 }
      return (
        <div key={spec.name} className="space-y-1">
          <Label className="text-[10px]">{spec.label}</Label>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min={0}
              max={1}
              step={0.01}
              className="h-8 text-xs"
              value={pos.x}
              onChange={(e) =>
                onProp(layer.id, spec.name, { ...pos, x: Number(e.target.value) })
              }
            />
            <Input
              type="number"
              min={0}
              max={1}
              step={0.01}
              className="h-8 text-xs"
              value={pos.y}
              onChange={(e) =>
                onProp(layer.id, spec.name, { ...pos, y: Number(e.target.value) })
              }
            />
          </div>
        </div>
      )
    }
    case "number":
      return (
        <div key={spec.name} className="space-y-1">
          <Label className="text-[10px]">{spec.label}</Label>
          <Input
            type="number"
            className="h-8 text-xs"
            value={typeof value === "number" ? value : 0}
            onChange={(e) => onProp(layer.id, spec.name, Number(e.target.value))}
          />
        </div>
      )
    case "unsupported":
      return (
        <p key={spec.name} className="text-[10px] text-muted-foreground">
          {spec.label}: {spec.reason}
        </p>
      )
    default: {
      const _exhaustive: never = spec
      return _exhaustive
    }
  }
}

export function PropPanel({ layer, onProp }: PropPanelProps) {
  if (!layer) {
    return (
      <Card className="border-border/80">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Props</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Select a layer to edit shader props from the real registry metadata.
        </CardContent>
      </Card>
    )
  }

  const controls = listEditableProps(layer.shaderName)
  const grouped = groupPropControls(controls)

  return (
    <Card className="border-border/80">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <SlidersHorizontal className="size-4 text-primary" />
          {layer.shaderName} props
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-64 pr-2">
          {controls.length === 0 ? (
            <p className="text-xs text-muted-foreground">No editable props in registry metadata.</p>
          ) : (
            <div className="space-y-4">
              {[...grouped.entries()].map(([group, items]) => (
                <div key={group} className="space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group}
                  </p>
                  <div className="flex flex-col gap-3">
                    {items.map((spec) => controlForLayer(layer, spec, onProp))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  )
}