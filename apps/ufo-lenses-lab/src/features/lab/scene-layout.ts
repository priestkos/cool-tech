import { Vector3 } from "three"
import { axialFocusMeters } from "./focus-math"

/** Camera sits back so foreground / mid / background subjects share the frame. */
export const CAMERA_POSITION = new Vector3(0, 0.32, 0.95)
export const ORBIT_TARGET = new Vector3(0, 0.2, -0.78)

export const SUBJECT_POSITIONS = {
  /** Foreground */
  sphere: new Vector3(-0.42, 0.2, -0.38),
  /** Midground */
  cube: new Vector3(0.06, 0.18, -0.74),
  /** Background */
  torus: new Vector3(0.44, 0.19, -1.22),
} as const

export type BokehOrbSpec = {
  id: string
  position: Vector3
  color: string
  radius: number
}

/** Tiny emissive lights that bloom into vintage bokeh when out of focus. */
export const BOKEH_ORBS: BokehOrbSpec[] = [
  { id: "orb-1", position: new Vector3(-0.75, 0.52, -1.05), color: "#fff0c8", radius: 0.022 },
  { id: "orb-2", position: new Vector3(-0.35, 0.62, -1.18), color: "#ffd4f0", radius: 0.02 },
  { id: "orb-3", position: new Vector3(0.15, 0.48, -1.32), color: "#ffffff", radius: 0.028 },
  { id: "orb-4", position: new Vector3(0.55, 0.58, -1.08), color: "#c8ecff", radius: 0.024 },
  { id: "orb-5", position: new Vector3(0.82, 0.44, -1.42), color: "#ffe8a8", radius: 0.026 },
  { id: "orb-6", position: new Vector3(-0.12, 0.38, -1.55), color: "#ffffff", radius: 0.03 },
  { id: "orb-7", position: new Vector3(0.28, 0.72, -0.95), color: "#ffc4e8", radius: 0.018 },
  { id: "orb-8", position: new Vector3(-0.58, 0.34, -1.48), color: "#dff7ff", radius: 0.021 },
  { id: "orb-near", position: new Vector3(0.62, 0.42, -0.32), color: "#fff8ee", radius: 0.016 },
]

export function viewAxisFromOrbitTarget(): Vector3 {
  return ORBIT_TARGET.clone().sub(CAMERA_POSITION).normalize()
}

export function defaultFocusForSubject(subject: keyof typeof SUBJECT_POSITIONS): number {
  return axialFocusMeters(CAMERA_POSITION, SUBJECT_POSITIONS[subject], viewAxisFromOrbitTarget())
}

const FOCUS_SLIDER_MARGIN = { near: 0.08, far: 0.12 } as const

/** Axial focus range for the UI slider: all subjects, bokeh orbs, with margin. */
export function focusSliderBounds(): { min: number; max: number } {
  const axis = viewAxisFromOrbitTarget()
  const depths = [
    ...Object.values(SUBJECT_POSITIONS).map((p) => axialFocusMeters(CAMERA_POSITION, p, axis)),
    ...BOKEH_ORBS.map((orb) => axialFocusMeters(CAMERA_POSITION, orb.position, axis)),
  ]
  const innerMin = Math.min(...depths)
  const innerMax = Math.max(...depths)
  return {
    min: Math.max(0.05, innerMin - FOCUS_SLIDER_MARGIN.near),
    max: innerMax + FOCUS_SLIDER_MARGIN.far,
  }
}