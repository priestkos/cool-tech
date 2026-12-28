export function prettyJson(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const rec = v as Record<string, unknown>
      const sorted: Record<string, unknown> = {}
      for (const k of Object.keys(rec).sort()) {
        sorted[k] = rec[k]
      }
      return sorted
    }
    return v
  }, 2)
}