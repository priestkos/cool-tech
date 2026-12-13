import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { exportHtml, exportPng, exportSvg } from "@/lib/export-diagram"
import type { DiagramLabApi } from "@/features/lab/useDiagramLab"

export function ExportPanel({ api }: { api: DiagramLabApi }) {
  const [message, setMessage] = useState<string | null>(null)
  const base = api.selectedFile?.replace(/\.html$/, "") ?? "diagram"

  async function run(action: () => void | Promise<void>) {
    try {
      setMessage(null)
      await action()
      setMessage("Download started.")
    } catch (err) {
      setMessage(String(err))
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Export</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!api.patchedHtml}
          onClick={() => run(() => exportHtml(`${base}.html`, api.patchedHtml))}
        >
          HTML
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!api.patchedHtml}
          onClick={() => run(() => exportSvg(`${base}.svg`, api.patchedHtml))}
        >
          SVG
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!api.patchedHtml}
          onClick={() => run(() => exportPng(`${base}.png`, api.patchedHtml))}
        >
          PNG
        </Button>
        {message ? <p className="w-full text-[10px] text-muted-foreground">{message}</p> : null}
      </CardContent>
    </Card>
  )
}