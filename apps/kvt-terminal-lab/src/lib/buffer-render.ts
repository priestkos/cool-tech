import type { IBuffer, IBufferCell, Terminal } from "@kovalang/kvt-headless"
import { TERMINAL_THEME, rgbHex, xterm256Color } from "@/lib/ansi-theme"

const CELL_W = 9
const CELL_H = 18
const MONO_FONT = "14px ui-monospace, Menlo, Consolas, monospace"

export type RenderMetrics = {
  width: number
  height: number
  cellW: number
  cellH: number
}

export function renderMetrics(cols: number, rows: number): RenderMetrics {
  return {
    width: cols * CELL_W,
    height: rows * CELL_H,
    cellW: CELL_W,
    cellH: CELL_H,
  }
}

function fgColor(cell: IBufferCell): string {
  if (cell.isFgRGB()) return rgbHex(cell.getFgColor())
  if (cell.isFgPalette()) return xterm256Color(cell.getFgColor())
  if (cell.isFgDefault()) return TERMINAL_THEME.foreground
  return TERMINAL_THEME.foreground
}

function bgColor(cell: IBufferCell): string {
  if (cell.isBgRGB()) return rgbHex(cell.getBgColor())
  if (cell.isBgPalette()) return xterm256Color(cell.getBgColor())
  if (cell.isBgDefault()) return TERMINAL_THEME.background
  return TERMINAL_THEME.background
}

function cellColors(cell: IBufferCell): { fg: string; bg: string } {
  let fg = fgColor(cell)
  let bg = bgColor(cell)
  if (cell.isInverse()) {
    const swap = fg
    fg = bg
    bg = swap
  }
  return { fg, bg }
}

export function paintTerminalBuffer(
  ctx: CanvasRenderingContext2D,
  terminal: Terminal,
  options?: { showCursor?: boolean },
): void {
  const showCursor = options?.showCursor ?? true
  const buf: IBuffer = terminal.buffer.active
  const rows = terminal.rows
  const cols = terminal.cols
  const nullCell = buf.getNullCell()

  ctx.fillStyle = TERMINAL_THEME.background
  ctx.fillRect(0, 0, cols * CELL_W, rows * CELL_H)
  ctx.font = MONO_FONT
  ctx.textBaseline = "top"

  for (let y = 0; y < rows; y += 1) {
    const line = buf.getLine(buf.baseY + y)
    if (!line) continue
    for (let x = 0; x < cols; x += 1) {
      const cell = line.getCell(x, nullCell)
      if (!cell || cell.getWidth() === 0) continue
      const chars = cell.getChars()
      if (!chars) continue
      const { fg, bg } = cellColors(cell)
      ctx.fillStyle = bg
      ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W * cell.getWidth(), CELL_H)
      ctx.fillStyle = fg
      ctx.fillText(chars, x * CELL_W + 1, y * CELL_H + 1)
    }
  }

  if (showCursor) {
    const cx = buf.cursorX
    const cy = buf.cursorY
    ctx.strokeStyle = TERMINAL_THEME.cursor
    ctx.lineWidth = 2
    ctx.strokeRect(cx * CELL_W, cy * CELL_H, CELL_W, CELL_H)
  }
}

export function bufferSnapshotText(terminal: Terminal): string {
  const buf = terminal.buffer.active
  const lines: string[] = []
  for (let y = 0; y < terminal.rows; y += 1) {
    const line = buf.getLine(buf.baseY + y)
    lines.push(line ? line.translateToString(true) : "")
  }
  return lines.join("\n")
}