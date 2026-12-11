/** Rolling ms/frame from the same wall-clock delta used for fps in upstream examples. */
export function msFromDeltaSeconds(dtSeconds: number): number {
  if (!(dtSeconds > 0)) return 0
  return dtSeconds * 1000
}

export class FpsAccumulator {
  private frames = 0
  private windowStart = -1
  private lastFps = 0
  private lastMs = 0

  tick(nowMs: number, dtSeconds: number): { fps: number; msPerFrame: number } | null {
    this.frames += 1
    this.lastMs = msFromDeltaSeconds(dtSeconds)
    if (this.windowStart < 0) this.windowStart = nowMs
    const elapsed = nowMs - this.windowStart
    if (elapsed < 500) return null
    this.lastFps = (this.frames * 1000) / elapsed
    this.frames = 0
    this.windowStart = nowMs
    return { fps: this.lastFps, msPerFrame: this.lastMs }
  }
}