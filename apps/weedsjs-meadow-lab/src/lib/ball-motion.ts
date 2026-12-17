/** Simple rolling ball over the meadow height field; strength feeds upstream contact. */

export type BallMotionState = {
  x: number
  z: number
  vx: number
  vz: number
  strength: number
}

export const defaultBallMotion = (): BallMotionState => ({
  x: 0,
  z: 2.4,
  vx: 0,
  vz: 0,
  strength: 0,
})

export function stepBallMotion(
  state: BallMotionState,
  dt: number,
  options: { rolling: boolean; dragTo?: { x: number; z: number } | null; limit?: number },
): BallMotionState {
  const limit = options.limit ?? 9.5
  let { x, z, vx, vz, strength } = state

  if (options.dragTo) {
    x = options.dragTo.x
    z = options.dragTo.z
    vx = vz = 0
    strength = 1
    return { x, z, vx, vz, strength }
  }

  if (options.rolling) {
    const speed = 2.8
    vx = speed * 0.72
    vz = speed * 0.38
    strength = 1
  } else {
    vx *= Math.exp(-dt * 4.2)
    vz *= Math.exp(-dt * 4.2)
    strength = Math.max(0, strength - dt * 1.7)
  }

  x += vx * dt
  z += vz * dt
  x = Math.max(-limit, Math.min(limit, x))
  z = Math.max(-limit, Math.min(limit, z))

  if (x <= -limit || x >= limit) vx *= -0.35
  if (z <= -limit || z >= limit) vz *= -0.35

  const moving = Math.hypot(vx, vz) > 0.05
  if (!options.rolling && !moving && strength < 0.02) strength = 0

  return { x, z, vx, vz, strength }
}