/** Repeat preset body text to scale glyph count (1–40 blocks). */
export function stressParagraph(base: string, multiplier: number): string {
  const n = Math.max(1, Math.min(40, Math.floor(multiplier)))
  if (n === 1) return base
  const parts: string[] = []
  for (let i = 0; i < n; i += 1) {
    parts.push(base.replace(/\.$/, ''))
  }
  return `${parts.join(' ')}.`
}

export function approximateGlyphCount(text: string): number {
  return [...text].length
}