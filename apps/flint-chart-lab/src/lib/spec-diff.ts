import { diffLines } from "diff"

export type DiffLine = {
  kind: "added" | "removed" | "unchanged"
  text: string
}

export function diffSpecText(before: string, after: string): DiffLine[] {
  const parts = diffLines(before, after)
  const lines: DiffLine[] = []
  for (const part of parts) {
    const kind = part.added ? "added" : part.removed ? "removed" : "unchanged"
    const chunk = part.value.replace(/\n$/, "")
    if (!chunk && part.value.endsWith("\n")) {
      lines.push({ kind, text: "" })
      continue
    }
    for (const row of chunk.split("\n")) {
      lines.push({ kind, text: row })
    }
  }
  return lines
}