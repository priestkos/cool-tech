export type ExplainerStageHandle = {
  playing: boolean
  currentTime: number
  meta: { duration: number }
  W: number
  H: number
  setAspect: (aspect: string) => void
}

export type ExplainerDemoWindow = Window & {
  STAGE?: ExplainerStageHandle
  seekTo?: (t: number) => void
}

export function getDemoWindow(iframe: HTMLIFrameElement | null): ExplainerDemoWindow | null {
  if (!iframe?.contentWindow) return null
  return iframe.contentWindow as ExplainerDemoWindow
}

export function readRendererString(iframe: HTMLIFrameElement | null): string | null {
  const win = getDemoWindow(iframe)
  const doc = iframe?.contentDocument
  if (!win || !doc) return null
  const canvases = Array.from(doc.querySelectorAll('canvas'))
  for (const canvas of canvases) {
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!gl) continue
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    if (ext) return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) as string
  }
  return 'Canvas 2D (no WebGL canvas)'
}

export async function waitForStage(
  iframe: HTMLIFrameElement,
  timeoutMs = 45_000,
): Promise<ExplainerStageHandle> {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const tick = () => {
      const stage = getDemoWindow(iframe)?.STAGE
      if (stage && stage.meta?.duration > 0) {
        resolve(stage)
        return
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error('Timed out waiting for explainer stage'))
        return
      }
      requestAnimationFrame(tick)
    }
    tick()
  })
}

export function syncStagePlayback(iframe: HTMLIFrameElement, playing: boolean) {
  const stage = getDemoWindow(iframe)?.STAGE
  if (stage) stage.playing = playing
}

export function seekStage(iframe: HTMLIFrameElement, t: number) {
  const win = getDemoWindow(iframe)
  if (win?.seekTo) win.seekTo(t)
  else getDemoWindow(iframe)?.STAGE && (getDemoWindow(iframe)!.STAGE!.currentTime = t)
}