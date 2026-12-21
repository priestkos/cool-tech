import { describe, expect, test } from 'bun:test'
import { getCardIntensity, setCardIntensity } from './intensity'

describe('card intensity', () => {
  test('unknown cards default to 1', () => {
    expect(getCardIntensity('missing-card')).toBe(1)
  })

  test('stores per-card values independently', () => {
    setCardIntensity('dropzone', 0.4)
    setCardIntensity('command', 1.5)
    expect(getCardIntensity('dropzone')).toBe(0.4)
    expect(getCardIntensity('command')).toBe(1.5)
  })
})
