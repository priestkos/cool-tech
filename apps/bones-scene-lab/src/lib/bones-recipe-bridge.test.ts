import { describe, expect, test, beforeEach } from 'bun:test'
import {
  PENDING_RECIPE_KEY,
  readPendingRecipe,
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

  test('stashes and parses multiline LAND', () => {
    stashPendingRecipe('LAND', 'line one\nline two', 3)
    const raw = sessionStorage.getItem(PENDING_RECIPE_KEY)
    expect(raw).not.toBeNull()
    const parsed = readPendingRecipe(raw!)
    expect(parsed?.env).toBe('LAND')
    expect(parsed?.text).toBe('line one\nline two')
    expect(parsed?.reloadKey).toBe(3)
  })

  test('clears stash when env is none', () => {
    stashPendingRecipe('RECIPE', 'inn', 1)
    stashPendingRecipe('none', 'x', 2)
    expect(sessionStorage.getItem(PENDING_RECIPE_KEY)).toBeNull()
  })
})