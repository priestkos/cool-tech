const MAX_LINE_CHARS = 1000

export function formatSourceForDisplay(text: string): { text: string; truncatedLineCount: number } {
  let truncatedLineCount = 0
  const lines = text.split('\n')
  const formatted = lines.map((line) => {
    if (line.length <= MAX_LINE_CHARS) return line
    truncatedLineCount++
    return `${line.slice(0, MAX_LINE_CHARS)}… [truncated ${(line.length - MAX_LINE_CHARS).toLocaleString()} chars]`
  })
  return { text: formatted.join('\n'), truncatedLineCount }
}