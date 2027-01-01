export type SpringTuning = {
  stiffness: number
  damping: number
  mass: number
}

export const defaultSpring: SpringTuning = {
  stiffness: 180,
  damping: 14,
  mass: 1,
}

/** Map slider values to uispace theme / JS spring tokens on a host element. */
type StyleHost = { style: { setProperty: (name: string, value: string) => void } }

export function applySpringTuning(host: StyleHost, tuning: SpringTuning, forceReduced: boolean) {
  if (forceReduced) {
    host.style.setProperty("--us-motion-scale", "0")
    host.style.setProperty("--us-motion-bounce", "0")
    host.style.setProperty("--us-spring-snappy-duration", "0ms")
    host.style.setProperty("--us-spring-bouncy-duration", "0ms")
    host.style.setProperty("--us-spring-gentle-duration", "0ms")
    return
  }

  const { stiffness, damping, mass } = tuning
  const responseFactor = Math.sqrt(mass) * (140 / Math.max(40, stiffness))
  const scale = Math.max(0.2, Math.min(2.2, responseFactor))
  const bounce = Math.max(0, Math.min(0.92, 1 - damping / 28))

  host.style.setProperty("--us-motion-scale", scale.toFixed(3))
  host.style.setProperty("--us-motion-bounce", bounce.toFixed(3))

  const dur = (baseMs: number) => `${Math.round(baseMs * responseFactor)}ms`
  host.style.setProperty("--us-spring-snappy-duration", dur(423))
  host.style.setProperty("--us-spring-bouncy-duration", dur(720))
  host.style.setProperty("--us-spring-gentle-duration", dur(557))
}