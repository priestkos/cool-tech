/** Committed seed passed to Bones; draft stays in the input until reload. */
export function seedForViewport(_draft: number, applied: number): number {
  return applied
}

export function seedAfterReload(draft: number): number {
  return Math.max(0, Math.floor(draft))
}