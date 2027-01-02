import { Vector3 } from "three"

/** Axial depth in metres along the camera view axis (metersPerUnit = 1). */
export function axialFocusMeters(
  cameraPosition: Vector3,
  worldPoint: Vector3,
  viewDirection: Vector3,
): number {
  const axis = viewDirection.clone().normalize()
  const projected = worldPoint.clone().sub(cameraPosition).dot(axis)
  return Math.max(0.05, projected)
}