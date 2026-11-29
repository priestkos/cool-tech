import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { BaselineResult } from "@/lib/baselines"
import { loadStoredVTracerBaseline, traceWithImageTracer } from "@/lib/baselines"

type Props = {
  fixtureUrl: string
  results: BaselineResult[]
  onResults: (rows: BaselineResult[]) => void
}

export function BaselinePanel({ fixtureUrl, results, onResults }: Props) {
  async function loadVTracerStored() {
    const row = await loadStoredVTracerBaseline()
    onResults([...results.filter((r) => r.engine !== "vtracer"), row])
  }

  async function runImageTracer() {
    const row = await traceWithImageTracer(fixtureUrl)
    onResults([...results.filter((r) => r.engine !== "imagetracerjs"), row])
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Stored baselines</CardTitle>
        <CardDescription>
          VTracer and ImageTracerJS on the same fixture — not OpenVector outputs.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => void loadVTracerStored()}>
          Load stored VTracer baseline
        </Button>
        <Button type="button" variant="secondary" onClick={() => void runImageTracer()}>
          Run ImageTracerJS baseline
        </Button>
        <ul className="w-full space-y-2 text-sm">
          {results.map((row) => (
            <li key={row.engine} className="rounded-lg border px-3 py-2 font-mono text-xs">
              <span className="font-semibold uppercase text-muted-foreground">{row.engine}</span>{" "}
              — paths {row.pathCount}, points {row.pointCount}, {row.byteSize} bytes
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}