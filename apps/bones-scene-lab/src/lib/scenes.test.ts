import { describe, expect, test } from 'bun:test'
import { bonesSceneFrameUrl } from './bones-frame-url'
import { LAB_SCENES, sceneById } from './scenes'

describe('scene registry', () => {
  test('has five showcase scenes', () => {
    expect(LAB_SCENES.map((s) => s.id)).toEqual(['meadow', 'town', 'terrain', 'foliage', 'sky'])
  })

  test('foliage and terrain share terrain_demo wasm', () => {
    expect(sceneById('terrain').bundle).toBe('terrain_demo')
    expect(sceneById('foliage').bundle).toBe('terrain_demo')
    expect(sceneById('foliage').extraEnv?.PLANTS).toBe('1')
  })
})

describe('bonesSceneFrameUrl', () => {
  test('encodes RECIPE for town', () => {
    const url = new URL(
      bonesSceneFrameUrl(sceneById('town'), {
        seed: 7,
        recipeText: 'alpine inn',
        reloadKey: 1,
        pageHref: 'http://localhost:5173/apps/bones-scene-lab/',
      }),
      'http://localhost:5173/apps/bones-scene-lab/',
    )
    expect(url.pathname).toContain('town_demo/index.html')
    expect(url.searchParams.get('SEED')).toBe('7')
    expect(url.searchParams.get('RECIPE')).toBeNull()
    expect(url.searchParams.get('BONES_PROFILE')).toBe('1')
    expect(url.searchParams.get('BONES_WORKER')).toBeNull()
    expect(url.searchParams.get('gpu')).toBeNull()
  })

  test('CI mode adds software GPU flags', () => {
    const url = new URL(
      bonesSceneFrameUrl(sceneById('meadow'), {
        seed: 1,
        recipeText: '',
        reloadKey: 0,
        pageHref: 'http://localhost/',
        forceSoftwareGpu: true,
      }),
      'http://localhost/',
    )
    expect(url.searchParams.get('BONES_WORKER')).toBe('0')
    expect(url.searchParams.get('gpu')).toBe('software')
  })

  test('uses LAND for terrain words', () => {
    const url = new URL(
      bonesSceneFrameUrl(sceneById('terrain'), {
        seed: 2,
        recipeText: 'icy fjord',
        reloadKey: 2,
        pageHref: 'https://example.test/lab/',
      }),
      'https://example.test/lab/',
    )
    expect(url.searchParams.get('LAND')).toBeNull()
  })

  test('keeps multiline LAND recipes', () => {
    const recipe = 'alpine peaks\nsnow line at 2200m\nbirch groves in valleys'
    const url = new URL(
      bonesSceneFrameUrl(sceneById('terrain'), {
        seed: 1,
        recipeText: recipe,
        reloadKey: 0,
        pageHref: 'https://example.test/lab/',
      }),
      'https://example.test/lab/',
    )
    expect(url.searchParams.get('LAND')).toBeNull()
  })
})