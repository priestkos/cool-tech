import type { Page } from 'playwright'

export interface CanvasLuminanceResult {
  ok: boolean
  reason: string | null
  meanLuma: number
  maxLuma?: number
  darkFraction?: number
  brightFraction?: number
  inkBrightFraction?: number
}

/** Fallback when canvas readback is opaque black on SwiftShader: decode viewport PNG in-page. */
export async function verifyViewportScreenshotHasContent(
  page: Page,
  minMean = 8,
): Promise<CanvasLuminanceResult> {
  const viewport = page.getByTestId('viewport')
  const pngB64 = (await viewport.screenshot({ type: 'png' })).toString('base64')
  return page.evaluate(
    async ({ b64, threshold }) => {
      const blob = await fetch(`data:image/png;base64,${b64}`).then((r) => r.blob())
      const bitmap = await createImageBitmap(blob)
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')
      if (!ctx) return { ok: false, meanLuma: 0, reason: '2d ctx missing' }
      ctx.drawImage(bitmap, 0, 0)
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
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
        if (l >= 18) bright += 1
      }
      const meanLuma = n ? sum / n : 0
      const darkFraction = n ? dark / n : 0
      const brightFraction = n ? bright / n : 0
      const ok =
        meanLuma >= threshold &&
        meanLuma < 248 &&
        maxLuma >= 18 &&
        darkFraction >= 0.5 &&
        brightFraction >= 0.0001
      return {
        ok,
        meanLuma,
        maxLuma,
        darkFraction,
        brightFraction,
        reason: ok ? null : 'viewport lacks visible text contrast',
      }
    },
    { b64: pngB64, threshold: minMean },
  )
}

async function analyzeWebGpuCanvas(
  page: Page,
  minMean: number,
): Promise<CanvasLuminanceResult> {
  return page.evaluate(async (threshold) => {
    const canvas =
      document.querySelector('canvas.ultra-lab-canvas') ?? document.querySelector('canvas')
    if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
      return { ok: false, reason: 'no canvas', meanLuma: 0 }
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

  let imageLoaded = false
    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob null'))), 'image/png')
      })
      const bitmap = await createImageBitmap(blob)
      ctx.drawImage(bitmap, 0, 0)
      imageLoaded = true
    } catch {
      try {
        ctx.drawImage(canvas, 0, 0)
        imageLoaded = true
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
      if (l >= 18) bright += 1
    }
    const meanLuma = n ? sum / n : 0
    const darkFraction = n ? dark / n : 0
    const brightFraction = n ? bright / n : 0

    // Legible near-white ink should populate the center band, not just emoji edges.
    const x0 = Math.floor(w * 0.12)
    const x1 = Math.ceil(w * 0.88)
    const y0 = Math.floor(h * 0.12)
    const y1 = Math.ceil(h * 0.88)
    let inkBright = 0
    let inkSamples = 0
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const i = (y * w + x) * 4
        const l =
          0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0)
        inkSamples += 1
        if (l >= 150) inkBright += 1
      }
    }
    const inkBrightFraction = inkSamples ? inkBright / inkSamples : 0

    const ok =
      meanLuma >= threshold &&
      meanLuma < 248 &&
      maxLuma >= 18 &&
      darkFraction >= 0.5 &&
      brightFraction >= 0.0001 &&
      inkBrightFraction >= 0.004
    return {
      ok,
      meanLuma,
      maxLuma,
      darkFraction,
      brightFraction,
      inkBrightFraction,
      reason: ok
        ? null
        : imageLoaded
          ? inkBrightFraction < 0.004
            ? 'text ink too dim in viewport center'
            : 'canvas lacks visible text'
          : 'canvas decode failed',
    }
  }, minMean)
}

export async function verifyCanvasHasVisibleContent(
  page: Page,
  minMean = 8,
): Promise<CanvasLuminanceResult> {
  const canvasResult = await analyzeWebGpuCanvas(page, minMean)
  if (canvasResult.ok) return canvasResult
  const viewportResult = await verifyViewportScreenshotHasContent(page, minMean)
  const merged = viewportResult.ok ? viewportResult : canvasResult
  return {
    ...merged,
    reason: [canvasResult.reason, viewportResult.reason].filter(Boolean).join('; '),
  }
}