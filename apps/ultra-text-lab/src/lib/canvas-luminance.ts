/** Returns mean luma 0–255; low values indicate a blank/black canvas. */
export function meanCanvasLuminance(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): number {
  const { data } = ctx.getImageData(0, 0, width, height)
  let sum = 0
  const pixels = data.length / 4
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0
    const g = data[i + 1] ?? 0
    const b = data[i + 2] ?? 0
    sum += 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  return pixels > 0 ? sum / pixels : 0
}

export const MIN_MEAN_LUMA_FOR_VISIBLE_RENDER = 8