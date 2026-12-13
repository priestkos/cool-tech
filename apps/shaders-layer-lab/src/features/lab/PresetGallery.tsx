import { Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { LayerPreset } from "@/lib/presets"

type PresetGalleryProps = {
  presets: LayerPreset[]
  onPreset: (id: string) => void
}

export function PresetGallery({ presets, onPreset }: PresetGalleryProps) {
  return (
    <Card className="border-border/80">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 text-primary" />
          Preset gallery
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        {presets.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            variant="outline"
            className="h-auto flex-col items-start gap-0.5 px-3 py-2 text-left"
            onClick={() => onPreset(preset.id)}
          >
            <span className="text-xs font-medium">{preset.title}</span>
            <span className="text-[10px] font-normal text-muted-foreground">{preset.description}</span>
          </Button>
        ))}
      </CardContent>
    </Card>
  )
}