import type { IBuffer, IBufferCell, Terminal } from "@kovalang/kvt-headless"
import { ANSI_PALETTE, TERMINAL_THEME, rgbHex } from "@/lib/ansi-theme"

const CELL_W = 9
const CELL_H = 18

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
  if (cell.isFgPalette()) {
    const idx = cell.getFgColor()
    if (idx < ANSI_PALETTE.length) return ANSI_PALETTE[idx] ?? TERMINAL_THEME.foreground
    return TERMINAL_THEME.foreground
  }
  if (cell.isFgDefault()) return TERMINAL_THEME.foreground
  return TERMINAL_THEME.foreground
}

function bgColor(cell: IBufferCell): string {
  if (cell.isBgRGB()) return rgbHex(cell.getBgColor())
  if (cell.isBgPalette()) {
    const idx = cell.getBgColor()
    if (idx < ANSI_PALETTE.length) return ANSI_PALETTE[idx] ?? TERMINAL_THEME.background
    return TERMINAL_THEME.background
  }
  if (cell.isBgDefault()) return TERMINAL_THEME.background
  return TERMINAL_THEME.background
}

export function paintTerminalBuffer(
  ctx: CanvasRenderingContext2D,
  terminal: Terminal,
  options?: { showCursor?: boolean; fontFamily?: string },
): void {
  const showCursor = options?.showCursor ?? true
  const font = `${options?.fontFamily ?? "ui-monospace, Menlo, Consolas, monospace"} 14px`
  const buf: IBuffer = terminal.buffer.active
  const rows = terminal.rows
  const cols = terminal.cols
  const nullCell = buf.getNullCell()

  ctx.fillStyle = TERMINAL_THEME.background
  ctx.fillRect(0, 0, cols * CELL_W, rows * CELL_H)
  ctx.font = font
  ctx.textBaseline = "top"

  for (let y = 0; y < rows; y += 1) {
    const line = buf.getLine(buf.baseY + y)
    if (!line) continue
    for (let x = 0; x < cols; x += 1) {
      const cell = line.getCell(x, nullCell)
      if (!cell || cell.getWidth() === 0) continue
      const chars = cell.getChars()
      if (!chars) continue
      ctx.fillStyle = bgColor(cell)
      ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W * cell.getWidth(), CELL_H)
      ctx.fillStyle = fgColor(cell)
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