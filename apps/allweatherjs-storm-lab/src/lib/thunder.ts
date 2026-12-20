/** Speed of sound in dry air at ~20 °C (m/s); matches AllWeatherJS sound.js. */
export const SOUND_SPEED_MPS = 343

/** Web Audio arrival time for thunder after a flash (seconds from `at`). */
export function thunderArrivalDelaySeconds(distanceMetres: number, at = 0): number {
  const metres = Math.min(Math.max(0, distanceMetres), 100_000)
  return Math.max(0, at) + metres / SOUND_SPEED_MPS
}

/** Stereo pan from flash position and camera basis (same formula as createWeatherSound). */
export function stereoPanFromFlash(
  flash: { x: number; y?: number; z: number },
  observer: { x: number; y?: number; z: number },
  right: { x: number; y?: number; z: number },
): number {
  const x = flash.x - (observer.x ?? 0)
  const y = (flash.y ?? 0) - (observer.y ?? 0)
  const z = flash.z - (observer.z ?? 0)
  const rx = right.x ?? 1
  const ry = right.y ?? 0
  const rz = right.z ?? 0
  const distance = Math.hypot(x, y, z)
  const span = distance * Math.hypot(rx, ry, rz)
  if (span <= 0) return 0
  return Math.max(-1, Math.min(1, (x * rx + y * ry + z * rz) / span))
}