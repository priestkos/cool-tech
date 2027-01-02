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
    sessionStorage.removeItem(PENDING_RECIPE_KEY)
    return
  }
  const payload: PendingRecipe = { env, text: text.trim(), reloadKey }
  sessionStorage.setItem(PENDING_RECIPE_KEY, JSON.stringify(payload))
}

export function readPendingRecipe(raw: string): PendingRecipe | null {
  try {
    const parsed = JSON.parse(raw) as PendingRecipe
    if (parsed.env !== 'LAND' && parsed.env !== 'RECIPE') return null
    if (typeof parsed.text !== 'string' || typeof parsed.reloadKey !== 'number') return null
    return parsed
  } catch {
    return null
  }
}