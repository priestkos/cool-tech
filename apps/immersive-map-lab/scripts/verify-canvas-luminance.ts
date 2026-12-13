import type { Page } from 'playwright'

export interface CanvasLuminanceResult {
  ok: boolean
  reason: string | null
  meanLuma: number
  maxLuma?: number
  darkFraction?: number
  brightFraction?: number
}

export async function verifyMapCanvasHasContent(
  page: Page,
  minMean = 6,
): Promise<CanvasLuminanceResult> {
  return page.evaluate(async (threshold) => {
    const host = document.querySelector('[data-testid="viewport"]')
    const canvas = host?.querySelector('canvas') ?? document.querySelector('canvas')
    if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
      return { ok: false, reason: 'no map canvas', meanLuma: 0 }
    }
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    const w = canvas.width
    const h = canvas.height
    if (w < 8 || h < 8) return { ok: false, reason: 'canvas too small', meanLuma: 0 }

    const probe = document.createElement('canvas')
    probe.width = w
    probe.height = h
    const ctx = probe.getContext('2d', { willReadFrequently: true })
    if (!ctx) return { ok: false, reason: '2d context failed', meanLuma: 0 }

    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob null'))), 'image/png')
      })
      const bitmap = await createImageBitmap(blob)
      ctx.drawImage(bitmap, 0, 0)
    } catch {
      try {
        ctx.drawImage(canvas, 0, 0)
      } catch {
        return { ok: false, reason: 'canvas readback failed', meanLuma: 0 }
      }
    }

    const { data } = ctx.getImageData(0, 0, w, h)
    let sum = 0
    let dark = 0
    let bright = 0
    let maxLuma = 0
    const n = data.length / 4
    for (let i = 0; i < data.length; i += 4) {
      const l =
        0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0)
      sum += l
      if (l > maxLuma) maxLuma = l
      if (l < 35) dark += 1
      if (l >= 20) bright += 1
    }
    const meanLuma = n ? sum / n : 0
    const darkFraction = n ? dark / n : 0
    const brightFraction = n ? bright / n : 0

    const ok =
      meanLuma >= threshold &&
      meanLuma < 252 &&
      maxLuma >= 22 &&
      brightFraction >= 0.002 &&
      darkFraction < 0.995
    return {
      ok,
      meanLuma,
      maxLuma,
      darkFraction,
      brightFraction,
      reason: ok ? null : 'map canvas looks blank or uniform (failed luma check)',
    }
  }, minMean)
}