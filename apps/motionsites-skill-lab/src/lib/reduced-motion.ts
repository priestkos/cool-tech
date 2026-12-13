export type MotionPolicy = {
  systemPrefersReduced: boolean
  userForceReduced: boolean
}

export function shouldReduceMotion(policy: MotionPolicy): boolean {
  return policy.systemPrefersReduced || policy.userForceReduced
}

export function readSystemReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function motionDurationMs(
  policy: MotionPolicy,
  normalMs: number,
  reducedMs = 0,
): number {
  return shouldReduceMotion(policy) ? reducedMs : normalMs
}