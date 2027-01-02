export type ColorMapId = "gray" | "thermal" | "diverging"

/** Map schlieren value 0–255 to RGB (Air-style centered at 128). */
export function applyColorMap(value: number, map: ColorMapId): [number, number, number] {
  const v = Math.max(0, Math.min(255, value))
  const t = (v - 128) / 128
  switch (map) {
    case "gray":
      return [v, v, v]
    case "thermal": {
      const warm = Math.max(0, t)
      const cool = Math.max(0, -t)
      const r = Math.round(40 + warm * 215 + cool * 30)
      const g = Math.round(35 + warm * 140 - cool * 20)
      const b = Math.round(45 - warm * 30 + cool * 180)
      return [r, g, b]
    }
    case "diverging": {
      if (t < 0) {
        const u = -t
        return [Math.round(u * 80), Math.round(60 + u * 140), Math.round(200 + u * 55)]
      }
      const u = t
      return [Math.round(200 + u * 55), Math.round(60 + u * 100), Math.round(80 - u * 40)]
    }
    default: {
      const _exhaustive: never = map
      return _exhaustive
    }
  }
}