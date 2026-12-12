export function createSvgPreviewUrl(svg: string): string | null {
  if (!svg.trimStart().startsWith("<svg")) return null
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
