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

  test('drag overrides rolling and clears velocity', () => {
    const next = stepBallMotion(
      { x: 0, z: 0, vx: 3, vz: -2, strength: 0.2 },
      0.05,
      { rolling: true, dragTo: { x: -3, z: 4 } },
    )
    expect(next).toEqual({ x: -3, z: 4, vx: 0, vz: 0, strength: 1 })
  })

  test('rolling into the field limit stays on the boundary and reverses', () => {
    const next = stepBallMotion(
      { x: 9.4, z: 0, vx: 0, vz: 0, strength: 0 },
      0.2,
      { rolling: true },
    )
    expect(next.x).toBe(9.5)
    expect(next.vx).toBeCloseTo(-2.8 * 0.72 * 0.35, 5)
    expect(next.z).toBeGreaterThan(0)
    expect(next.z).toBeLessThan(9.5)
  })

  test('coasting decays speed and drops contact', () => {
    const next = stepBallMotion(
      { x: 0, z: 0, vx: 1, vz: 0, strength: 0.4 },
      1,
      { rolling: false },
    )
    expect(next.strength).toBe(0)
    expect(Math.abs(next.vx)).toBeLessThan(0.05)
    expect(Math.abs(next.x)).toBeLessThan(9.5)
  })
})