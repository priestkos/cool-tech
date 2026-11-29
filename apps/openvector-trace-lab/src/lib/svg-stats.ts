export type SvgPathStats = {
  pathCount: number
  pointCount: number
  commands: Record<string, number>
}

const COMMAND_LETTERS = /[MmLlHhVvCcSsQqTtAaZz]/g

export function analyzeSvg(svgText: string): SvgPathStats {
  const commands: Record<string, number> = {}
  let pointCount = 0
  const pathNodes = svgText.match(/<path\b[^>]*\/?>/gi) ?? []
  for (const pathTag of pathNodes) {
    const d = pathTag.match(/\bd="([^"]*)"/i)?.[1] ?? ""
    const letters = d.match(COMMAND_LETTERS) ?? []
    for (const letter of letters) {
      commands[letter] = (commands[letter] ?? 0) + 1
      if (letter.toUpperCase() !== "Z") pointCount += 1
    }
  }
  return { pathCount: pathNodes.length, pointCount, commands }
}

export function byteSizeUtf8(text: string): number {
  return new TextEncoder().encode(text).length
}