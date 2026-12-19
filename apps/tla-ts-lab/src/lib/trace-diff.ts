export function stateKeys(state: Record<string, string>): string[] {
  return Object.keys(state).sort()
}

export function changedKeys(
  before: Record<string, string> | undefined,
  after: Record<string, string>,
): string[] {
  if (!before) return stateKeys(after)
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  const changed: string[] = []
  for (const key of keys) {
    if (before[key] !== after[key]) changed.push(key)
  }
  return changed.sort()
}