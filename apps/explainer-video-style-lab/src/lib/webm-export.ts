import { EXPORT_FAILED_MESSAGE } from './playback'
import { getDemoWindow } from './stage-bridge'

function findGlCanvas(doc: Document): HTMLCanvasElement | null {
  const wrapper = doc.getElementById('explainer-stage-wrapper')
  if (!wrapper?.firstElementChild) return null
  const glDiv = wrapper.firstElementChild as HTMLElement
  return glDiv.querySelector('canvas')
}

export type RecordSceneOptions = {
  iframe: HTMLIFrameElement
  durationSec: number
  onProgress?: (p: number) => void
}

export async function recordSceneToWebm({
  iframe,
  durationSec,
  onProgress,
}: RecordSceneOptions): Promise<Blob> {
  const doc = iframe.contentDocument
  const win = getDemoWindow(iframe)
  const stage = win?.STAGE
  if (!doc || !stage || !win?.seekTo) throw new Error(EXPORT_FAILED_MESSAGE)

  const mainCanvas = doc.getElementById('explainer-canvas') as HTMLCanvasElement | null
  if (!mainCanvas) throw new Error(EXPORT_FAILED_MESSAGE)

  const w = stage.W
  const h = stage.H
  const recordCanvas = document.createElement('canvas')
  recordCanvas.width = w
  recordCanvas.height = h
  const ctx = recordCanvas.getContext('2d')
  if (!ctx) throw new Error(EXPORT_FAILED_MESSAGE)

  const stream = recordCanvas.captureStream(30)
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm'
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 })
  const chunks: BlobPart[] = []

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  const glCanvas = findGlCanvas(doc)
  let raf = 0
  const startWall = performance.now()
  const startT = stage.currentTime

  const drawFrame = () => {
    ctx.fillStyle = '#06080D'
    ctx.fillRect(0, 0, w, h)
    if (glCanvas && glCanvas.width > 0) ctx.drawImage(glCanvas, 0, 0, w, h)
    ctx.drawImage(mainCanvas, 0, 0, w, h)
  }

  stage.playing = true
  recorder.start(200)

  await new Promise<void>((resolve, reject) => {
    recorder.onerror = () => reject(new Error(EXPORT_FAILED_MESSAGE))
    recorder.onstop = () => resolve()

    const loop = () => {
      drawFrame()
      const elapsed = (performance.now() - startWall) / 1000
      onProgress?.(Math.min(1, elapsed / durationSec))
      if (elapsed >= durationSec) {
        stage.playing = false
        win.seekTo?.(startT)
        recorder.stop()
        cancelAnimationFrame(raf)
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
  })

  return new Blob(chunks, { type: mime })
}