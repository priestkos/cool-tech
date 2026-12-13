import { describe, expect, test } from 'bun:test'
import {
  DECLUTTER_DEMO_PINS,
  allocatePinId,
  resetPinIdCounter,
  togglePinVisibility,
} from './pin-lab.ts'

describe('pin lab state', () => {
  test('allocatePinId increments without randomness', () => {
    resetPinIdCounter(10)
    expect(allocatePinId()).toBe(10)
    expect(allocatePinId()).toBe(11)
  })

  test('togglePinVisibility flips one pin', () => {
    const next = togglePinVisibility(DECLUTTER_DEMO_PINS, 2)
    const colosseum = next.find((p) => p.id === 2)
    expect(colosseum?.visible).toBe(false)
  })

  test('toggle leaves correct visible count', () => {
    const hidden = togglePinVisibility(DECLUTTER_DEMO_PINS, 1)
    expect(hidden.filter((p) => p.visible)).toHaveLength(2)
  })
})