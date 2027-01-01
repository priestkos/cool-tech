/** Default 16-color palette (xterm) for canvas rendering from kvt buffer cells. */
export const ANSI_PALETTE: readonly string[] = [
  "#000000",
  "#cd3131",
  "#0dbc79",
  "#e5e510",
  "#2472c8",
  "#bc3fbc",
  "#11a8cd",
  "#e5e5e5",
  "#666666",
  "#f14c4c",
  "#23d18b",
  "#f5f543",
  "#3b8eea",
  "#d670d6",
  "#29b8db",
  "#ffffff",
]

export const TERMINAL_THEME = {
  background: "#0c0d10",
  foreground: "#e8eaed",
  cursor: "#f5f543",
} as const

export function rgbHex(code: number): string {
  const r = (code >> 16) & 0xff
  const g = (code >> 8) & 0xff
  const b = code & 0xff
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
}

/** xterm 256-color cube (indices 16–255). */
export function xterm256Color(index: number): string {
  if (index < 0) return TERMINAL_THEME.foreground
  if (index < 16) return ANSI_PALETTE[index] ?? TERMINAL_THEME.foreground
  if (index < 232) {
    const i = index - 16
    const ri = Math.floor(i / 36)
    const gi = Math.floor((i % 36) / 6)
    const bi = i % 6
    const channel = (step: number) => {
      if (step === 0) return 0
      return 55 + step * 40
    }
    return rgbHex((channel(ri) << 16) | (channel(gi) << 8) | channel(bi))
  }
  if (index > 255) return TERMINAL_THEME.foreground
  const gray = (index - 232) * 10 + 8
  return rgbHex((gray << 16) | (gray << 8) | gray)
}