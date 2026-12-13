import { ChevronDown, ChevronUp, Layers, Plus, Trash2 } from "lucide-react"
import { getShadersByCategory, getCategories } from "shaders/registry"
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
import { Switch } from "@/components/ui/switch"
import { ScrollArea } from "@/components/ui/scroll-area"
import { BLEND_MODE_OPTIONS } from "@/lib/blend-modes"
import { cn } from "@/lib/utils"
import type { StackLayer } from "@/lib/stack-model"
import type { BlendMode } from "shaders/core"

type LayerStackPanelProps = {
  layers: StackLayer[]
  selectedLayerId: string | null
  onSelect: (id: string) => void
  onAdd: (shaderName: string) => void
  onRemove: (id: string) => void
  onMoveUp: (id: string) => void
  onMoveDown: (id: string) => void
  onToggle: (id: string) => void
  onBlend: (id: string, mode: BlendMode) => void
  onOpacity: (id: string, opacity: number) => void
}

const categories = getCategories().sort()

export function LayerStackPanel({
  layers,
  selectedLayerId,
  onSelect,
  onAdd,
  onRemove,
  onMoveUp,
  onMoveDown,
  onToggle,
  onBlend,
  onOpacity,
}: LayerStackPanelProps) {
  return (
    <Card className="border-border/80">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Layers className="size-4 text-primary" />
          Layer stack
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Add effect</Label>
          <Select onValueChange={(value: string | null) => value && onAdd(value)}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Pick from shaders catalog…" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {categories.map((cat) => (
                <div key={cat}>
                  <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {cat}
                  </div>
                  {getShadersByCategory(cat)
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((s) => (
                      <SelectItem key={s.name} value={s.name} className="text-xs">
                        {s.name}
                      </SelectItem>
                    ))}
                </div>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ScrollArea className="h-52 pr-2">
          <ul className="space-y-1.5">
            {[...layers].reverse().map((layer, revIdx) => {
              const idx = layers.length - 1 - revIdx
              const selected = layer.id === selectedLayerId
              return (
                <li key={layer.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(layer.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        onSelect(layer.id)
                      }
                    }}
                    className={cn(
                      "w-full cursor-pointer rounded-lg border px-2 py-2 text-left transition-colors",
                      selected
                        ? "border-primary/50 bg-primary/10"
                        : "border-border/60 bg-card/50 hover:bg-muted/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">{layer.shaderName}</p>
                        <p className="text-[10px] text-muted-foreground">
                          #{idx + 1} · {layer.blendMode} · {Math.round(layer.opacity * 100)}%
                        </p>
                      </div>
                      <Switch
                        checked={layer.enabled}
                        onCheckedChange={() => onToggle(layer.id)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Toggle ${layer.shaderName}`}
                      />
                    </div>
                    {selected ? (
                      <div className="mt-2 space-y-2 border-t border-border/50 pt-2">
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="size-7"
                            disabled={idx === 0}
                            aria-label="Move layer up"
                            onClick={(e) => {
                              e.stopPropagation()
                              onMoveUp(layer.id)
                            }}
                          >
                            <ChevronUp className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="size-7"
                            disabled={idx >= layers.length - 1}
                            aria-label="Move layer down"
                            onClick={(e) => {
                              e.stopPropagation()
                              onMoveDown(layer.id)
                            }}
                          >
                            <ChevronDown className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="size-7 text-destructive"
                            aria-label="Remove layer"
                            onClick={(e) => {
                              e.stopPropagation()
                              onRemove(layer.id)
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px]">Blend mode</Label>
                          <Select
                            value={layer.blendMode}
                            onValueChange={(v) => onBlend(layer.id, v as BlendMode)}
                          >
                            <SelectTrigger className="h-7 text-[10px]" onClick={(e) => e.stopPropagation()}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {BLEND_MODE_OPTIONS.map((o) => (
                                <SelectItem key={o.value} value={o.value} className="text-xs">
                                  {o.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px]">Opacity {Math.round(layer.opacity * 100)}%</Label>
                          <Slider
                            min={0}
                            max={1}
                            step={0.01}
                            value={[layer.opacity]}
                            onValueChange={(vals) => {
                              const v = Array.isArray(vals) ? vals[0] : vals
                              onOpacity(layer.id, typeof v === "number" ? v : layer.opacity)
                            }}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </ScrollArea>
        {layers.length === 0 ? (
          <p className="text-center text-xs text-muted-foreground">
            <Plus className="mb-1 inline size-3.5" /> Add an effect to start building.
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}