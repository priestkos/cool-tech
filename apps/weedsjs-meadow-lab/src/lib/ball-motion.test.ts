import { describe, expect, test } from 'bun:test'
import { defaultBallMotion, stepBallMotion } from './ball-motion'

describe('ball motion', () => {
  test('drag sets full contact strength', () => {
    const next = stepBallMotion(defaultBallMotion(), 0.016, {
      rolling: false,
      dragTo: { x: 1, z: 2 },
    })
    expect(next).toMatchObject({ x: 1, z: 2, strength: 1 })
  })

  test('rolling imparts velocity', () => {
    const next = stepBallMotion(defaultBallMotion(), 0.05, { rolling: true })
    expect(next.strength).toBe(1)
    expect(Math.hypot(next.vx, next.vz)).toBeGreaterThan(0.1)
  })
})