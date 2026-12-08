export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function exportHtml(filename: string, html: string) {
  downloadBlob(filename, new Blob([html], { type: "text/html;charset=utf-8" }))
}

export function extractSvgMarkup(html: string): string | null {
  const match = html.match(/<svg[\s\S]*?<\/svg>/i)
  return match ? match[0] : null
}

export function exportSvg(filename: string, html: string) {
  const svg = extractSvgMarkup(html)
  if (!svg) throw new Error("No SVG found in diagram HTML")
  downloadBlob(filename, new Blob([svg], { type: "image/svg+xml;charset=utf-8" }))
}

export async function exportPng(filename: string, html: string): Promise<void> {
  const svg = extractSvgMarkup(html)
  if (!svg) throw new Error("No SVG found in diagram HTML")
  const blob = await svgToPngBlob(svg)
  downloadBlob(filename.replace(/\.html$/i, ".png"), blob)
}

async function svgToPngBlob(svgMarkup: string): Promise<Blob> {
  const parser = new DOMParser()
  const doc = parser.parseFromString(svgMarkup, "image/svg+xml")
  const svgEl = doc.documentElement
  const viewBox = svgEl.getAttribute("viewBox")
  let width = Number(svgEl.getAttribute("width"))
  let height = Number(svgEl.getAttribute("height"))
  if (viewBox) {
    const parts = viewBox.split(/\s+/).map(Number)
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3])) {
      width = parts[2]!
      height = parts[3]!
    }
  }
  if (!Number.isFinite(width) || width <= 0) width = 1200
  if (!Number.isFinite(height) || height <= 0) height = 640

  const canvas = document.createElement("canvas")
  canvas.width = Math.ceil(width)
  canvas.height = Math.ceil(height)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas 2d unavailable")

  const serialized = new XMLSerializer().serializeToString(svgEl)
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`
  await new Promise<void>((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve()
    }
    img.onerror = () => reject(new Error("Failed to rasterize SVG"))
    img.src = url
  })

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encode failed"))), "image/png")
  })
}