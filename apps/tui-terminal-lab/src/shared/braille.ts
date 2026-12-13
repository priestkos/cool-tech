import type { Canvas, Frame, Rect } from "tui"
import { setCell } from "tui"

const BRAILLE = 0x2800
const DOTS = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80]

/** Draws a braille canvas over a solid background (from tui `examples/shared/braille.ts` v0.2.0). */
export function drawBraille(frame: Frame, rect: Rect, canvas: Canvas, back: number): void {
  const pixels = canvas.pixels()
  const width = canvas.width
  const columns = Math.min(rect.columns, width >> 1)
  const rows = Math.min(rect.rows, canvas.height >> 2)
  const styles = frame.styles
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let dots = 0
      let color = -1
      for (let dot = 0; dot < 8; dot++) {
        const value = pixels[(row * 4 + (dot >> 1)) * width + column * 2 + (dot & 1)] ?? -1
        if (value !== -1) {
          dots |= DOTS[dot] ?? 0
          if (color === -1) {
            color = value
          }
        }
      }
      if (dots) {
        setCell(
          frame.cells,
          rect.x + column,
          rect.y + row,
          BRAILLE + dots,
          styles.colors(color, back),
        )
      }
    }
  }
}