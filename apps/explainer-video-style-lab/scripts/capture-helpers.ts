/** Pixel probes and luminance gates for capture evidence. */

import fs from 'node:fs'

export async function seekTimeline(page: import('playwright').Page, seconds: number) {
  await page.getByTestId('timeline-scrub').evaluate((el: HTMLInputElement, t: number) => {
    el.value = String(t)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, seconds)
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const iframe = document.querySelector('[data-testid="demo-iframe"]') as HTMLIFrameElement | null
    const win = iframe?.contentWindow as { seekTo?: (n: number) => void; STAGE?: { currentTime: number } } | null
    const t = win?.STAGE?.currentTime
    if (typeof t === 'number' && win?.seekTo) win.seekTo(t)
  })
  await page.waitForTimeout(350)
}

export type StageLuminance = {
  meanLuma: number
  nonDarkRatio: number
  vividRatio: number
  hasGlCanvas: boolean
  ok: boolean
}

export type StageLuminanceDetail = StageLuminance & {
  glMeanLuma: number
  glNonDarkRatio: number
  lowerMeanLuma: number
  lowerVividRatio: number
}

const LUM_THRESHOLDS = {
  meanLuma: 38,
  nonDarkRatio: 0.22,
  vividRatio: 0.08,
  webglMeanLuma: 32,
  webglNonDarkRatio: 0.12,
  webglVividRatio: 0.05,
  lowerMeanLuma: 28,
  lowerVividRatio: 0.04,
  mountMeanLuma: 42,
  mountNonDarkRatio: 0.2,
}

function analyzeRgba(data: Uint8ClampedArray): Pick<StageLuminance, 'meanLuma' | 'nonDarkRatio' | 'vividRatio'> {
  const pixels = data.length / 4
  let sumLuma = 0
  let nonDark = 0
  let vivid = 0
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!
    const g = data[i + 1]!
    const b = data[i + 2]!
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
    sumLuma += luma
    if (luma > 32) nonDark++
    if (Math.max(r, g, b) - Math.min(r, g, b) > 16 && r + g + b > 55) vivid++
  }
  return {
    meanLuma: sumLuma / pixels,
    nonDarkRatio: nonDark / pixels,
    vividRatio: vivid / pixels,
  }
}

/** Read 2D stage canvas + optional WebGL layer inside the demo iframe. */
export async function probeIframeCompositeLuminance(page: import('playwright').Page): Promise<StageLuminanceDetail> {
  return page.evaluate((thresholds) => {
    function analyze(data: Uint8ClampedArray) {
      const pixels = data.length / 4
      let sumLuma = 0
      let nonDark = 0
      let vivid = 0
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]!
        const g = data[i + 1]!
        const b = data[i + 2]!
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
        sumLuma += luma
        if (luma > 32) nonDark++
        if (Math.max(r, g, b) - Math.min(r, g, b) > 16 && r + g + b > 55) vivid++
      }
      return {
        meanLuma: sumLuma / pixels,
        nonDarkRatio: nonDark / pixels,
        vividRatio: vivid / pixels,
      }
    }

    function regionStats(
      data: Uint8ClampedArray,
      width: number,
      height: number,
      y0Frac: number,
      y1Frac: number,
    ) {
      const y0 = Math.floor(height * y0Frac)
      const y1 = Math.floor(height * y1Frac)
      const slice = new Uint8ClampedArray((y1 - y0) * width * 4)
      let o = 0
      for (let y = y0; y < y1; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4
          slice[o++] = data[i]!
          slice[o++] = data[i + 1]!
          slice[o++] = data[i + 2]!
          slice[o++] = data[i + 3]!
        }
      }
      return analyze(slice)
    }

    const iframe = document.querySelector('[data-testid="demo-iframe"]') as HTMLIFrameElement | null
    const doc = iframe?.contentDocument
    const fail: StageLuminanceDetail = {
      meanLuma: 0,
      nonDarkRatio: 0,
      vividRatio: 0,
      hasGlCanvas: false,
      ok: false,
      glMeanLuma: 0,
      glNonDarkRatio: 0,
      lowerMeanLuma: 0,
      lowerVividRatio: 0,
    }
    if (!doc) return fail

    const canvas = doc.getElementById('explainer-canvas') as HTMLCanvasElement | null
    if (!canvas?.width) return fail

    const wrapper = doc.getElementById('explainer-stage-wrapper')
    const glCanvas = wrapper?.querySelector('div canvas') as HTMLCanvasElement | undefined
    const hasGlCanvas = Boolean(glCanvas && glCanvas.width > 0)

    const cw = canvas.width
    const ch = canvas.height
    const scratch = doc.createElement('canvas')
    scratch.width = cw
    scratch.height = ch
    const sctx = scratch.getContext('2d')
    if (!sctx) return fail

    if (hasGlCanvas && glCanvas) sctx.drawImage(glCanvas, 0, 0, cw, ch)
    sctx.drawImage(canvas, 0, 0, cw, ch)

    const sampleW = 96
    const sampleH = 54
    const scale = doc.createElement('canvas')
    scale.width = sampleW
    scale.height = sampleH
    const sc = scale.getContext('2d')
    if (!sc) return fail
    sc.drawImage(scratch, 0, 0, sampleW, sampleH)
    const full = sc.getImageData(0, 0, sampleW, sampleH)
    const composite = analyze(full.data)

    let glMeanLuma = 0
    let glNonDarkRatio = 0
    if (hasGlCanvas && glCanvas) {
      const glScale = doc.createElement('canvas')
      glScale.width = sampleW
      glScale.height = sampleH
      const glc = glScale.getContext('2d')
      if (glc) {
        glc.drawImage(glCanvas, 0, 0, sampleW, sampleH)
        const gd = glc.getImageData(0, 0, sampleW, sampleH).data
        let sumLuma = 0
        let nonDark = 0
        const pixels = gd.length / 4
        for (let i = 0; i < gd.length; i += 4) {
          const r = gd[i]!
          const g = gd[i + 1]!
          const b = gd[i + 2]!
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
          sumLuma += luma
          if (luma > 32) nonDark++
        }
        glMeanLuma = sumLuma / pixels
        glNonDarkRatio = nonDark / pixels
      }
    }

    const lower = regionStats(full.data, sampleW, sampleH, 0.35, 1)

    const ok =
      composite.meanLuma >= thresholds.meanLuma &&
      composite.nonDarkRatio >= thresholds.nonDarkRatio &&
      composite.vividRatio >= thresholds.vividRatio &&
      lower.meanLuma >= thresholds.lowerMeanLuma &&
      lower.vividRatio >= thresholds.lowerVividRatio &&
      (!hasGlCanvas ||
        (glMeanLuma >= thresholds.webglMeanLuma &&
          glNonDarkRatio >= thresholds.webglNonDarkRatio &&
          composite.vividRatio >= thresholds.webglVividRatio))

    return {
      meanLuma: composite.meanLuma,
      nonDarkRatio: composite.nonDarkRatio,
      vividRatio: composite.vividRatio,
      hasGlCanvas,
      glMeanLuma,
      glNonDarkRatio,
      lowerMeanLuma: lower.meanLuma,
      lowerVividRatio: lower.vividRatio,
      ok,
    }
  }, LUM_THRESHOLDS)
}

export async function ffmpegPngStats(pngPath: string): Promise<{ yavg: number; uavg: number }> {
  const proc = Bun.spawn(
    ['ffmpeg', '-hide_banner', '-i', pngPath, '-vf', 'signalstats', '-frames:v', '1', '-f', 'null', '-'],
    { stdout: 'ignore', stderr: 'pipe' },
  )
  const stderr = await new Response(proc.stderr).text()
  await proc.exited
  const y = stderr.match(/lavfi\.signalstats\.YAVG=([\d.-]+)/)?.[1] ?? stderr.match(/YAVG:([\d.]+)/)?.[1]
  const u = stderr.match(/lavfi\.signalstats\.UAVG=([\d.-]+)/)?.[1]
  return { yavg: y ? parseFloat(y) : 0, uavg: u ? parseFloat(u) : 0 }
}

/** Decode stage-mount screenshot bytes in-page and assert luminance (not ffmpeg-only). */
export async function assertStageMountLuminance(
  page: import('playwright').Page,
  pngPath: string,
  minMeanLuma = LUM_THRESHOLDS.mountMeanLuma,
): Promise<{ yavg: number; meanLuma: number; nonDarkRatio: number }> {
  await page.getByTestId('stage-mount').screenshot({ path: pngPath })
  const pngB64 = fs.readFileSync(pngPath).toString('base64')
  const stats = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(await fetch(`data:image/png;base64,${b64}`).then((r) => r.blob()))
    const c = document.createElement('canvas')
    c.width = bmp.width
    c.height = bmp.height
    const ctx = c.getContext('2d')
    if (!ctx) return { meanLuma: 0, nonDarkRatio: 0, vividRatio: 0 }
    ctx.drawImage(bmp, 0, 0)
    const data = ctx.getImageData(0, 0, c.width, c.height).data
    const pixels = data.length / 4
    let sumLuma = 0
    let nonDark = 0
    let vivid = 0
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]!
      const g = data[i + 1]!
      const b = data[i + 2]!
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
      sumLuma += luma
      if (luma > 32) nonDark++
      if (Math.max(r, g, b) - Math.min(r, g, b) > 16 && r + g + b > 55) vivid++
    }
    const meanLuma = sumLuma / pixels
    const nonDarkRatio = nonDark / pixels
    return { meanLuma, nonDarkRatio, vividRatio: vivid / pixels }
  }, pngB64)

  const ff = await ffmpegPngStats(pngPath)
  const yavg = ff.yavg > 0 ? ff.yavg : stats.meanLuma

  if (stats.meanLuma < minMeanLuma || stats.nonDarkRatio < LUM_THRESHOLDS.mountNonDarkRatio) {
    throw new Error(
      `stage-mount meanLuma ${stats.meanLuma.toFixed(1)} / nonDark ${(stats.nonDarkRatio * 100).toFixed(1)}% below gate (file ${pngPath})`,
    )
  }
  return { yavg, meanLuma: stats.meanLuma, nonDarkRatio: stats.nonDarkRatio }
}

/** Headless screenshots/video miss iframe GPU layers; mirror flattened demo canvas on stage-mount. */
export async function startCaptureFlattenOverlay(page: import('playwright').Page) {
  await page.evaluate(() => {
    const mount = document.querySelector('[data-testid="stage-mount"]') as HTMLElement | null
    const iframe = document.querySelector('[data-testid="demo-iframe"]') as HTMLIFrameElement | null
    if (!mount || !iframe) return

    const refresh = () => {
      const doc = iframe.contentDocument
      const canvas = doc?.getElementById('explainer-canvas') as HTMLCanvasElement | null
      if (!canvas?.width) return
      let img = mount.querySelector('[data-capture-flat]') as HTMLImageElement | null
      if (!img) {
        img = document.createElement('img')
        img.dataset.captureFlat = '1'
        img.alt = ''
        img.style.cssText =
          'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:40;pointer-events:none;background:#06080D'
        mount.appendChild(img)
      }
      try {
        img.src = canvas.toDataURL('image/jpeg', 0.93)
      } catch {
        /* ignore taint */
      }
      iframe.style.visibility = 'hidden'
    }

    refresh()
    const id = window.setInterval(refresh, 120)
    ;(window as unknown as { __captureFlatTimer?: number }).__captureFlatTimer = id
  })
}

export async function stopCaptureFlattenOverlay(page: import('playwright').Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __captureFlatTimer?: number }
    if (w.__captureFlatTimer) window.clearInterval(w.__captureFlatTimer)
    delete w.__captureFlatTimer
    document.querySelector('[data-capture-flat]')?.remove()
    const iframe = document.querySelector('[data-testid="demo-iframe"]') as HTMLElement | null
    if (iframe) iframe.style.visibility = ''
  })
}

/** Gate screenshots and video: iframe composite must pass, then stage-mount must look drawn. */
export async function assertStageReadyForCapture(page: import('playwright').Page, mountCheckPath: string) {
  const probe = await probeIframeCompositeLuminance(page)
  if (!probe.ok) {
    throw new Error(`iframe composite failed luminance gate: ${JSON.stringify(probe)}`)
  }
  await startCaptureFlattenOverlay(page)
  await page.waitForTimeout(200)
  const mount = await assertStageMountLuminance(page, mountCheckPath)
  return { probe, mount }
}

export const WEBGL_SEEK_CANDIDATES_SEC = [8, 9, 10, 11, 12, 13, 14]

export async function seekUntilCompositePasses(
  page: import('playwright').Page,
  candidates: number[] = WEBGL_SEEK_CANDIDATES_SEC,
): Promise<{ seekSec: number; probe: StageLuminanceDetail }> {
  let last: StageLuminanceDetail | null = null
  for (const seekSec of candidates) {
    await seekTimeline(page, seekSec)
    for (let i = 0; i < 14; i++) {
      const probe = await probeIframeCompositeLuminance(page)
      last = probe
      if (probe.ok) return { seekSec, probe }
      await page.waitForTimeout(350)
    }
  }
  throw new Error(`No seek produced visible composite (last: ${JSON.stringify(last)})`)
}

export async function waitBeforeRecording(page: import('playwright').Page) {
  await seekUntilCompositePasses(page)
  await page.getByTestId('stage-mount').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const mountTmp = `/tmp/explainer-pre-record-mount-${Date.now()}.png`
  await startCaptureFlattenOverlay(page)
  await page.waitForTimeout(180)
  await assertStageMountLuminance(page, mountTmp)
  fs.unlinkSync(mountTmp)
}

export async function waitLoadingOverlayHidden(page: import('playwright').Page, timeoutMs = 60_000) {
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stage-mount"]')?.getAttribute('data-stage-ready') === 'true',
    undefined,
    { timeout: timeoutMs },
  )
  const loading = page.getByTestId('stage-mount').locator('text=Loading scene')
  await loading.waitFor({ state: 'hidden', timeout: timeoutMs }).catch(() => {})
}

export type StageCropBox = { x: number; y: number; width: number; height: number }

export async function measureStageMountCrop(page: import('playwright').Page): Promise<StageCropBox> {
  const box = await page.getByTestId('stage-mount').boundingBox()
  if (!box) throw new Error('stage-mount bounding box missing')
  const vp = page.viewportSize() ?? { width: 1440, height: 900 }
  const x = Math.max(0, Math.floor(box.x))
  const y = Math.max(0, Math.floor(box.y))
  const width = Math.min(vp.width - x, Math.floor(box.width))
  const height = Math.min(vp.height - y, Math.floor(box.height))
  return { x, y, width, height }
}

async function blackdetectLeadSec(
  src: string,
  reverse = false,
  crop?: StageCropBox,
): Promise<number> {
  const cropVf = crop ? `crop=${crop.width}:${crop.height}:${crop.x}:${crop.y},` : ''
  const proc = Bun.spawn(
    [
      'ffmpeg',
      '-hide_banner',
      ...(reverse
        ? ['-i', src, '-vf', `${cropVf}reverse,blackdetect=d=0.06:pix_th=0.14:pic_th=0.72`]
        : ['-i', src, '-vf', `${cropVf}blackdetect=d=0.06:pix_th=0.14:pic_th=0.72`]),
      '-an',
      '-f',
      'null',
      '-',
    ],
    { stdout: 'ignore', stderr: 'pipe' },
  )
  const stderr = await new Response(proc.stderr).text()
  await proc.exited
  const ends = [...stderr.matchAll(/black_end:([0-9.]+)/g)].map((m) => parseFloat(m[1]!))
  return ends.length > 0 ? Math.max(...ends) : 0
}

async function greyLoadingTailSec(src: string, crop?: StageCropBox): Promise<number> {
  const cropVf = crop ? `crop=${crop.width}:${crop.height}:${crop.x}:${crop.y},` : ''
  const proc = Bun.spawn(
    [
      'ffmpeg',
      '-hide_banner',
      '-i',
      src,
      '-vf',
      `${cropVf}reverse,signalstats`,
      '-an',
      '-f',
      'null',
      '-',
    ],
    { stdout: 'ignore', stderr: 'pipe' },
  )
  const stderr = await new Response(proc.stderr).text()
  await proc.exited
  const segments = stderr.match(/lavfi\.signalstats\.YAVG=([\d.-]+)/g) ?? []
  let tail = 0
  const frameDur = 1 / 30
  for (const token of segments.slice(0, 45)) {
    const y = parseFloat(token.split('=')[1] ?? '0')
    if (y > 18) break
    tail += frameDur
  }
  return tail
}

async function probeDurationSec(src: string): Promise<number> {
  const proc = Bun.spawn(
    ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', src],
    { stdout: 'pipe', stderr: 'ignore' },
  )
  const out = (await new Response(proc.stdout).text()).trim()
  await proc.exited
  return parseFloat(out) || 0
}

/** Trim leading + trailing black/near-black and dull loading tails. */
export async function trimVideoToDrawnContent(
  src: string,
  dest: string,
  crop?: StageCropBox,
): Promise<{ leadSec: number; trailSec: number }> {
  const leadBlack = await blackdetectLeadSec(src, false, crop)
  const trailBlackRaw = await blackdetectLeadSec(src, true, crop)
  const trailGrey = await greyLoadingTailSec(src, crop)
  const leadSec = Math.min(leadBlack + 0.12, 22)
  const trailBlack = trailBlackRaw > 2.5 ? 0 : trailBlackRaw
  let trailSec = Math.min(Math.max(trailBlack, trailGrey) + 0.35, 3)
  const duration = await probeDurationSec(src)
  let keep = duration - leadSec - trailSec
  const minKeep = 11
  if (keep < minKeep) {
    trailSec = Math.max(0, duration - leadSec - minKeep)
    keep = duration - leadSec - trailSec
  }
  keep = Math.max(6, keep)
  const trim = Bun.spawn(
    [
      'ffmpeg',
      '-y',
      '-ss',
      String(leadSec),
      '-i',
      src,
      '-t',
      String(keep),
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
  return { leadSec, trailSec }
}

export const probeStagePixels = probeIframeCompositeLuminance

export async function waitCompositeStageVisible(page: import('playwright').Page, timeoutMs = 90_000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const p = await probeIframeCompositeLuminance(page)
    if (p.ok) return p
    await page.waitForTimeout(350)
  }
  throw new Error('waitCompositeStageVisible timeout')
}