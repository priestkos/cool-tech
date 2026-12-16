export type PlaybackMode = 'paused' | 'playing'

export function clampSeekTime(t: number, duration: number): number {
  if (!Number.isFinite(t) || duration <= 0) return 0
  return Math.min(Math.max(0, t), duration)
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

export type ExportState =
  | { status: 'idle' }
  | { status: 'recording'; progress: number }
  | { status: 'unsupported'; message: string }
  | { status: 'error'; message: string }
  | { status: 'done'; blobUrl: string }

export const EXPORT_UNSUPPORTED_MESSAGE =
  'WebM export is not supported in this browser. Try Chrome or Firefox with MediaRecorder.'

export const EXPORT_FAILED_MESSAGE = 'Recording failed. Try again or pick a shorter segment.'

export function mediaRecorderSupported(): boolean {
  if (typeof MediaRecorder === 'undefined') return false
  return typeof HTMLCanvasElement.prototype.captureStream === 'function'
}