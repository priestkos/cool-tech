export function downloadText(filename: string, text: string, mime = "application/json"): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.rel = "noopener"
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function downloadDataUrl(filename: string, dataUrl: string): void {
  const anchor = document.createElement("a")
  anchor.href = dataUrl
  anchor.download = filename
  anchor.rel = "noopener"
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
}

export async function canvasFromElement(root: HTMLElement): Promise<HTMLCanvasElement | null> {
  const canvas = root.querySelector("canvas")
  if (canvas instanceof HTMLCanvasElement) {
    return canvas
  }
  const svg = root.querySelector("svg")
  if (!(svg instanceof SVGSVGElement)) {
    return null
  }
  const serialized = new XMLSerializer().serializeToString(svg)
  const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.decoding = "async"
    const loaded = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error("SVG rasterize failed"))
    })
    img.src = url
    await loaded
    const out = document.createElement("canvas")
    out.width = Math.max(1, Math.floor(svg.width.baseVal.value || svg.clientWidth || 640))
    out.height = Math.max(1, Math.floor(svg.height.baseVal.value || svg.clientHeight || 360))
    const ctx = out.getContext("2d")
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, out.width, out.height)
    return out
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function exportChartPng(root: HTMLElement, filename: string): Promise<boolean> {
  const canvas = await canvasFromElement(root)
  if (!canvas) return false
  const dataUrl = canvas.toDataURL("image/png")
  downloadDataUrl(filename, dataUrl)
  return true
}