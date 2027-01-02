import { describe, expect, test, beforeEach } from 'bun:test'
import {
  LAB_ACTIVE_KEY,
  PENDING_RECIPE_BUNDLE_KEY,
  PENDING_RECIPE_ENV_KEY,
  PENDING_RECIPE_TEXT_KEY,
  readPendingRecipeFromStorage,
  stashPendingRecipe,
} from './bones-recipe-bridge'

function mockSessionStorage() {
  const store = new Map<string, string>()
  const sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v)
    },
    removeItem: (k: string) => {
      store.delete(k)
    },
    clear: () => store.clear(),
  }
  ;(globalThis as { sessionStorage?: typeof sessionStorage }).sessionStorage = sessionStorage
  return store
}

describe('bones-recipe-bridge', () => {
  beforeEach(() => {
    mockSessionStorage().clear()
  })

  test('stashes env and text without JSON blob', () => {
    stashPendingRecipe('LAND', 'line one\nline two', 3, 'terrain_demo')
    expect(sessionStorage.getItem(PENDING_RECIPE_ENV_KEY)).toBe('LAND')
    expect(sessionStorage.getItem(PENDING_RECIPE_TEXT_KEY)).toBe('line one\nline two')
    expect(sessionStorage.getItem(PENDING_RECIPE_BUNDLE_KEY)).toBe('terrain_demo')
    expect(sessionStorage.getItem(LAB_ACTIVE_KEY)).toBe('1')
    const parsed = readPendingRecipeFromStorage((k) => sessionStorage.getItem(k))
    expect(parsed?.env).toBe('LAND')
    expect(parsed?.reloadKey).toBe(3)
    expect(parsed?.bundle).toBe('terrain_demo')
  })

  test('clears stash when env is none', () => {
    stashPendingRecipe('RECIPE', 'inn', 1, 'town_demo')
    stashPendingRecipe('none', 'x', 2, 'town_demo')
    expect(sessionStorage.getItem(PENDING_RECIPE_ENV_KEY)).toBeNull()
    expect(sessionStorage.getItem(PENDING_RECIPE_TEXT_KEY)).toBeNull()
  })
})