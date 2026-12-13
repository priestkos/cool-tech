import { describe, expect, test } from 'bun:test'

export type LabScene = 'atelier' | 'gelee'

export function nextScene(_current: LabScene, pick: LabScene): LabScene {
  return pick
}

describe('scene switching', () => {
  test('selects picked scene', () => {
    expect(nextScene('atelier', 'gelee')).toBe('gelee')
    expect(nextScene('gelee', 'atelier')).toBe('atelier')
  })
})