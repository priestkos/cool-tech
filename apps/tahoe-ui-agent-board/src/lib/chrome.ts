export type AccentName = "lake" | "yellow" | "lime" | "mint" | "lilac" | "pink" | "mono"
export type ThemeMode = "system" | "light" | "dark"

export const ACCENT_LABELS: Record<AccentName, string> = {
  lake: "Lake",
  yellow: "Yellow",
  lime: "Lime",
  mint: "Mint",
  lilac: "Lilac",
  pink: "Pink",
  mono: "Mono",
}

export function applyChrome(accent: AccentName, theme: ThemeMode) {
  const root = document.getElementById("tahoe-scope")
  if (!root) return
  root.dataset.accent = accent
  if (theme === "system") {
    root.removeAttribute("data-theme")
  } else {
    root.dataset.theme = theme
  }
}