/** Marks explore mount ready after open frame + raised curtain. */
export function markExploreStageReady(mount: HTMLElement, open: boolean) {
  mount.dataset.stageFrame = 'open'
  mount.dataset.curtainOpen = open ? 'true' : 'false'
  mount.dataset.stageReady = open ? 'true' : 'false'
}

/** Playwright helper: WebGL pixel read + dataset flags (2d context is null on WebGL canvases). */
export function stageReadyCheckScript() {
  return () => {
    const mount = document.querySelector('[data-testid="stage-mount"]') as HTMLElement | null
    if (!mount || mount.dataset.stageReady !== 'true') return false
    const canvas = mount.querySelector('canvas') as HTMLCanvasElement | null
    if (!canvas || canvas.width < 16) return false
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!gl) return false
    const w = canvas.width
    const h = canvas.height
    const size = 12
    const x = Math.floor(w * 0.48)
    const y = Math.floor(h * 0.42)
    const buf = new Uint8Array(size * size * 4)
    gl.readPixels(x, y, size, size, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    let bright = 0
    let vivid = 0
    for (let i = 0; i < buf.length; i += 4) {
      const r = buf[i]!
      const g = buf[i + 1]!
      const b = buf[i + 2]!
      const sum = r + g + b
      if (sum > 40) bright++
      if (Math.max(r, g, b) - Math.min(r, g, b) > 18 && sum > 60) vivid++
    }
    return bright > 40 && vivid > 12
  }
}