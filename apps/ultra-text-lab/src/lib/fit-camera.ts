import type { PerspectiveCamera } from 'three'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'

/** Distance along +Z so `width`×`height` content fits in the camera frustum with padding. */
export function fitDistanceForBounds(
  width: number,
  height: number,
  fovDeg: number,
  aspect: number,
  padding = 1.28,
): number {
  if (!(width > 0) || !(height > 0) || !(aspect > 0)) return 400
  const fov = (fovDeg * Math.PI) / 180
  const distY = height / 2 / Math.tan(fov / 2)
  const distX = width / 2 / (Math.tan(fov / 2) * aspect)
  return Math.max(distX, distY, 120) * padding
}

export function applyCameraFit(
  camera: PerspectiveCamera,
  controls: OrbitControls,
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  padding = 1.28,
): number {
  const dist = fitDistanceForBounds(width, height, camera.fov, camera.aspect, padding)
  controls.target.set(centerX, centerY, 0)
  camera.position.set(centerX, centerY, dist)
  controls.update()
  return dist
}