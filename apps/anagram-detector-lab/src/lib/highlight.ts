import type { SegmentRow } from "@/lib/api"

export type SpanKind = "H" | "AA" | "AG" | "gap"

const LABEL_CLASS: Record<string, string> = {
  H: "bg-emerald-200/80 text-emerald-950 dark:bg-emerald-900/50 dark:text-emerald-100",
  AA: "bg-amber-200/80 text-amber-950 dark:bg-amber-900/50 dark:text-amber-100",
  AG: "bg-rose-200/80 text-rose-950 dark:bg-rose-900/50 dark:text-rose-100",
  gap: "bg-muted/40 text-muted-foreground",
}

/** Merge overlapping source ranges into non-overlapping render chunks. */
export function buildHighlightChunks(text: string, segments: SegmentRow[]) {
  const n = text.length
  if (n === 0) return [] as { start: number; end: number; kind: SpanKind }[]

  const labels: (SpanKind | null)[] = Array.from({ length: n }, () => null)
  for (const seg of segments) {
    const label = seg.label === "H" || seg.label === "AA" || seg.label === "AG" ? seg.label : "gap"
    const a = Math.max(0, Math.min(n, seg.start))
    const b = Math.max(a, Math.min(n, seg.end))
    for (let i = a; i < b; i += 1) {
      if (labels[i] === null) labels[i] = label
    }
  }

  const chunks: { start: number; end: number; kind: SpanKind }[] = []
  let i = 0
  while (i < n) {
    const kind: SpanKind = labels[i] ?? "gap"
    let j = i + 1
    while (j < n && (labels[j] ?? "gap") === kind) j += 1
    chunks.push({ start: i, end: j, kind })
    i = j
  }
  return chunks
}

export function classForKind(kind: SpanKind): string {
  return LABEL_CLASS[kind] ?? LABEL_CLASS.gap
}