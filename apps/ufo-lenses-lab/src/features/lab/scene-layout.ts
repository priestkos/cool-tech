import { Vector3 } from "three"
import { axialFocusMeters } from "./focus-math"

/** Matches `BokehScene` camera + OrbitControls target. */
export const CAMERA_POSITION = new Vector3(0, 0.42, 0)
export const ORBIT_TARGET = new Vector3(0, 0.22, -0.62)

export const SUBJECT_POSITIONS = {
  sphere: new Vector3(-0.55, 0.22, -0.425),
  cube: new Vector3(0, 0.18, -0.565),
  torus: new Vector3(0.62, 0.2, -0.835),
} as const

export function viewAxisFromOrbitTarget(): Vector3 {
  return ORBIT_TARGET.clone().sub(CAMERA_POSITION).normalize()
}

export function defaultFocusForSubject(subject: keyof typeof SUBJECT_POSITIONS): number {
  return axialFocusMeters(CAMERA_POSITION, SUBJECT_POSITIONS[subject], viewAxisFromOrbitTarget())
}