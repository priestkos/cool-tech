import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HOW_TO_READ, METRIC_ID } from "@/lib/replay-fidelity"
import type { FidelitySample } from "@/lib/fixture-loader"

export function FidelityPanel({ sample, time }: { sample: FidelitySample; time: number }) {
  const drift = 1 - sample.fidelity_metric
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Drift & fidelity</CardTitle>
        <p className="text-xs text-muted-foreground">{METRIC_ID}</p>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">t={time.toFixed(2)}s · sample @{sample.t.toFixed(2)}s</Badge>
          <Badge variant="outline">fidelity {sample.fidelity_metric.toFixed(3)}</Badge>
          <Badge variant={drift > 0.25 ? "destructive" : "secondary"}>
            drift {drift.toFixed(3)}
          </Badge>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-xs">
          {(["structure", "edges", "colour"] as const).map((name) => (
            <div key={name} className="rounded-md border border-border p-2">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="font-medium tabular-nums">
                {sample.fidelity_components[name].toFixed(3)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-xs leading-relaxed text-muted-foreground">{HOW_TO_READ}</p>
      </CardContent>
    </Card>
  )
}