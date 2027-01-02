export const PENDING_RECIPE_ENV_KEY = 'bones-scene-lab:pending-recipe-env'
export const PENDING_RECIPE_TEXT_KEY = 'bones-scene-lab:pending-recipe-text'
export const PENDING_RECIPE_RELOAD_KEY = 'bones-scene-lab:pending-recipe-reload'

/** @deprecated legacy JSON blob key */
export const PENDING_RECIPE_KEY = 'bones-scene-lab:pending-recipe'

export type RecipeEnv = 'LAND' | 'RECIPE'

export type PendingRecipe = {
  env: RecipeEnv
  text: string
  reloadKey: number
}

/** Stash multiline recipes for the scene iframe injector (avoids oversized URLs). */
export function stashPendingRecipe(env: 'LAND' | 'RECIPE' | 'none', text: string, reloadKey: number): void {
  if (typeof sessionStorage === 'undefined') return
  if (env === 'none' || !text.trim()) {
    sessionStorage.removeItem(PENDING_RECIPE_ENV_KEY)
    sessionStorage.removeItem(PENDING_RECIPE_TEXT_KEY)
    sessionStorage.removeItem(PENDING_RECIPE_RELOAD_KEY)
    sessionStorage.removeItem(PENDING_RECIPE_KEY)
    return
  }
  sessionStorage.setItem(PENDING_RECIPE_ENV_KEY, env)
  sessionStorage.setItem(PENDING_RECIPE_TEXT_KEY, text.trim())
  sessionStorage.setItem(PENDING_RECIPE_RELOAD_KEY, String(reloadKey))
  sessionStorage.removeItem(PENDING_RECIPE_KEY)
}

export function readPendingRecipeFromStorage(get: (k: string) => string | null): PendingRecipe | null {
  const env = get(PENDING_RECIPE_ENV_KEY)
  const text = get(PENDING_RECIPE_TEXT_KEY)
  const reloadRaw = get(PENDING_RECIPE_RELOAD_KEY)
  if (env !== 'LAND' && env !== 'RECIPE') return null
  if (typeof text !== 'string' || !text) return null
  const reloadKey = reloadRaw != null ? Number.parseInt(reloadRaw, 10) : 0
  return { env, text, reloadKey: Number.isFinite(reloadKey) ? reloadKey : 0 }
}