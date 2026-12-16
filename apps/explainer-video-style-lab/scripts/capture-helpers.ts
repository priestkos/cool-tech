/** Pixel probes for vendored demo iframe (2D canvas + optional WebGL glContainer). */

export async function seekTimeline(page: import('playwright').Page, seconds: number) {
  await page.getByTestId('timeline-scrub').evaluate((el: HTMLInputElement, t: number) => {
    el.value = String(t)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, seconds)
  await page.waitForTimeout(400)
}

export type StagePixelProbe = {
  ok: boolean
  sum2d: number
  vivid2d: number
  sumGl: number
  vividGl: number
  hasGlCanvas: boolean
}

export async function probeStagePixels(page: import('playwright').Page): Promise<StagePixelProbe> {
  return page.evaluate(() => {
    const iframe = document.querySelector('[data-testid="demo-iframe"]') as HTMLIFrameElement | null
    const doc = iframe?.contentDocument
    if (!doc) {
      return { ok: false, sum2d: 0, vivid2d: 0, sumGl: 0, vividGl: 0, hasGlCanvas: false }
    }

    let sum2d = 0
    let vivid2d = 0
    const canvas = doc.getElementById('explainer-canvas') as HTMLCanvasElement | null
    if (canvas?.width) {
      const ctx = canvas.getContext('2d')
      if (ctx) {
        const w = canvas.width
        const h = canvas.height
        const data = ctx.getImageData(Math.floor(w * 0.3), Math.floor(h * 0.3), 40, 40).data
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]!
          const g = data[i + 1]!
          const b = data[i + 2]!
          sum2d += r + g + b
          if (Math.max(r, g, b) - Math.min(r, g, b) > 14 && r + g + b > 45) vivid2d++
        }
      }
    }

    const wrapper = doc.getElementById('explainer-stage-wrapper')
    const glCanvas = wrapper?.querySelector('div canvas') as HTMLCanvasElement | undefined
    const hasGlCanvas = Boolean(glCanvas && glCanvas.width > 0)

    let sumComposite = 0
    let vividComposite = 0
    if (canvas?.width && canvas.height) {
      const cw = canvas.width
      const ch = canvas.height
      const scratch = doc.createElement('canvas')
      scratch.width = cw
      scratch.height = ch
      const sctx = scratch.getContext('2d')
      if (sctx) {
        if (hasGlCanvas && glCanvas) sctx.drawImage(glCanvas, 0, 0, cw, ch)
        sctx.drawImage(canvas, 0, 0, cw, ch)
        const comp = sctx.getImageData(Math.floor(cw * 0.3), Math.floor(ch * 0.3), 40, 40).data
        for (let i = 0; i < comp.length; i += 4) {
          const r = comp[i]!
          const g = comp[i + 1]!
          const b = comp[i + 2]!
          sumComposite += r + g + b
          if (Math.max(r, g, b) - Math.min(r, g, b) > 14 && r + g + b > 45) vividComposite++
        }
      }
    }

    const sumGl = sumComposite
    const vividGl = vividComposite

    const vivid = vivid2d + vividGl
    const sum = sum2d + sumGl
    const nearBlack = vividComposite < 35 && vivid2d < 35
    const ok =
      !nearBlack &&
      (hasGlCanvas ? vividComposite >= 40 : vivid2d >= 40)
    return { ok, sum2d, vivid2d, sumGl: sumComposite, vividGl: vividComposite, hasGlCanvas }
  })
}

export async function waitCompositeStageVisible(
  page: import('playwright').Page,
  timeoutMs = 90_000,
): Promise<StagePixelProbe> {
  const start = Date.now()
  let last: StagePixelProbe = {
    ok: false,
    sum2d: 0,
    vivid2d: 0,
    sumGl: 0,
    vividGl: 0,
    hasGlCanvas: false,
  }
  while (Date.now() - start < timeoutMs) {
    last = await probeStagePixels(page)
    if (last.ok) return last
    await page.waitForTimeout(350)
  }
  throw new Error(
    `Stage pixels near-black after ${timeoutMs}ms (probe: ${JSON.stringify(last)})`,
  )
}

export async function trimLeadingBlackVideo(src: string, dest: string): Promise<number> {
  const proc = Bun.spawn(
    ['ffmpeg', '-hide_banner', '-i', src, '-vf', 'blackdetect=d=0.08:pix_th=0.08:pic_th=0.92', '-an', '-f', 'null', '-'],
    { stdout: 'ignore', stderr: 'pipe' },
  )
  const stderr = await new Response(proc.stderr).text()
  await proc.exited

  let skipSec = 0
  const ends = [...stderr.matchAll(/black_end:([0-9.]+)/g)].map((m) => parseFloat(m[1]!))
  if (ends.length > 0) skipSec = Math.max(...ends)
  skipSec = Math.min(skipSec + 0.15, 30)

  const trim = Bun.spawn(
    [
      'ffmpeg',
      '-y',
      '-ss',
      String(skipSec),
      '-i',
      src,
      '-c:v',
      'libvpx-vp9',
      '-crf',
      '34',
      '-b:v',
      '0',
      dest,
    ],
    { stdout: 'ignore', stderr: 'inherit' },
  )
  if ((await trim.exited) !== 0) throw new Error('ffmpeg trim failed')
  return skipSec
}