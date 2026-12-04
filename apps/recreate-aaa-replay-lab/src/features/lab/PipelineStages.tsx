import { Badge } from "@/components/ui/badge"
import type { PipelineStage } from "@/lib/fixture-loader"

const statusTone: Record<PipelineStage["status"], "default" | "secondary" | "outline"> = {
  done: "default",
  running: "secondary",
  pending: "outline",
  mock: "outline",
}

export function PipelineStages({ stages }: { stages: PipelineStage[] }) {
  return (
    <section aria-label="Pipeline stages" className="grid gap-3">
      <h2 className="text-sm font-medium">Recording → game pipeline (mocked offline)</h2>
      <ol className="grid gap-2">
        {stages.map((stage, index) => (
          <li
            key={stage.id}
            className="grid gap-1 rounded-lg border border-border bg-card/60 p-3 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">
                {index + 1}. {stage.label}
              </span>
              <Badge variant={statusTone[stage.status]}>{stage.status}</Badge>
              {stage.status === "mock" && <Badge variant="outline">MOCK</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">{stage.detail}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}