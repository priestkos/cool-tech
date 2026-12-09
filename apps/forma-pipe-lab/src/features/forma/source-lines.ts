export function normalizeSourceLines(source: string): string[] {
  const rawLines = source.split("\n")
  const merged: string[] = []
  for (const raw of rawLines) {
    const line = raw.trimEnd()
    if (line.trim().length === 0 || line.trim().startsWith("#")) continue
    if (line.trimStart().startsWith("|") && merged.length > 0) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${line.trim()}`
    } else {
      merged.push(line.trim())
    }
  }
  return merged
}