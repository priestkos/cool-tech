import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { DiagramLabApi } from "@/features/lab/useDiagramLab"

export function VerifyPanel({ api }: { api: DiagramLabApi }) {
  const status = api.verifyStatus
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Layout verify</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-[10px] text-muted-foreground">
        <p>
          Upstream <code>verify_geometry.py</code> is Python-only and does not run in the browser.
          This lab runs it at build time and in <code>bun test</code>; results below are from the
          cached build report for the selected primary fixture when available.
        </p>
        {api.selectedFile ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{api.selectedFile}</span>
            {status ? (
              <Badge variant={status.ok ? "default" : "outline"}>
                {status.ok ? "geometry OK" : `issues (exit ${status.exitCode})`}
              </Badge>
            ) : (
              <Badge variant="outline">no cached verify for this variant</Badge>
            )}
          </div>
        ) : null}
        {status && !status.ok && status.stdout ? (
          <pre className="max-h-32 overflow-auto rounded-md bg-muted/50 p-2 text-[9px] whitespace-pre-wrap">
            {status.stdout.slice(0, 800)}
          </pre>
        ) : null}
      </CardContent>
    </Card>
  )
}