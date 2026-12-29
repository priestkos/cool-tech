/** `stage.stats.frame` stores mean frame gap in milliseconds. */
export function frameGapToFps(gapMs: number | null | undefined): number {
  if (gapMs == null || !Number.isFinite(gapMs) || gapMs <= 0) return 0
  return Math.round(1000 / gapMs)
}