export const SPLAT_EXTENSIONS = ["ply", "spz", "sog", "rad"] as const

export type SplatExtension = (typeof SPLAT_EXTENSIONS)[number]

export function extensionFromName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? name
  const idx = base.lastIndexOf(".")
  if (idx < 0) return ""
  return base.slice(idx + 1).toLowerCase()
}

export function detectSplatFileType(name: string): SplatExtension | null {
  const ext = extensionFromName(name)
  for (const allowed of SPLAT_EXTENSIONS) {
    if (ext === allowed) return allowed
  }
  return null
}

export function isSplatFileName(name: string): boolean {
  return detectSplatFileType(name) !== null
}