import { describe, expect, test } from 'bun:test'
import { defaultSceneId, LAB_SCENES, sceneById } from './scene-registry.ts'

describe('scene registry', () => {
  test('lists bundled scenes only', () => {
    expect(LAB_SCENES.map((s) => s.id).sort()).toEqual(['01c-dusk-corner', '02a-night-laundry'])
  })

  test('default is 02A laundry', () => {
    expect(defaultSceneId()).toBe('02a-night-laundry')
    expect(sceneById(defaultSceneId())?.code).toBe('02A')
  })
})