/** Viewer timeline helpers (upstream `W.end` is 15s). */
export const SEQUENCE_END = 15

export function clampScrub(value: number, end = SEQUENCE_END - 0.01): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(end, Math.max(0, value))
}

export function togglePlaying(playing: boolean): boolean {
  return !playing
}

/** Upstream play bar uses 1 ↔ 0.25 quarter speed. */
export function toggleQuarterSpeed(speed: number): number {
  return speed === 1 ? 0.25 : 1
}

export function playbackDelta(dtSeconds: number, speed: number, playing: boolean, scrubbing: boolean): number {
  if (!playing || scrubbing) return 0
  return dtSeconds * speed
}

export function wrapSequenceTime(t: number, end = SEQUENCE_END): number {
  if (t < end) return t
  return t % end
}

export function progressFraction(t: number, end = SEQUENCE_END): number {
  return clampScrub(t, end) / end
}