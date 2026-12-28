import { FlintChart as VegaFlint } from "flint-chart/react/vegalite"
import { FlintChart as EchartsFlint } from "flint-chart/react/echarts"
import { FlintChart as ChartjsFlint } from "flint-chart/react/chartjs"
import type { ChartAssemblyInput } from "flint-chart"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TARGET_LABELS, type TargetKey } from "@/lib/compile"
import { cn } from "@/lib/utils"

type ChartPanelProps = {
  target: TargetKey
  input: ChartAssemblyInput
  valid: boolean
  errors: string[]
  className?: string
  exportRef?: (el: HTMLDivElement | null) => void
}

const RENDERERS: Record<TargetKey, typeof VegaFlint> = {
  vegalite: VegaFlint,
  echarts: EchartsFlint,
  chartjs: ChartjsFlint,
}

export function ChartPanel({ target, input, valid, errors, className, exportRef }: ChartPanelProps) {
  const Renderer = RENDERERS[target]

  return (
    <Card className={cn("flex min-h-56 flex-col overflow-hidden", className)} data-chart-target={target}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
        <CardTitle className="text-sm font-medium">{TARGET_LABELS[target]}</CardTitle>
        <Badge variant={valid ? "secondary" : "destructive"}>{valid ? "compiled" : "blocked"}</Badge>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2 p-3">
        {!valid && errors.length > 0 ? (
          <p className="text-destructive text-xs leading-relaxed">{errors[0]}</p>
        ) : null}
        <div
          ref={exportRef}
          className="border-border bg-card relative min-h-44 w-full flex-1 overflow-hidden rounded-md border"
          data-testid={`chart-mount-${target}`}
        >
          {valid ? (
            <Renderer
              spec={input}
              backend={target}
              style={{ width: "100%", height: "100%", minHeight: 176 }}
            />
          ) : (
            <div className="text-muted-foreground flex h-full items-center justify-center p-4 text-center text-xs">
              Fix the Flint spec to render this target.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}