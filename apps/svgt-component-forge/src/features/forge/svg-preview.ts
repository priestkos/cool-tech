export function createSvgPreviewUrl(svg: string): string | null {
  if (!svg.trimStart().startsWith("<svg")) return null
  return URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
}
