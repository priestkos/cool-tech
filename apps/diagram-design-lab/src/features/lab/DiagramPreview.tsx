import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { DiagramLabApi } from "@/features/lab/useDiagramLab"

export function DiagramPreview({ api }: { api: DiagramLabApi }) {
  return (
    <Card className="flex min-h-[420px] flex-1 flex-col">
      <CardHeader className="pb-2">
        <CardTitle>Preview</CardTitle>
        {api.selectedFile ? (
          <p className="truncate text-[10px] text-muted-foreground">{api.selectedFile}</p>
        ) : null}
        {api.loadError ? (
          <p className="text-[10px] text-destructive">{api.loadError}</p>
        ) : null}
      </CardHeader>
      <CardContent className="min-h-0 flex-1 p-2 pt-0">
        {api.patchedHtml ? (
          <iframe
            title="Diagram preview"
            className="h-full min-h-[360px] w-full rounded-md border border-border bg-[#f5f5f5]"
            sandbox="allow-same-origin"
            srcDoc={api.patchedHtml}
          />
        ) : (
          <p className="p-4 text-xs text-muted-foreground">Loading diagram…</p>
        )}
      </CardContent>
    </Card>
  )
}