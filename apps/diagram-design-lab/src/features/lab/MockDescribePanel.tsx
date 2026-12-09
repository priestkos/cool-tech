import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { DiagramLabApi } from "@/features/lab/useDiagramLab"

export function MockDescribePanel({ api }: { api: DiagramLabApi }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <CardTitle>Describe it</CardTitle>
          <Badge variant="outline">Mock mode — no LLM</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <textarea
          className="min-h-[72px] w-full rounded-md border border-input bg-background px-2 py-2 text-xs"
          value={api.mockInput}
          onChange={(e) => api.setMockInput(e.target.value)}
          aria-label="Diagram description"
        />
        <Button type="button" size="sm" onClick={api.runMockDescribe}>
          Map to template
        </Button>
        {api.mockNote ? (
          <p className="text-[10px] text-muted-foreground">{api.mockNote}</p>
        ) : null}
      </CardContent>
    </Card>
  )
}