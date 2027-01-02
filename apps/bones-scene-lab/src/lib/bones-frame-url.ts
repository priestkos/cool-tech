import type { LabScene } from './scenes'

const RECIPE_KEYS = new Set(['SEED', 'LAND', 'RECIPE', 'PLANTS', 'WOODS', 'VIEW'])

/** Build a same-origin URL for a Blood browser build under public/scenes/. */
export function bonesSceneFrameUrl(
  scene: LabScene,
  opts: {
    seed: number
    recipeText: string
    reloadKey: number
    pageHref?: string
    /** Headless CI only — do not set for normal visitors */
    forceSoftwareGpu?: boolean
  },
): string {
  const q = new URLSearchParams()
  q.set('SEED', String(Math.max(0, Math.floor(opts.seed))))
  q.set('BONES_PROFILE', '1')
  if (opts.forceSoftwareGpu) {
    q.set('BONES_WORKER', '0')
    q.set('gpu', 'software')
  }
  if (scene.extraEnv) {
    for (const [k, v] of Object.entries(scene.extraEnv)) q.set(k, v)
  }
  q.set('_r', String(opts.reloadKey))
  const origin = opts.pageHref ?? (typeof window !== 'undefined' ? window.location.href : 'http://localhost/')
  const base = new URL(`./scenes/${scene.bundle}/index.html`, origin)
  base.search = q.toString()
  return base.href
}

export function isRecipeParam(key: string): boolean {
  return RECIPE_KEYS.has(key)
}