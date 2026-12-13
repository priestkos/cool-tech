import { BrandTokenPanel } from "@/features/lab/BrandTokenPanel"
import { DiagramPreview } from "@/features/lab/DiagramPreview"
import { ExportPanel } from "@/features/lab/ExportPanel"
import { GalleryPanel } from "@/features/lab/GalleryPanel"
import { MockDescribePanel } from "@/features/lab/MockDescribePanel"
import { useDiagramLab } from "@/features/lab/useDiagramLab"
import { VerifyPanel } from "@/features/lab/VerifyPanel"

export default function App() {
  const api = useDiagramLab()

  return (
    <div className="mx-auto flex min-h-svh max-w-[1600px] flex-col gap-3 p-3 md:gap-4 md:p-4">
      <header className="space-y-1">
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">diagram-design Lab</h1>
        <p className="max-w-4xl text-xs text-muted-foreground">
          Real Diagram Design skill templates from{" "}
          <a
            className="underline"
            href="https://github.com/cathrynlavery/diagram-design"
            rel="noreferrer"
            target="_blank"
          >
            cathrynlavery/diagram-design
          </a>{" "}
          pinned at <code className="text-[10px]">8a6398c954b61fd98e0a7cfbd4f384ec10e1b7d6</code> ·
          gallery · brand tokens · mock describe · export · offline static.
        </p>
      </header>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[320px_1fr] xl:grid-cols-[340px_1fr_300px]">
        <aside className="flex flex-col gap-3">
          <GalleryPanel api={api} />
          <MockDescribePanel api={api} />
        </aside>

        <main className="flex min-h-[420px] min-w-0 flex-col">
          <DiagramPreview api={api} />
        </main>

        <aside className="flex flex-col gap-3">
          <div className="rounded-lg border border-border bg-card p-4">
            <BrandTokenPanel api={api} />
          </div>
          <ExportPanel api={api} />
          <VerifyPanel api={api} />
        </aside>
      </div>
    </div>
  )
}