/**
 * Semantic roles from upstream references/style-guide.md (Diagram Design tokens).
 * Lab maps these to per-diagram CSS custom properties in :root.
 */
export type BrandTokens = {
  paper: string
  paper2: string
  ink: string
  muted: string
  soft: string
  accent: string
  link: string
  fontSans: string
  fontSerif: string
  fontMono: string
}

export const DEFAULT_LIGHT_TOKENS: BrandTokens = {
  paper: "#f5f5f5",
  paper2: "#ececec",
  ink: "#2d3142",
  muted: "#4f5d75",
  soft: "#5a6580",
  accent: "#bf4520",
  link: "#2e5aa8",
  fontSans: "system-ui, sans-serif",
  fontSerif: "ui-serif, Georgia, serif",
  fontMono: "ui-monospace, monospace",
}

export const DEFAULT_DARK_TOKENS: BrandTokens = {
  paper: "#2d3142",
  paper2: "#393e53",
  ink: "#f5f5f5",
  muted: "#bfc0c0",
  soft: "#949eb2",
  accent: "#f08a59",
  link: "#739fdf",
  fontSans: "system-ui, sans-serif",
  fontSerif: "ui-serif, Georgia, serif",
  fontMono: "ui-monospace, monospace",
}

export function tokensToCssBlock(tokens: BrandTokens): string {
  return `:root {
  --color-paper: ${tokens.paper};
  --color-paper-2: ${tokens.paper2};
  --color-ink: ${tokens.ink};
  --color-muted: ${tokens.muted};
  --color-soft: ${tokens.soft};
  --color-accent: ${tokens.accent};
  --color-link: ${tokens.link};
  --font-sans: ${tokens.fontSans};
  --font-serif: ${tokens.fontSerif};
  --font-mono: ${tokens.fontMono};
}`
}

const DEFAULT_ACCENT_LIGHT = "#bf4520"
const DEFAULT_ACCENT_DARK = "#f08a59"

function replaceDefaultAccentLiterals(html: string, accent: string): string {
  if (accent === DEFAULT_ACCENT_LIGHT || accent === DEFAULT_ACCENT_DARK) return html
  let out = html
  for (const hex of [DEFAULT_ACCENT_LIGHT, DEFAULT_ACCENT_DARK]) {
    out = out.split(hex).join(accent)
  }
  out = out.replace(/rgba\(191,\s*69,\s*32,\s*([\d.]+)\)/gi, (_m, alpha: string) => {
    const r = parseInt(accent.slice(1, 3), 16)
    const g = parseInt(accent.slice(3, 5), 16)
    const b = parseInt(accent.slice(5, 7), 16)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  })
  out = out.replace(/rgba\(240,\s*138,\s*89,\s*([\d.]+)\)/gi, (_m, alpha: string) => {
    const r = parseInt(accent.slice(1, 3), 16)
    const g = parseInt(accent.slice(3, 5), 16)
    const b = parseInt(accent.slice(5, 7), 16)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  })
  return out
}

/** Patch upstream example HTML for offline lab: drop network fonts, inject token block. */
export function patchDiagramHtml(source: string, tokens: BrandTokens): string {
  let html = source
  html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\s*/gi, "")
  html = html.replace(/@import\s+url\([^)]*fonts\.googleapis\.com[^)]*\)\s*;?/gi, "")
  html = replaceDefaultAccentLiterals(html, tokens.accent)
  const block = tokensToCssBlock(tokens)
  if (/:root\s*\{/.test(html)) {
    html = html.replace(/:root\s*\{[^}]*\}/, block)
  } else if (/<style[^>]*>/.test(html)) {
    html = html.replace(/<style([^>]*)>/, `<style$1>\n${block}\n`)
  } else {
    html = html.replace("</head>", `<style>${block}</style></head>`)
  }
  return html
}

export function applyTokenField(tokens: BrandTokens, key: keyof BrandTokens, value: string): BrandTokens {
  return { ...tokens, [key]: value }
}