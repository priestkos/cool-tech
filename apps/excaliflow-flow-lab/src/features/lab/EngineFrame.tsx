import { Badge } from "@/components/ui/badge"
import type { RefObject } from "react"

export function EngineFrame({
  frameRef,
  engineSrc,
  ready,
}: {
  frameRef: RefObject<HTMLIFrameElement | null>
  engineSrc: string
  ready: boolean
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-xs font-medium text-muted-foreground">ExcaliFlow studio (vendored engine)</span>
        <Badge variant={ready ? "default" : "secondary"} className="text-[10px]">
          {ready ? "Engine ready" : "Loading…"}
        </Badge>
      </div>
      <iframe
        ref={frameRef}
        title="ExcaliFlow diagram studio"
        src={engineSrc}
        className="excaliflow-frame min-h-[min(70vh,720px)] w-full flex-1"
        allow="clipboard-write"
      />
    </div>
  )
}