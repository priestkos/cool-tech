import { normalizeSourceLines } from "./source-lines"

const HIGHLIGHT_MAT = `mat("_lab_highlight", color=(1.0, 0.55, 0.12), metallic=0.15, roughness=0.35, faces=`

const HIGHLIGHT_RE = /\s*\|\s*mat\("_lab_highlight"[^\n]*/g

export function stripFaceHighlight(code: string): string {
  return code.replace(HIGHLIGHT_RE, "")
}

export function withFaceHighlight(code: string, selector: string | null): string {
  const cleaned = stripFaceHighlight(code).trimEnd()
  if (!selector) {
    return cleaned
  }

  const lines = normalizeSourceLines(cleaned)
  for (let i = lines.length - 1; i >= 0; i--) {
    const trimmed = lines[i] ?? ""
    if (/^\w+\s*=/.test(trimmed)) {
      lines[i] = `${trimmed} | ${HIGHLIGHT_MAT}${selector})`
      return lines.join("\n")
    }
  }

  return `${cleaned} | ${HIGHLIGHT_MAT}${selector})`
}

export function listTagKeys(
  tags: Record<string, number> | undefined
): string[] {
  if (!tags) return []
  return Object.keys(tags).sort((a, b) => a.localeCompare(b))
}