import { buildHighlightChunks, classForKind } from "@/lib/highlight"
import type { SegmentRow } from "@/lib/api"

type Props = {
  text: string
  segments: SegmentRow[]
}

/** Safe highlight view: only React text nodes, no innerHTML. */
export function HighlightedDocument({ text, segments }: Props) {
  const chunks = buildHighlightChunks(text, segments)
  if (!text) {
    return <p className="text-sm text-muted-foreground">Paste or pick a sample to analyze.</p>
  }
  return (
    <p className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed">
      {chunks.map((chunk) => (
        <span key={`${chunk.start}-${chunk.end}-${chunk.kind}`} className={`rounded-sm px-0.5 ${classForKind(chunk.kind)}`}>
          {text.slice(chunk.start, chunk.end)}
        </span>
      ))}
    </p>
  )
}