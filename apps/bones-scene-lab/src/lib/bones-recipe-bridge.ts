export const PENDING_RECIPE_ENV_KEY = 'bones-scene-lab:pending-recipe-env'
export const PENDING_RECIPE_TEXT_KEY = 'bones-scene-lab:pending-recipe-text'
export const PENDING_RECIPE_RELOAD_KEY = 'bones-scene-lab:pending-recipe-reload'
export const PENDING_RECIPE_BUNDLE_KEY = 'bones-scene-lab:pending-recipe-bundle'
export const LAB_ACTIVE_KEY = 'bones-scene-lab:lab-active'

/** @deprecated legacy JSON blob key */
export const PENDING_RECIPE_KEY = 'bones-scene-lab:pending-recipe'

export type RecipeEnv = 'LAND' | 'RECIPE'

export type PendingRecipe = {
  env: RecipeEnv
  text: string
  reloadKey: number
  bundle: string
}

function storage(): Storage | null {
  if (typeof sessionStorage === 'undefined') return null
  return sessionStorage
}

function clearRecipeStash(store: Storage): void {
  store.removeItem(PENDING_RECIPE_ENV_KEY)
  store.removeItem(PENDING_RECIPE_TEXT_KEY)
  store.removeItem(PENDING_RECIPE_RELOAD_KEY)
  store.removeItem(PENDING_RECIPE_BUNDLE_KEY)
  store.removeItem(LAB_ACTIVE_KEY)
  store.removeItem(PENDING_RECIPE_KEY)
}

/** Stash multiline recipes for the scene iframe injector (avoids oversized URLs). Never throws. */
export function stashPendingRecipe(
  env: 'LAND' | 'RECIPE' | 'none',
  text: string,
  reloadKey: number,
  bundle: string,
): void {
  const store = storage()
  if (!store) return
  try {
    if (env === 'none' || !text.trim()) {
      clearRecipeStash(store)
      return
    }
    store.setItem(PENDING_RECIPE_ENV_KEY, env)
    store.setItem(PENDING_RECIPE_TEXT_KEY, text.trim())
    store.setItem(PENDING_RECIPE_RELOAD_KEY, String(reloadKey))
    store.setItem(PENDING_RECIPE_BUNDLE_KEY, bundle)
    store.setItem(LAB_ACTIVE_KEY, '1')
    store.removeItem(PENDING_RECIPE_KEY)
  } catch {
    /* private mode / blocked storage — iframe still loads without stashed recipe */
  }
}

export function readPendingRecipeFromStorage(get: (k: string) => string | null): PendingRecipe | null {
  const env = get(PENDING_RECIPE_ENV_KEY)
  const text = get(PENDING_RECIPE_TEXT_KEY)
  const reloadRaw = get(PENDING_RECIPE_RELOAD_KEY)
  const bundle = get(PENDING_RECIPE_BUNDLE_KEY)
  if (env !== 'LAND' && env !== 'RECIPE') return null
  if (typeof text !== 'string' || !text) return null
  if (typeof bundle !== 'string' || !bundle) return null
  const reloadKey = reloadRaw != null ? Number.parseInt(reloadRaw, 10) : 0
  return { env, text, reloadKey: Number.isFinite(reloadKey) ? reloadKey : 0, bundle }
}